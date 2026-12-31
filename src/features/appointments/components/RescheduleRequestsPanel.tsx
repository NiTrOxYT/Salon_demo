"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, Loader2, X } from "lucide-react";
import { respondToRescheduleRequestAction } from "../actions/reschedule-requests.actions";

export interface PendingRescheduleRequestItem {
  id: string;
  appointmentId: string;
  customerName: string;
  stylistName: string | null;
  servicesSummary: string;
  currentStartsAt: string;
  requestedStartsAt: string;
  reason: string | null;
}

interface RescheduleRequestsPanelProps {
  requests: PendingRescheduleRequestItem[];
  timezone: string;
}

export function RescheduleRequestsPanel({
  requests,
  timezone,
}: RescheduleRequestsPanelProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (requests.length === 0) return null;

  const fmtWhen = (iso: string) =>
    new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));

  function handleDecision(id: string, decision: "accept" | "decline") {
    setError(null);
    setBusyId(id);
    startTransition(async () => {
      const res = await respondToRescheduleRequestAction(id, decision);
      setBusyId(null);
      if (!res.success) {
        setError(res.error ?? "Could not process reschedule request.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="rounded-[var(--radius-outer)] border border-[var(--color-signal-terracotta)]/35 bg-warm-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-obsidian-espresso)]/10 pb-3">
        <div className="flex items-center gap-2">
          <CalendarClock
            className="h-4 w-4 text-[var(--color-signal-terracotta)]"
            aria-hidden="true"
          />
          <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Reschedule requests
          </h2>
        </div>
        <span className="rounded-full bg-[var(--color-signal-terracotta)]/12 px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--color-signal-terracotta)] tabular-nums">
          {requests.length} awaiting approval
        </span>
      </div>

      {error ? (
        <p role="alert" className="text-[12.5px] text-danger">
          {error}
        </p>
      ) : null}

      <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
        {requests.map((req) => {
          const busy = isPending && busyId === req.id;
          return (
            <li
              key={req.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3.5"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-[14px] font-semibold text-[var(--color-obsidian-espresso)]">
                  {req.customerName}
                  {req.stylistName ? (
                    <span className="font-normal text-muted-coffee">
                      {" "}
                      · {req.stylistName}
                    </span>
                  ) : null}
                </p>
                <p className="text-[12.5px] text-muted-coffee">
                  {req.servicesSummary}
                </p>
                <p className="text-[12px] tabular-nums text-[var(--color-obsidian-espresso)]">
                  <span className="text-muted-coffee line-through">
                    {fmtWhen(req.currentStartsAt)}
                  </span>{" "}
                  →{" "}
                  <strong className="font-semibold text-[var(--color-signal-terracotta)]">
                    {fmtWhen(req.requestedStartsAt)}
                  </strong>
                </p>
                {req.reason ? (
                  <p className="text-[12px] text-muted-coffee">
                    Note: {req.reason}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDecision(req.id, "decline")}
                  className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-3 text-[12.5px] font-semibold text-muted-coffee hover:border-danger hover:text-danger disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Decline</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDecision(req.id, "accept")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-3.5 text-[12.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {busy ? (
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
