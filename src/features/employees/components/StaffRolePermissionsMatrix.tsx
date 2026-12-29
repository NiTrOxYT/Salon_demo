"use client";

import { useState, useTransition } from "react";
import { Check, CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import {
  ACTIVE_NAV_ITEMS,
  CONFIGURABLE_NAV_ROLES,
  getDefaultNavHrefsForRole,
  type RoleNavOverrides,
} from "@/config/navigation.config";
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type SalonRole,
} from "@/config/permissions.config";
import { saveRoleNavOverridesAction } from "../actions/employee.actions";
import { Button } from "@/components/ui/button";

type ConfigurableRole = (typeof CONFIGURABLE_NAV_ROLES)[number];

interface StaffRolePermissionsMatrixProps {
  initialOverrides: RoleNavOverrides;
  canManage: boolean;
}

function buildInitialMatrix(
  overrides: RoleNavOverrides,
): Record<ConfigurableRole, string[]> {
  const result = {} as Record<ConfigurableRole, string[]>;
  for (const role of CONFIGURABLE_NAV_ROLES) {
    const saved = overrides[role];
    result[role] = Array.isArray(saved)
      ? [...saved]
      : getDefaultNavHrefsForRole(role);
  }
  return result;
}

export function StaffRolePermissionsMatrix({
  initialOverrides,
  canManage,
}: StaffRolePermissionsMatrixProps) {
  const [matrix, setMatrix] = useState<Record<ConfigurableRole, string[]>>(() =>
    buildInitialMatrix(initialOverrides),
  );
  const [mobileRole, setMobileRole] = useState<ConfigurableRole>("stylist");
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ type: "ok" | "err"; message: string } | null>(null);

  function toggleTab(role: ConfigurableRole, href: string) {
    if (!canManage) return;
    setStatus(null);
    setMatrix((prev) => {
      const current = new Set(prev[role]);
      if (current.has(href)) {
        current.delete(href);
      } else {
        current.add(href);
      }
      return {
        ...prev,
        [role]: ACTIVE_NAV_ITEMS.filter((item) => current.has(item.href)).map(
          (item) => item.href,
        ),
      };
    });
  }

  function handleResetDefaults() {
    setStatus(null);
    setMatrix(buildInitialMatrix({}));
  }

  function handleSave() {
    setStatus(null);
    startTransition(async () => {
      const res = await saveRoleNavOverridesAction(matrix);
      if (res.success) {
        setStatus({
          type: "ok",
          message: "Tab visibility saved. Sidebar updates apply right away.",
        });
      } else {
        setStatus({
          type: "err",
          message: res.error ?? "Could not save tab permissions.",
        });
      }
    });
  }

  return (
    <div className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-obsidian-espresso)]/10 p-5 sm:p-6">
        <div className="space-y-1 max-w-2xl">
          <h3 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Staff role tab permissions
          </h3>
          <p className="text-[13px] leading-relaxed text-muted-coffee">
            Choose which sidebar tabs each role can see after signing in.{" "}
            <strong className="text-[var(--color-obsidian-espresso)]">Owner</strong>{" "}
            always keeps every tab so access can never be locked out.
          </p>
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={handleResetDefaults}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset defaults
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={handleSave}
              className="bg-[var(--color-signal-terracotta)] hover:bg-[var(--color-signal-terracotta-hover)] text-warm-white"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              Save permissions
            </Button>
          </div>
        ) : null}
      </div>

      {status ? (
        <div
          role={status.type === "err" ? "alert" : "status"}
          className={`flex items-center gap-2 px-5 py-2.5 text-[12.5px] font-medium border-b border-[var(--color-obsidian-espresso)]/8 ${
            status.type === "ok"
              ? "bg-success-soft text-[#435036]"
              : "bg-danger-soft text-danger"
          }`}
        >
          {status.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : null}
          <span>{status.message}</span>
        </div>
      ) : null}

      {/* Mobile view: role pill switcher + tap-friendly rows */}
      <div className="md:hidden p-4 space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {CONFIGURABLE_NAV_ROLES.map((role) => {
            const active = mobileRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setMobileRole(role)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white"
                    : "border-[var(--color-obsidian-espresso)]/16 bg-[var(--color-alabaster)] text-[var(--color-obsidian-espresso)]"
                }`}
              >
                {ROLE_LABELS[role]}
              </button>
            );
          })}
        </div>

        <p className="text-[12px] text-muted-coffee">
          {ROLE_DESCRIPTIONS[mobileRole]}
        </p>

        <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8 border-t border-b border-[var(--color-obsidian-espresso)]/10">
          {ACTIVE_NAV_ITEMS.map((item) => {
            const checked = matrix[mobileRole].includes(item.href);
            return (
              <li key={item.href}>
                <button
                  type="button"
                  disabled={!canManage}
                  aria-pressed={checked}
                  onClick={() => toggleTab(mobileRole, item.href)}
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 py-2 text-left cursor-pointer disabled:cursor-default"
                >
                  <span className="text-[14px] font-medium text-[var(--color-obsidian-espresso)]">
                    {item.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      checked
                        ? "border-[var(--color-signal-terracotta)] bg-[var(--color-signal-terracotta)] text-warm-white"
                        : "border-[var(--color-obsidian-espresso)]/22 bg-warm-white"
                    }`}
                  >
                    {checked ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Desktop view: compact hairline Role x Tab matrix */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[var(--color-alabaster)] text-left text-[12px] font-semibold text-muted-coffee">
            <tr>
              <th className="px-6 py-3.5 border-b border-[var(--color-obsidian-espresso)]/10">
                Sidebar tab
              </th>
              {CONFIGURABLE_NAV_ROLES.map((role) => (
                <th
                  key={role}
                  className="px-3 py-3.5 border-b border-[var(--color-obsidian-espresso)]/10 text-center"
                >
                  <span className="block text-[var(--color-obsidian-espresso)]">
                    {role === "inventory_manager" ? "Inventory Mgr" : ROLE_LABELS[role]}
                  </span>
                  <span className="text-[11px] font-normal text-muted-coffee tabular-nums">
                    {matrix[role].length}/{ACTIVE_NAV_ITEMS.length}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-obsidian-espresso)]/8">
            {ACTIVE_NAV_ITEMS.map((item) => (
              <tr
                key={item.href}
                className="hover:bg-[var(--color-alabaster)]/55 transition-colors"
              >
                <th
                  scope="row"
                  className="px-6 py-3 text-left font-medium text-[var(--color-obsidian-espresso)]"
                >
                  {item.label}
                </th>
                {CONFIGURABLE_NAV_ROLES.map((role) => {
                  const checked = matrix[role].includes(item.href);
                  return (
                    <td key={role} className="px-3 py-2 text-center">
                      <button
                        type="button"
                        disabled={!canManage}
                        aria-pressed={checked}
                        aria-label={`${ROLE_LABELS[role]} can see ${item.label}`}
                        onClick={() => toggleTab(role, item.href)}
                        className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full border transition-[background-color,border-color,transform] duration-150 active:scale-95 cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-signal-terracotta)] ${
                          checked
                            ? "border-[var(--color-signal-terracotta)] bg-[var(--color-signal-terracotta)] text-warm-white"
                            : "border-[var(--color-obsidian-espresso)]/22 bg-warm-white hover:border-[var(--color-obsidian-espresso)]/50"
                        }`}
                      >
                        {checked ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                        ) : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Concise role description legend */}
      <dl className="grid gap-3 border-t border-[var(--color-obsidian-espresso)]/10 bg-[var(--color-alabaster)]/55 p-5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
        {(
          ["stylist", "receptionist", "admin", "accountant", "inventory_manager", "owner"] as SalonRole[]
        ).map((role) => (
          <div key={role} className="space-y-0.5">
            <dt className="font-semibold text-[var(--color-obsidian-espresso)]">
              {ROLE_LABELS[role]}
            </dt>
            <dd className="text-muted-coffee leading-relaxed">
              {ROLE_DESCRIPTIONS[role]}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
