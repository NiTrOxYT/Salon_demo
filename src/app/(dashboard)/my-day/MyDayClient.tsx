"use client";

import { useState, useTransition } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  LogOut,
  Phone,
  X,
} from "lucide-react";
import {
  respondToBookingRequestAction,
  selfCheckInOutAction,
  updateMyAppointmentStatusAction,
  type SelfAppointmentStatus,
} from "@/features/employees/actions/my-day.actions";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { Badge } from "@/components/ui/badge";

export interface MyDayAppointment {
  id: string;
  startsAt: string;
  status: string;
  bookedTotal: number;
  customerName: string;
  customerPhone: string;
  servicesSummary: string;
  totalMinutes: number;
  isToday: boolean;
}

export interface MyDayAttendanceRow {
  workDate: string;
  status: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  notes: string | null;
}

export interface MyDayPendingRequest {
  id: string;
  startsAt: string;
  bookedTotal: number;
  customerName: string;
  customerPhone: string;
  servicesSummary: string;
  totalMinutes: number;
  isOpenPool: boolean;
}

interface MyDayClientProps {
  timezone: string;
  currencyCode: string;
  todayDate: string;
  todayAttendance: MyDayAttendanceRow | null;
  recentAttendance: MyDayAttendanceRow[];
  pendingRequests: MyDayPendingRequest[];
  appointments: MyDayAppointment[];
}

const NEXT_ACTION: Record<
  string,
  { status: SelfAppointmentStatus; label: string }
> = {
  booked: { status: "confirmed", label: "Confirm" },
  confirmed: { status: "checked_in", label: "Check in guest" },
  checked_in: { status: "in_service", label: "Start service" },
  in_service: { status: "completed", label: "Mark complete" },
};

const STATUS_BADGE: Record<
  string,
  "caramel" | "sage" | "neutral" | "warning" | "danger"
> = {
  booked: "neutral",
  confirmed: "caramel",
  checked_in: "warning",
  in_service: "caramel",
  completed: "sage",
  cancelled: "danger",
  no_show: "danger",
};

function fmtTime(iso: string | null, timezone: string): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function fmtDateTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function MyDayClient({
  timezone,
  currencyCode,
  todayDate,
  todayAttendance,
  recentAttendance,
  pendingRequests,
  appointments,
}: MyDayClientProps) {
  const [note, setNote] = useState(todayAttendance?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [busyApptId, setBusyApptId] = useState<string | null>(null);

  const checkedIn = Boolean(todayAttendance?.checkInAt);
  const checkedOut = Boolean(todayAttendance?.checkOutAt);
  const money = (v: number) => formatCurrency(v, currencyCode);

  const todayAppointments = appointments.filter((a) => a.isToday);
  const upcomingAppointments = appointments.filter((a) => !a.isToday);

  function handleAttendance(mode: "in" | "out") {
    setError(null);
    startTransition(async () => {
      const res = await selfCheckInOutAction(mode, note);
      if (!res.success) {
        setError(res.error ?? "Could not update attendance.");
      }
    });
  }

  function handleApptStatus(id: string, status: SelfAppointmentStatus) {
    setError(null);
    setBusyApptId(id);
    startTransition(async () => {
      const res = await updateMyAppointmentStatusAction(id, status);
      setBusyApptId(null);
      if (!res.success) {
        setError(res.error ?? "Could not update appointment.");
      }
    });
  }

  function handleBookingDecision(id: string, decision: "accept" | "decline") {
    setError(null);
    setBusyApptId(id);
    startTransition(async () => {
      const res = await respondToBookingRequestAction(id, decision);
      setBusyApptId(null);
      if (!res.success) {
        setError(res.error ?? "Could not update booking request.");
      }
    });
  }

  return (
    <div className="space-y-8">
      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-inner)] border border-[#E7C0B8] bg-danger-soft px-4 py-3 text-[13px] text-danger"
        >
          {error}
        </p>
      ) : null}

      {/* Obsidian Attendance Check-in / Check-out Card */}
      <section className="rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] p-6 sm:p-8 text-warm-white shadow-[var(--shadow-elevated)]">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-2">
            <p className="text-[12.5px] font-medium text-soft-oat/65">
              Today&apos;s attendance ({todayDate})
            </p>
            <h2 className="font-display text-[clamp(1.8rem,3.4vw,2.6rem)] font-bold leading-[1.02] tracking-[-0.03em]">
              {checkedOut
                ? "Shift completed."
                : checkedIn
                  ? "Checked in."
                  : "Not checked in yet."}
            </h2>
            <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-[13px] text-soft-oat/70 tabular-nums">
              <span>
                In:{" "}
                <strong className="text-warm-white">
                  {fmtTime(todayAttendance?.checkInAt ?? null, timezone)}
                </strong>
              </span>
              <span>
                Out:{" "}
                <strong className="text-warm-white">
                  {fmtTime(todayAttendance?.checkOutAt ?? null, timezone)}
                </strong>
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note (e.g. arrived early, half day)"
              disabled={checkedOut || isPending}
              className="h-11 w-full rounded-[var(--radius-control)] border border-warm-white/18 bg-[#0E0B09] px-3.5 text-[13.5px] text-warm-white placeholder:text-soft-oat/40 focus:border-[var(--color-signal-terracotta)] focus:outline-none disabled:opacity-50"
            />
            <div className="flex flex-wrap gap-3">
              {!checkedIn ? (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleAttendance("in")}
                  className="inline-flex h-11 flex-1 min-w-[150px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Check in now</span>
                </button>
              ) : !checkedOut ? (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleAttendance("out")}
                  className="inline-flex h-11 flex-1 min-w-[150px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Check out</span>
                </button>
              ) : (
                <p className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#CFD8C2]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Attendance recorded for today.</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Pending Booking Requests (direct or open "Any available" pool) */}
      {pendingRequests.length > 0 ? (
        <section className="rounded-[var(--radius-outer)] border border-[var(--color-signal-terracotta)]/45 bg-warm-white p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-obsidian-espresso)]/10 pb-3">
            <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
              Booking requests
            </h2>
            <span className="rounded-full bg-[var(--color-signal-terracotta)] px-2.5 py-0.5 text-[11.5px] font-semibold text-warm-white tabular-nums">
              {pendingRequests.length} waiting
            </span>
          </div>
          <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
            {pendingRequests.map((req) => {
              const busy = isPending && busyApptId === req.id;
              return (
                <li
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[15px] font-semibold text-[var(--color-obsidian-espresso)]">
                        {req.customerName}
                      </p>
                      <Badge variant={req.isOpenPool ? "warning" : "caramel"}>
                        {req.isOpenPool ? "Any available" : "Requested you"}
                      </Badge>
                    </div>
                    <p className="text-[12.5px] text-muted-coffee tabular-nums">
                      {fmtDateTime(req.startsAt, timezone)}, {req.servicesSummary}
                      {req.totalMinutes > 0
                        ? `, ${formatDuration(req.totalMinutes)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="mr-1 text-[14px] font-bold text-[var(--color-obsidian-espresso)] tabular-nums">
                      {money(req.bookedTotal)}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBookingDecision(req.id, "decline")}
                      className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/20 px-3 text-[12.5px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-danger hover:text-danger disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Decline</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBookingDecision(req.id, "accept")}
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
      ) : null}

      {/* Appointments Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
            <div className="flex items-baseline justify-between gap-3 border-b border-[var(--color-obsidian-espresso)]/10 pb-4">
              <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                Today&apos;s appointments
              </h2>
              <span className="text-[12.5px] font-medium text-muted-coffee tabular-nums">
                {todayAppointments.length} assigned
              </span>
            </div>

            {todayAppointments.length === 0 ? (
              <p className="py-8 text-center text-[13.5px] text-muted-coffee">
                No appointments assigned to you today.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
                {todayAppointments.map((a) => {
                  const next = NEXT_ACTION[a.status];
                  const busy = isPending && busyApptId === a.id;
                  return (
                    <li
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--color-signal-terracotta)] tabular-nums">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {fmtTime(a.startsAt, timezone)}
                          </span>
                          <Badge variant={STATUS_BADGE[a.status] ?? "neutral"}>
                            {a.status.replace("_", " ")}
                          </Badge>
                        </div>
                        <p className="text-[15px] font-semibold text-[var(--color-obsidian-espresso)]">
                          {a.customerName}
                        </p>
                        <p className="text-[12.5px] text-muted-coffee">
                          {a.servicesSummary}
                          {a.totalMinutes > 0
                            ? `, ${formatDuration(a.totalMinutes)}`
                            : ""}
                        </p>
                        <a
                          href={`tel:${a.customerPhone}`}
                          className="inline-flex items-center gap-1 text-[12px] text-muted-coffee hover:text-[var(--color-obsidian-espresso)] tabular-nums"
                        >
                          <Phone className="h-3 w-3" aria-hidden="true" />
                          <span>{a.customerPhone}</span>
                        </a>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[14.5px] font-bold text-[var(--color-obsidian-espresso)] tabular-nums">
                          {money(a.bookedTotal)}
                        </span>
                        {next ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleApptStatus(a.id, next.status)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--color-obsidian-espresso)] px-3.5 text-[12.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta)] disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : null}
                            <span>{next.label}</span>
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
            <div className="flex items-baseline justify-between gap-3 border-b border-[var(--color-obsidian-espresso)]/10 pb-4">
              <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                Upcoming (next 7 days)
              </h2>
              <span className="text-[12.5px] font-medium text-muted-coffee tabular-nums">
                {upcomingAppointments.length} booked
              </span>
            </div>

            {upcomingAppointments.length === 0 ? (
              <p className="py-8 text-center text-[13.5px] text-muted-coffee">
                No upcoming appointments assigned yet.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
                {upcomingAppointments.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-[13.5px]"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-[var(--color-obsidian-espresso)] truncate">
                        {a.customerName}
                      </p>
                      <p className="text-[12.5px] text-muted-coffee truncate">
                        {fmtDateTime(a.startsAt, timezone)}, {a.servicesSummary}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <Badge variant={STATUS_BADGE[a.status] ?? "neutral"}>
                        {a.status.replace("_", " ")}
                      </Badge>
                      <span className="font-semibold tabular-nums text-[var(--color-obsidian-espresso)]">
                        {money(a.bookedTotal)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Recent Attendance Log */}
        <aside className="lg:col-span-4">
          <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)] border-b border-[var(--color-obsidian-espresso)]/10 pb-3.5">
              Recent attendance
            </h2>
            {recentAttendance.length === 0 ? (
              <p className="py-6 text-[13px] text-muted-coffee">
                No attendance logged yet.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
                {recentAttendance.map((row) => (
                  <li
                    key={row.workDate}
                    className="flex items-center justify-between gap-3 py-3 text-[13px]"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
                        {row.workDate}
                      </p>
                      <p className="text-[12px] text-muted-coffee tabular-nums">
                        {fmtTime(row.checkInAt, timezone)} to{" "}
                        {fmtTime(row.checkOutAt, timezone)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        row.status === "present"
                          ? "sage"
                          : row.status === "absent"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {row.status.replace("_", " ")}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
