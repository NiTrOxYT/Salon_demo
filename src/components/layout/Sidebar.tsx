"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Calendar,
  Crown,
  Globe,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  Sparkles,
  UserCog,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  ACTIVE_NAV_ITEMS,
  UPCOMING_NAV_ITEMS,
  type NavIconKey,
} from "@/config/navigation.config";
import { ROLE_LABELS, type SalonRole } from "@/config/permissions.config";
import { hasPermission } from "@/lib/permissions/check-permission";
import { signOutAction } from "@/lib/auth/auth.actions";
import { cn } from "@/lib/utils/cn";
import { BrandMark } from "@/components/shared/BrandMark";

const ICON_MAP: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  sparkles: Sparkles,
  settings: Settings,
  calendar: Calendar,
  users: Users,
  receipt: Receipt,
  "user-cog": UserCog,
  package: Package,
  wallet: Wallet,
  crown: Crown,
  "bar-chart-3": BarChart3,
  globe: Globe,
  bell: Bell,
};

interface SidebarProps {
  salonName: string;
  branchName: string | null;
  userName: string;
  role: SalonRole;
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({
  salonName,
  branchName,
  userName,
  role,
  isOpen = false,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();

  const visibleActiveItems = ACTIVE_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(role, item.permission),
  );

  const visibleUpcomingItems = UPCOMING_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(role, item.permission),
  );

  const navContent = (
    <div className="flex h-full flex-col bg-soft-oat/65 border-r border-border">
      {/* Product Brand Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border/80">
        <BrandMark />
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-muted-coffee hover:bg-soft-oat hover:text-deep-espresso lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Tenant Salon Identity (kept distinct from AVENIQ SaaS branding) */}
      <div className="mx-3 mt-3 rounded-xl border border-border bg-warm-white/90 px-3.5 py-2.5">
        <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-coffee">
          Active Salon
        </p>
        <p className="mt-0.5 truncate text-sm font-semibold text-deep-espresso">
          {salonName}
        </p>
        {branchName ? (
          <p className="truncate text-[11px] text-muted-coffee">{branchName}</p>
        ) : null}
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="Primary"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        <div>
          <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-coffee">
            Workspace · Phase 5
          </p>
          <ul className="space-y-0.5">
            {visibleActiveItems.map((item) => {
              const Icon = ICON_MAP[item.icon];
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-warm-white text-deep-espresso shadow-[var(--shadow-soft)] border border-border"
                        : "text-muted-coffee hover:bg-warm-white/60 hover:text-deep-espresso border border-transparent",
                    )}
                  >
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-caramel"
                      />
                    ) : null}
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-caramel" : "text-muted-coffee",
                      )}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {visibleUpcomingItems.length > 0 ? (
          <div>
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-coffee/80">
              Planned Modules
            </p>
            <ul className="space-y-0.5">
              {visibleUpcomingItems.map((item) => {
                const Icon = ICON_MAP[item.icon];
                return (
                  <li key={item.href}>
                    <div
                      aria-disabled="true"
                      className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-muted-coffee/75 select-none"
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className="h-3.5 w-3.5 shrink-0 opacity-70"
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="shrink-0 rounded bg-soft-oat px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-muted-coffee">
                        P{item.phase}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </nav>

      {/* Signed-in User Footer */}
      <div className="border-t border-border/80 p-3">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-warm-white/80 border border-border px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-deep-espresso">
              {userName}
            </p>
            <p className="truncate text-[11px] text-caramel font-medium">
              {ROLE_LABELS[role]}
            </p>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              title="Sign out"
              aria-label="Sign out"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-coffee hover:bg-soft-oat hover:text-deep-espresso transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-deep-espresso/30 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-[var(--shadow-elevated)] bg-ivory">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
