"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addDays,
  addMonths,
  addWeeks,
  format,
  isSameDay,
  parseISO,
} from "date-fns";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Plus,
  UserRound,
} from "lucide-react";
import {
  rescheduleAppointmentAction,
  updateAppointmentStatusAction,
} from "../actions/appointment.actions";
import type {
  AppointmentRecord,
  AvailabilitySlot,
  BookableEmployee,
  CalendarViewMode,
  EmployeeLeaveWindow,
  EmployeeScheduleRule,
  SelectableCustomer,
  SelectableService,
} from "../types/appointment.types";
import { AppointmentBookingDialog } from "./AppointmentBookingDialog";
import { AppointmentStatusBadge } from "./AppointmentStatusBadge";
import { StaffSchedulesPanel } from "./StaffSchedulesPanel";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortTime } from "@/lib/formatting/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ActionResult } from "@/types/common.types";

interface AppointmentsClientProps {
  view: CalendarViewMode;
  activeDate: string; // YYYY-MM-DD
  appointments: AppointmentRecord[];
  employees: BookableEmployee[];
  schedules: EmployeeScheduleRule[];
  leaves: EmployeeLeaveWindow[];
  services: SelectableService[];
  customers: SelectableCustomer[];
  currencyCode: string;
  canManage: boolean;
}

const initialResult: ActionResult = { success: false };

export function AppointmentsClient({
  view,
  activeDate,
  appointments,
  employees,
  schedules,
  leaves,
  services,
  customers,
  currencyCode,
  canManage,
}: AppointmentsClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"calendar" | "staff">("calendar");
  const [bookingOpen, setBookingOpen] = useState(false);
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRecord | null>(null);

  const [rsDate, setRsDate] = useState(activeDate);
  const [rsEmployeeId, setRsEmployeeId] = useState("");
  const [rsSlots, setRsSlots] = useState<AvailabilitySlot[]>([]);
  const [rsSlotIso, setRsSlotIso] = useState("");
  const [rsLoading, setRsLoading] = useState(false);

  const [rsState, rsAction, isRescheduling] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await rescheduleAppointmentAction(prev, fd);
      if (res.success) {
        setRescheduleTarget(null);
      }
      return res;
    },
    initialResult,
  );

  useEffect(() => {
    if (!rescheduleTarget || !rsEmployeeId || !rsDate) return;
    const serviceIds = rescheduleTarget.services.map((s) => s.service_id);
    if (serviceIds.length === 0) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setRsLoading(true);
      try {
        const params = new URLSearchParams({
          date: rsDate,
          serviceIds: serviceIds.join(","),
          employeeId: rsEmployeeId,
          excludeAppointmentId: rescheduleTarget.id,
        });
        const res = await fetch(`/api/availability?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { slots: AvailabilitySlot[] };
          setRsSlots(data.slots);
          setRsSlotIso((curr) =>
            data.slots.some((s) => s.startsAtIso === curr)
              ? curr
              : (data.slots[0]?.startsAtIso ?? ""),
          );
        }
      } catch {
        // Ignore abort
      } finally {
        setRsLoading(false);
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [rescheduleTarget, rsDate, rsEmployeeId]);

  const parsedActive = parseISO(activeDate);

  function navigate(nextView: CalendarViewMode, nextDate: string) {
    router.push(`/appointments?view=${nextView}&date=${nextDate}`);
  }

  function stepDate(direction: -1 | 1) {
    const next =
      view === "day"
        ? addDays(parsedActive, direction)
        : view === "week"
          ? addWeeks(parsedActive, direction)
          : addMonths(parsedActive, direction);
    navigate(view, format(next, "yyyy-MM-dd"));
  }

  async function handleStatus(id: string, status: string) {
    setStatusError(null);
    const res = await updateAppointmentStatusAction(id, status);
    if (!res.success) {
      setStatusError(res.error ?? "Could not update status.");
    }
  }

  function openReschedule(appt: AppointmentRecord) {
    setRescheduleTarget(appt);
    setRsDate(format(parseISO(appt.starts_at), "yyyy-MM-dd"));
    setRsEmployeeId(appt.employee_id ?? employees[0]?.id ?? "");
    setRsSlotIso("");
  }

  const visibleAppointments = appointments.filter(
    (a) => employeeFilter === "all" || a.employee_id === employeeFilter,
  );

  // Group by YYYY-MM-DD for week/month rendering
  const grouped = new Map<string, AppointmentRecord[]>();
  for (const appt of visibleAppointments) {
    const key = format(parseISO(appt.starts_at), "yyyy-MM-dd");
    const list = grouped.get(key) ?? [];
    list.push(appt);
    grouped.set(key, list);
  }
  const sortedDates = Array.from(grouped.keys()).sort();

  const headerLabel =
    view === "day"
      ? format(parsedActive, "EEEE, dd MMM yyyy")
      : view === "week"
        ? `Week of ${format(parsedActive, "dd MMM yyyy")}`
        : format(parsedActive, "MMMM yyyy");

  return (
    <div className="space-y-5">
      {/* Top Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border bg-soft-oat/60 p-1">
          <button
            type="button"
            onClick={() => setTab("calendar")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "calendar"
                ? "bg-warm-white text-deep-espresso shadow-[var(--shadow-soft)]"
                : "text-muted-coffee hover:text-deep-espresso"
            }`}
          >
            Calendar &amp; Bookings
          </button>
          <button
            type="button"
            onClick={() => setTab("staff")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "staff"
                ? "bg-warm-white text-deep-espresso shadow-[var(--shadow-soft)]"
                : "text-muted-coffee hover:text-deep-espresso"
            }`}
          >
            Staff &amp; Hours ({employees.length})
          </button>
        </div>

        {canManage ? (
          <Button
            type="button"
            onClick={() => setBookingOpen(true)}
            disabled={employees.length === 0 || services.length === 0 || customers.length === 0}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Appointment
          </Button>
        ) : null}
      </div>

      {tab === "staff" ? (
        <StaffSchedulesPanel
          employees={employees}
          schedules={schedules}
          leaves={leaves}
          canManage={canManage}
        />
      ) : (
        <>
          {/* Calendar Toolbar */}
          <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-warm-white p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => stepDate(-1)}
                aria-label="Previous period"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate(view, format(new Date(), "yyyy-MM-dd"))}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => stepDate(1)}
                aria-label="Next period"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <span className="ml-2 font-serif text-xl font-semibold text-deep-espresso">
                {headerLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Filter by stylist"
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                className="min-h-[36px] w-44 text-xs"
              >
                <option value="all">All stylists</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name}
                  </option>
                ))}
              </Select>

              <div className="inline-flex rounded-lg border border-border bg-soft-oat/50 p-0.5">
                {(["day", "week", "month"] as CalendarViewMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => navigate(mode, activeDate)}
                    className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                      view === mode
                        ? "bg-warm-white text-deep-espresso shadow-[var(--shadow-soft)]"
                        : "text-muted-coffee hover:text-deep-espresso"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {employees.length === 0 || customers.length === 0 ? (
            <Card className="p-4 border-[#EAD4B0] bg-warning-soft/60 text-xs text-[#704A1A]">
              {employees.length === 0
                ? "Add a stylist in the Staff & Hours tab before creating bookings. "
                : null}
              {customers.length === 0 ? (
                <>
                  Add a customer under{" "}
                  <Link href="/customers" className="font-semibold underline">
                    Customers
                  </Link>{" "}
                  before creating bookings.
                </>
              ) : null}
            </Card>
          ) : null}

          {statusError ? (
            <p
              role="alert"
              className="rounded-xl border border-[#E7C0B8] bg-danger-soft px-4 py-2.5 text-xs text-danger"
            >
              {statusError}
            </p>
          ) : null}

          {/* Appointment Feed / Calendar Cards */}
          {visibleAppointments.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={CalendarIcon}
                title="No appointments in this period"
                description="Schedule a walk-in, phone, or planned appointment. Double-bookings and leave conflicts are automatically prevented."
                action={
                  canManage && employees.length > 0 && customers.length > 0 ? (
                    <Button type="button" onClick={() => setBookingOpen(true)}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Book Appointment
                    </Button>
                  ) : null
                }
              />
            </Card>
          ) : (
            <div className="space-y-5">
              {sortedDates.map((dateKey) => {
                const dayAppts = grouped.get(dateKey) ?? [];
                const d = parseISO(dateKey);
                const today = isSameDay(d, new Date());
                return (
                  <section key={dateKey} className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-coffee">
                        {format(d, "EEEE, dd MMM yyyy")}
                      </h2>
                      {today ? <Badge variant="caramel">Today</Badge> : null}
                      <span className="text-xs text-muted-coffee/75">
                        ({dayAppts.length})
                      </span>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      {dayAppts.map((appt) => (
                        <Card
                          key={appt.id}
                          className="p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-caramel tabular-nums">
                                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                  {formatShortTime(appt.starts_at)} –{" "}
                                  {formatShortTime(appt.ends_at)}
                                </span>
                                <AppointmentStatusBadge status={appt.status} />
                              </div>

                              <Link
                                href={`/customers/${appt.customer_id}`}
                                className="mt-1.5 block font-semibold text-deep-espresso hover:text-caramel transition-colors truncate"
                              >
                                {appt.customer_name}
                              </Link>
                              <p className="text-xs text-muted-coffee flex items-center gap-1.5 mt-0.5">
                                <UserRound className="h-3 w-3" aria-hidden="true" />
                                {appt.employee_name ?? "Unassigned"} ·{" "}
                                {appt.source.replace("_", " ")}
                              </p>
                            </div>
                            <span className="font-semibold text-sm text-deep-espresso tabular-nums shrink-0">
                              {formatCurrency(appt.booked_total, currencyCode)}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {appt.services.map((s) => (
                              <Badge key={s.id} variant="neutral">
                                {s.service_name_snapshot}
                              </Badge>
                            ))}
                          </div>

                          {appt.notes ? (
                            <p className="text-xs text-muted-coffee bg-ivory/60 rounded-lg px-2.5 py-1.5">
                              {appt.notes}
                            </p>
                          ) : null}

                          {canManage &&
                          appt.status !== "cancelled" &&
                          appt.status !== "completed" ? (
                            <div className="flex flex-wrap items-center gap-1.5 border-t border-border/80 pt-2.5">
                              {appt.status === "booked" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleStatus(appt.id, "confirmed")}
                                >
                                  Confirm
                                </Button>
                              ) : null}
                              {appt.status === "booked" ||
                              appt.status === "confirmed" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleStatus(appt.id, "checked_in")}
                                >
                                  Check In
                                </Button>
                              ) : null}
                              {appt.status === "checked_in" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="espresso"
                                  onClick={() => handleStatus(appt.id, "in_service")}
                                >
                                  Start
                                </Button>
                              ) : null}
                              {appt.status === "in_service" ||
                              appt.status === "checked_in" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() => handleStatus(appt.id, "completed")}
                                >
                                  Complete
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openReschedule(appt)}
                              >
                                Reschedule
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => handleStatus(appt.id, "no_show")}
                              >
                                No Show
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-danger hover:bg-danger-soft hover:text-danger ml-auto"
                                onClick={() => handleStatus(appt.id, "cancelled")}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : null}
                        </Card>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Create Dialog */}
      <AppointmentBookingDialog
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        defaultDate={activeDate}
        currencyCode={currencyCode}
        customers={customers}
        employees={employees}
        services={services}
      />

      {/* Reschedule Dialog */}
      <Dialog
        open={Boolean(rescheduleTarget)}
        onOpenChange={(open) => {
          if (!open) setRescheduleTarget(null);
        }}
      >
        <DialogContent className="w-[min(94vw,30rem)]">
          <DialogHeader>
            <DialogTitle>Reschedule appointment</DialogTitle>
            <DialogDescription>
              {rescheduleTarget
                ? `Moving booking for ${rescheduleTarget.customer_name}.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <form action={rsAction} className="space-y-4">
            <input
              type="hidden"
              name="appointment_id"
              value={rescheduleTarget?.id ?? ""}
            />
            <input type="hidden" name="starts_at" value={rsSlotIso} />
            {rsState.error ? (
              <p role="alert" className="text-xs text-danger">
                {rsState.error}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="rs-emp">Stylist</Label>
                <Select
                  id="rs-emp"
                  name="employee_id"
                  value={rsEmployeeId}
                  onChange={(e) => setRsEmployeeId(e.target.value)}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="rs-date">New date</Label>
                <Input
                  id="rs-date"
                  type="date"
                  value={rsDate}
                  onChange={(e) => setRsDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <Label>Available slots</Label>
              {rsLoading ? (
                <p className="flex items-center gap-2 text-xs text-muted-coffee py-3">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Loading slots…
                </p>
              ) : rsSlots.length === 0 ? (
                <p className="text-xs text-muted-coffee py-2">
                  No free slots on this date for the selected stylist.
                </p>
              ) : (
                <div className="grid max-h-36 grid-cols-3 gap-1.5 overflow-y-auto rounded-xl border border-border bg-ivory/35 p-2">
                  {rsSlots.map((slot) => (
                    <button
                      key={slot.startsAtIso}
                      type="button"
                      onClick={() => setRsSlotIso(slot.startsAtIso)}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-medium cursor-pointer ${
                        rsSlotIso === slot.startsAtIso
                          ? "border-caramel bg-caramel text-warm-white"
                          : "border-border bg-warm-white text-deep-espresso hover:border-caramel"
                      }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRescheduleTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isRescheduling || !rsSlotIso}>
                {isRescheduling ? "Saving…" : "Save New Time"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
