"use client";

import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { acceptBookingRequestAsAdminAction } from "../actions/booking-requests.actions";
import { formatCurrency } from "@/lib/formatting/currency";

export interface AdminPendingRequest {
  id: string;
  startsAt: string;
  customerName: string;
  servicesSummary: string;
  bookedTotal: number;
  assignedEmployeeId: string | null;
  candidateEmployeeIds: string[];
}

interface PendingRequestsPanelProps {
  requests: AdminPendingRequest[];
  employees: Array<{ id: string; full_name: string }>;
  timezone: string;
  currencyCode: string;
}

export function PendingRequestsPanel({
  requests,
  employees,
  timezone,
  currencyCode,
}: PendingRequestsPanelProps) {
  const [selectedByAppt, setSelectedByAppt] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (requests.length === 0) return null;

  const money = (v: number) => formatCurrency(v, currencyCode);

  function handleAccept(req: AdminPendingRequest) {
    const defaultEmp =
      req.assignedEmployeeId ??
      req.candidateEmployeeIds[0] ??
      employees[0]?.id ??
      "";
    const empId = selectedByAppt[req.id] ?? defaultEmp;
    if (!empId) {
      setError("Select a stylist to accept this booking.");
      return;
    }
    setError(null);
    setBusyId(req.id);
    startTransition(async () => {
      const res = await acceptBookingRequestAsAdminAction(req.id, empId);
      setBusyId(null);
      if (!res.success) {
        setError(res.error ?? "Could not confirm booking.");
      }
    });
  }

  return (
    <section className="rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] p-5 sm:p-6 text-warm-white shadow-[var(--shadow-elevated)] space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-warm-white/12 pb-3">
        <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em]">
          Pending booking requests
        </h2>
        <span className="rounded-full bg-[var(--color-signal-terracotta)] px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums">
          {requests.length} awaiting confirmation
        </span>
      </div>

      {error ? (
        <p role="alert" className="text-[12.5px] text-[#FFD9D2]">
          {error}
        </p>
      ) : null}

      <ul className="divide-y divide-warm-white/10">
        {requests.map((req) => {
          const isOpen = req.assignedEmployeeId === null;
          const eligibleEmployees =
            isOpen && req.candidateEmployeeIds.length > 0
              ? employees.filter((e) => req.candidateEmployeeIds.includes(e.id))
              : employees;
          const currentEmp =
            selectedByAppt[req.id] ??
            req.assignedEmployeeId ??
            eligibleEmployees[0]?.id ??
            "";
          const when = new Intl.DateTimeFormat("en-IN", {
            timeZone: timezone,
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          }).format(new Date(req.startsAt));

          return (
            <li
              key={req.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3.5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-[14.5px] text-warm-white">
                    {req.customerName}
                  </p>
                  {isOpen ? (
                    <span className="rounded-full border border-[var(--color-signal-terracotta)]/50 px-2 py-0.5 text-[11px] font-medium text-[#F4B293]">
                      Any available ({eligibleEmployees.length} open)
                    </span>
                  ) : null}
                </div>
                <p className="text-[12.5px] text-soft-oat/70 tabular-nums">
                  {when}, {req.servicesSummary}, {money(req.bookedTotal)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label={`Assign stylist for ${req.customerName}`}
                  value={currentEmp}
                  onChange={(e) =>
                    setSelectedByAppt((prev) => ({
                      ...prev,
                      [req.id]: e.target.value,
                    }))
                  }
                  className="h-9 rounded-[var(--radius-control)] border border-warm-white/20 bg-[#0E0B09] px-3 text-[12.5px] text-warm-white focus:border-[var(--color-signal-terracotta)] focus:outline-none"
                >
                  {eligibleEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={isPending && busyId === req.id}
                  onClick={() => handleAccept(req)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-3.5 text-[12.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isPending && busyId === req.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
                  )}
                  <span>Accept</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
