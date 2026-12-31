"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addDays,
  addMonths,
  addWeeks,
  format,
  parseISO,
} from "date-fns";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  UserRound,
} from "lucide-react";
import {
  rescheduleAppointmentAction,
  updateAppointmentStatusAction,
} from "../actions/appointment.actions";
import { acceptBookingRequestAsAdminAction } from "../actions/booking-requests.actions";
import { respondToBookingRequestAction } from "@/features/employees/actions/my-day.actions";
import type {
  AppointmentRecord,
  AvailabilitySlot,
  BookableEmployee,
  CalendarViewMode,
  SelectableCustomer,
  SelectableService,
} from "../types/appointment.types";
import { getPipelineStage } from "../utils/pipeline";
import { AppointmentBookingDialog } from "./AppointmentBookingDialog";
import { AppointmentStatusBadge } from "./AppointmentStatusBadge";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortDate, formatShortTime } from "@/lib/formatting/dates";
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
import { Input, Label } from "@/components/ui/input";
import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm-button";
import { UiSelect, type UiSelectOption } from "@/components/ui/ui-select";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ActionResult } from "@/types/common.types";

interface AppointmentsClientProps {
  view: CalendarViewMode;
  activeDate: string; // YYYY-MM-DD
  appointments: AppointmentRecord[];
  employees: BookableEmployee[];
  services: SelectableService[];
  customers: SelectableCustomer[];
  currencyCode: string;
  canManage: boolean;
}

const initialResult: ActionResult = { success: false };

const STATUS_FILTER_OPTIONS: UiSelectOption[] = [
  { value: "active", label: "Active pipeline" },
  { value: "all", label: "All (incl. cancelled / no-show)" },
  { value: "booked", label: "Booked (needs confirm)" },
  { value: "upcoming", label: "Upcoming (confirmed)" },
  { value: "ongoing", label: "Ongoing only" },
  { value: "completed", label: "Completed only" },
  { value: "checked_in", label: "Status: Checked in" },
  { value: "in_service", label: "Status: In service" },
  { value: "cancelled", label: "Status: Cancelled" },
  { value: "no_show", label: "Status: No show" },
];

const SOURCE_FILTER_OPTIONS: UiSelectOption[] = [
  { value: "all", label: "All sources" },
  { value: "walk_in", label: "Walk-in" },
  { value: "staff", label: "Front desk / Staff" },
  { value: "phone", label: "Phone" },
  { value: "online", label: "Online" },
  { value: "other", label: "Other" },
];

const SORT_OPTIONS: UiSelectOption[] = [
  { value: "time_asc", label: "Sort: Earliest first" },
  { value: "time_desc", label: "Sort: Latest first" },
  { value: "price_desc", label: "Sort: Price high to low" },
  { value: "customer_asc", label: "Sort: Customer (A–Z)" },
];

const PIPELINE_COLUMNS = [
  {
    key: "booked" as const,
    label: "Booked",
    description: "Needs stylist confirm / assign",
  },
  {
    key: "upcoming" as const,
    label: "Upcoming",
    description: "Confirmed chairs",
  },
  {
    key: "ongoing" as const,
    label: "Ongoing",
    description: "Checked in and in service",
  },
  {
    key: "completed" as const,
    label: "Completed",
    description: "Finished visits",
  },
];

export function AppointmentsClient({
  view,
  activeDate,
  appointments,
  employees,
  services,
  customers,
  currencyCode,
  canManage,
}: AppointmentsClientProps) {
  const router = useRouter();
  const [bookingOpen, setBookingOpen] = useState(false);

  // Filters & sorting
  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sortBy, setSortBy] = useState("time_asc");
  const [showDropped, setShowDropped] = useState(false);

  const [statusError, setStatusError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<
    "booked" | "upcoming" | "ongoing" | "completed" | null
  >(null);
  const [detailTarget, setDetailTarget] = useState<AppointmentRecord | null>(
    null,
  );
  const [assignEmployeeId, setAssignEmployeeId] = useState("");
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
  const money = (v: number) => formatCurrency(v, currencyCode);

  const employeeFilterOptions = useMemo<UiSelectOption[]>(
    () => [
      { value: "all", label: "All stylists" },
      ...employees.map((emp) => ({
        value: emp.id,
        label: emp.full_name,
        description: emp.title ?? undefined,
      })),
    ],
    [employees],
  );

  const rescheduleEmployeeOptions = useMemo<UiSelectOption[]>(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: e.full_name,
        description: e.title ?? undefined,
      })),
    [employees],
  );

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

  function openDetail(appt: AppointmentRecord) {
    setDetailTarget(appt);
    const eligible =
      appt.employee_id === null &&
      appt.candidate_employee_ids &&
      appt.candidate_employee_ids.length > 0
        ? employees.filter((e) => appt.candidate_employee_ids!.includes(e.id))
        : employees;
    setAssignEmployeeId(
      appt.employee_id ?? eligible[0]?.id ?? employees[0]?.id ?? "",
    );
  }

  async function handleConfirmBookedAdmin(appt: AppointmentRecord) {
    const empId = assignEmployeeId || appt.employee_id || employees[0]?.id || "";
    if (!empId) {
      setStatusError("Select a stylist to confirm this booking.");
      return;
    }
    setStatusError(null);
    setBusyId(appt.id);
    try {
      const res = await acceptBookingRequestAsAdminAction(appt.id, empId);
      if (!res.success) {
        setStatusError(res.error ?? "Could not confirm booking.");
        return;
      }
      setDetailTarget(null);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleStylistBookingDecision(
    apptId: string,
    decision: "accept" | "decline",
  ) {
    setStatusError(null);
    setBusyId(apptId);
    try {
      const res = await respondToBookingRequestAction(apptId, decision);
      if (!res.success) {
        setStatusError(res.error ?? "Could not update booking.");
        return;
      }
      setDetailTarget(null);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatus(id: string, status: string) {
    setStatusError(null);
    setBusyId(id);
    try {
      const res = await updateAppointmentStatusAction(id, status);
      if (!res.success) {
        setStatusError(res.error ?? "Could not update status.");
        return;
      }
      setDetailTarget(null);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  function openReschedule(appt: AppointmentRecord) {
    setRescheduleTarget(appt);
    setRsDate(format(parseISO(appt.starts_at), "yyyy-MM-dd"));
    setRsEmployeeId(appt.employee_id ?? employees[0]?.id ?? "");
    setRsSlotIso("");
  }

  const hasFilters =
    Boolean(search.trim()) ||
    employeeFilter !== "all" ||
    statusFilter !== "active" ||
    sourceFilter !== "all" ||
    sortBy !== "time_asc";

  function resetFilters() {
    setSearch("");
    setEmployeeFilter("all");
    setStatusFilter("active");
    setSourceFilter("all");
    setSortBy("time_asc");
    setShowDropped(false);
  }

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = appointments.filter((a) => {
      if (employeeFilter !== "all" && a.employee_id !== employeeFilter) {
        return false;
      }
      if (sourceFilter !== "all" && a.source !== sourceFilter) {
        return false;
      }
      const stage = getPipelineStage(a.status);
      if (statusFilter === "active") {
        // Keep dropped counted separately in droppedAppointments
      } else if (statusFilter === "all") {
        // Include everything
      } else if (
        statusFilter === "booked" ||
        statusFilter === "upcoming" ||
        statusFilter === "ongoing" ||
        statusFilter === "completed"
      ) {
        if (stage !== statusFilter) return false;
      } else if (a.status !== statusFilter) {
        return false;
      }

      if (q) {
        const servicesText = a.services
          .map((s) => s.service_name_snapshot)
          .join(" ");
        const hay = `${a.customer_name} ${a.customer_phone ?? ""} ${a.employee_name ?? ""} ${servicesText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case "time_desc":
          return new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime();
        case "price_desc":
          return b.booked_total - a.booked_total;
        case "customer_asc":
          return a.customer_name.localeCompare(b.customer_name);
        case "time_asc":
        default:
          return new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
      }
    });
    return sorted;
  }, [appointments, search, employeeFilter, statusFilter, sourceFilter, sortBy]);

  const pipeline = useMemo(() => {
    const booked: AppointmentRecord[] = [];
    const upcoming: AppointmentRecord[] = [];
    const ongoing: AppointmentRecord[] = [];
    const completed: AppointmentRecord[] = [];
    const dropped: AppointmentRecord[] = [];

    for (const appt of filteredAppointments) {
      const stage = getPipelineStage(appt.status);
      if (stage === "booked") booked.push(appt);
      else if (stage === "upcoming") upcoming.push(appt);
      else if (stage === "ongoing") ongoing.push(appt);
      else if (stage === "completed") completed.push(appt);
      else dropped.push(appt);
    }

    return { booked, upcoming, ongoing, completed, dropped };
  }, [filteredAppointments]);

  const headerLabel =
    view === "day"
      ? format(parsedActive, "EEEE, dd MMM yyyy")
      : view === "week"
        ? `Week of ${format(parsedActive, "dd MMM yyyy")}`
        : format(parsedActive, "MMMM yyyy");

  const showDroppedSection =
    pipeline.dropped.length > 0 &&
    (showDropped ||
      statusFilter === "all" ||
      statusFilter === "cancelled" ||
      statusFilter === "no_show");

  const onlyDroppedFilter =
    statusFilter === "cancelled" || statusFilter === "no_show";

  function renderPipelineCard(appt: AppointmentRecord, dark: boolean) {
    const isBusy = busyId === appt.id;
    const isMultiDay = view !== "day";
    return (
      <article
        key={appt.id}
        className={`rounded-[var(--radius-inner)] border p-3.5 space-y-2.5 ${
          dark
            ? "border-warm-white/12 bg-warm-white/[0.06] text-warm-white"
            : "border-[var(--color-obsidian-espresso)]/10 bg-[var(--color-alabaster)]/55 text-[var(--color-obsidian-espresso)]"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 text-[11.5px] font-semibold tabular-nums ${
                  dark ? "text-[#F4B293]" : "text-[var(--color-signal-terracotta)]"
                }`}
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                {isMultiDay ? `${formatShortDate(appt.starts_at)}, ` : ""}
                {formatShortTime(appt.starts_at)} – {formatShortTime(appt.ends_at)}
              </span>
              <AppointmentStatusBadge status={appt.status} />
            </div>

            <Link
              href={`/customers/${appt.customer_id}`}
              className={`mt-1 block truncate text-[14px] font-semibold transition-colors ${
                dark ? "hover:text-[#F4B293]" : "hover:text-[var(--color-signal-terracotta)]"
              }`}
            >
              {appt.customer_name}
            </Link>
            <p
              className={`mt-0.5 flex items-center gap-1 truncate text-[11.5px] ${
                dark ? "text-soft-oat/65" : "text-muted-coffee"
              }`}
            >
              <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {appt.employee_name ?? "Unassigned"},{" "}
                {appt.source.replace("_", " ")}
              </span>
            </p>
          </div>
          <span className="shrink-0 text-[13.5px] font-bold tabular-nums">
            {money(appt.booked_total)}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {appt.services.map((s) => (
            <span
              key={s.id}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                dark
                  ? "bg-warm-white/10 text-soft-oat/85"
                  : "bg-warm-white text-[var(--color-obsidian-espresso)] border border-[var(--color-obsidian-espresso)]/8"
              }`}
            >
              {s.service_name_snapshot}
            </span>
          ))}
        </div>

        {appt.notes ? (
          <p
            className={`rounded-lg px-2.5 py-1.5 text-[11.5px] ${
              dark ? "bg-warm-white/8 text-soft-oat/75" : "bg-warm-white text-muted-coffee"
            }`}
          >
            {appt.notes}
          </p>
        ) : null}

        {appt.status === "booked" ? (
          <div className="space-y-3 border-t border-[var(--color-obsidian-espresso)]/10 pt-3">
            {canManage ? (
              <>
                <div>
                  <Label htmlFor={`assign-emp-${appt.id}`}>
                    {appt.employee_id === null
                      ? "Assign stylist (Any available)"
                      : "Assigned stylist"}
                  </Label>
                  <UiSelect
                    id={`assign-emp-${appt.id}`}
                    value={assignEmployeeId}
                    onValueChange={setAssignEmployeeId}
                    options={(
                      appt.employee_id === null &&
                      appt.candidate_employee_ids &&
                      appt.candidate_employee_ids.length > 0
                        ? employees.filter((e) =>
                            appt.candidate_employee_ids!.includes(e.id),
                          )
                        : employees
                    ).map((e) => ({
                      value: e.id,
                      label: e.full_name,
                      description: e.title ?? undefined,
                    }))}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy || !assignEmployeeId}
                    onClick={() => handleConfirmBookedAdmin(appt)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-[var(--color-signal-terracotta)] px-3 text-[12px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : null}
                    <span>
                      {appt.employee_id === null
                        ? "Confirm & assign"
                        : "Confirm booking"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setDetailTarget(null);
                      openReschedule(appt);
                    }}
                    className="inline-flex h-8 items-center rounded-[7px] border border-[var(--color-obsidian-espresso)]/14 bg-warm-white px-2.5 text-[11.5px] font-medium text-muted-coffee hover:text-[var(--color-obsidian-espresso)] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Reschedule
                  </button>
                  <HoldToConfirmButton
                    size="sm"
                    variant="subtle"
                    busy={isBusy}
                    holdingLabel="Hold to cancel…"
                    onConfirm={() => handleStatus(appt.id, "cancelled")}
                    className="ml-auto h-8"
                  >
                    Hold to cancel
                  </HoldToConfirmButton>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleStylistBookingDecision(appt.id, "accept")}
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[7px] bg-[var(--color-signal-terracotta)] px-3 text-[12px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>Confirm booking</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleStylistBookingDecision(appt.id, "decline")}
                  className="inline-flex h-8 items-center rounded-[7px] border border-[var(--color-obsidian-espresso)]/16 bg-warm-white px-3 text-[12px] font-medium text-danger hover:bg-danger-soft disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Decline
                </button>
              </div>
            )}
          </div>
        ) : canManage && appt.status !== "cancelled" && appt.status !== "no_show" ? (
          <div
            className={`flex flex-wrap items-center gap-1.5 border-t pt-2.5 ${
              dark ? "border-warm-white/12" : "border-[var(--color-obsidian-espresso)]/10"
            }`}
          >
            {appt.status === "confirmed" ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleStatus(appt.id, "checked_in")}
                className="inline-flex h-7 items-center rounded-[7px] bg-[var(--color-obsidian-espresso)] px-2.5 text-[11.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Check in
              </button>
            ) : null}
            {appt.status === "checked_in" ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleStatus(appt.id, "in_service")}
                className="inline-flex h-7 items-center rounded-[7px] bg-warm-white px-2.5 text-[11.5px] font-semibold text-[var(--color-obsidian-espresso)] hover:bg-soft-oat disabled:opacity-50 transition-colors cursor-pointer"
              >
                Start service
              </button>
            ) : null}
            {appt.status === "checked_in" || appt.status === "in_service" ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleStatus(appt.id, "completed")}
                className="inline-flex h-7 items-center rounded-[7px] bg-[var(--color-signal-terracotta)] px-2.5 text-[11.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Complete
              </button>
            ) : null}
            {appt.status === "completed" ? (
              <Link
                href="/billing"
                className="inline-flex h-7 items-center rounded-[7px] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-2.5 text-[11.5px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-signal-terracotta)] hover:text-[var(--color-signal-terracotta)] transition-colors"
              >
                Open billing
              </Link>
            ) : (
              <>
                {appt.status === "confirmed" ? (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setDetailTarget(null);
                        openReschedule(appt);
                      }}
                      className={`inline-flex h-7 items-center rounded-[7px] border px-2.5 text-[11.5px] font-medium disabled:opacity-50 transition-colors cursor-pointer ${
                        dark
                          ? "border-warm-white/18 text-soft-oat/85 hover:bg-warm-white/10"
                          : "border-[var(--color-obsidian-espresso)]/14 bg-warm-white text-muted-coffee hover:text-[var(--color-obsidian-espresso)]"
                      }`}
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStatus(appt.id, "no_show")}
                      className={`inline-flex h-7 items-center rounded-[7px] px-2 text-[11.5px] font-medium disabled:opacity-50 transition-colors cursor-pointer ${
                        dark
                          ? "text-soft-oat/65 hover:text-warm-white"
                          : "text-muted-coffee hover:text-[var(--color-obsidian-espresso)]"
                      }`}
                    >
                      No show
                    </button>
                  </>
                ) : null}
                <HoldToConfirmButton
                  size="sm"
                  variant="subtle"
                  busy={isBusy}
                  holdingLabel="Hold to cancel…"
                  onConfirm={() => handleStatus(appt.id, "cancelled")}
                  className="ml-auto"
                >
                  Hold to cancel
                </HoldToConfirmButton>
              </>
            )}
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <div className="space-y-5">
      {/* Date Navigation & Primary CTA */}
      <div className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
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
            <span className="ml-1 font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
              {headerLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/12 bg-[var(--color-alabaster)] p-0.5">
              {(["day", "week", "month"] as CalendarViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => navigate(mode, activeDate)}
                  className={`rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-[12px] font-semibold capitalize transition-colors cursor-pointer ${
                    view === mode
                      ? "bg-[var(--color-obsidian-espresso)] text-warm-white"
                      : "text-muted-coffee hover:text-[var(--color-obsidian-espresso)]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {canManage ? (
              <Button
                type="button"
                onClick={() => setBookingOpen(true)}
                disabled={employees.length === 0 || services.length === 0}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Appointment
              </Button>
            ) : null}
          </div>
        </div>

        {/* Custom UI Filters Row (zero native OS select pickers) */}
        <div className="grid gap-2.5 border-t border-[var(--color-obsidian-espresso)]/8 pt-3.5 sm:grid-cols-2 lg:grid-cols-[1.3fr_repeat(4,1fr)_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-coffee"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search appointments"
              placeholder="Search guest, phone, or service"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white pl-9 pr-3 text-[13px] text-[var(--color-obsidian-espresso)] placeholder:text-muted-coffee/70 focus:border-[var(--color-signal-terracotta)] focus:outline-none"
            />
          </div>

          <UiSelect
            ariaLabel="Filter by stylist"
            value={employeeFilter}
            onValueChange={setEmployeeFilter}
            options={employeeFilterOptions}
            searchable={employees.length > 6}
            searchPlaceholder="Search stylist…"
          />

          <UiSelect
            ariaLabel="Filter by stage or status"
            value={statusFilter}
            onValueChange={setStatusFilter}
            options={STATUS_FILTER_OPTIONS}
          />

          <UiSelect
            ariaLabel="Filter by booking source"
            value={sourceFilter}
            onValueChange={setSourceFilter}
            options={SOURCE_FILTER_OPTIONS}
          />

          <UiSelect
            ariaLabel="Sort appointments"
            value={sortBy}
            onValueChange={setSortBy}
            options={SORT_OPTIONS}
          />

          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-[12.5px] font-semibold text-muted-coffee hover:text-[var(--color-obsidian-espresso)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          ) : null}
        </div>
      </div>

      {employees.length === 0 ? (
        <Card className="p-4 border-[#EAD4B0] bg-warning-soft/60 text-xs text-[#704A1A]">
          Add a stylist under{" "}
          <Link href="/employees" className="font-semibold underline">
            Employees
          </Link>{" "}
          before creating bookings.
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

      {/* 3-Stage Compact Appointment Pipeline: numbers only until clicked */}
      {appointments.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={CalendarIcon}
            title="No appointments in this period"
            description="Schedule a walk-in, phone, or planned appointment. Double-bookings and leave conflicts are automatically prevented."
            action={
              canManage && employees.length > 0 && services.length > 0 ? (
                <Button type="button" onClick={() => setBookingOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Book Appointment
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <>
          {!onlyDroppedFilter ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
                {PIPELINE_COLUMNS.map((col) => {
                  const items = pipeline[col.key];
                  const isSelected = activeStage === col.key;
                  const needsAttention =
                    (col.key === "booked" || col.key === "ongoing") &&
                    items.length > 0;
                  return (
                    <button
                      key={col.key}
                      type="button"
                      aria-expanded={isSelected}
                      onClick={() =>
                        setActiveStage((curr) =>
                          curr === col.key ? null : col.key,
                        )
                      }
                      className={`group flex flex-col justify-between rounded-[var(--radius-outer)] border p-3.5 sm:p-5 text-left transition-[background-color,border-color] duration-150 cursor-pointer ${
                        isSelected
                          ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white shadow-[var(--shadow-elevated)]"
                          : needsAttention
                            ? "border-[var(--color-signal-terracotta)]/45 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-signal-terracotta)]"
                            : "border-[var(--color-obsidian-espresso)]/12 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)]/35"
                      }`}
                    >
                      <span
                        className={`text-[12px] sm:text-[13px] font-semibold ${
                          isSelected ? "text-soft-oat/75" : "text-muted-coffee"
                        }`}
                      >
                        {col.label}
                      </span>
                      <span
                        className={`mt-2 font-display text-[clamp(1.75rem,3.6vw,2.6rem)] font-bold leading-none tracking-[-0.035em] tabular-nums ${
                          isSelected && col.key === "booked"
                            ? "text-[var(--color-signal-terracotta)]"
                            : isSelected && col.key === "ongoing"
                              ? "text-[var(--color-signal-terracotta)]"
                              : ""
                        }`}
                      >
                        {items.length}
                      </span>
                      <span
                        className={`mt-2 hidden sm:block text-[11.5px] ${
                          isSelected ? "text-soft-oat/60" : "text-muted-coffee/80"
                        }`}
                      >
                        {isSelected ? "Click to collapse" : col.description}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeStage ? (() => {
                const colMeta = PIPELINE_COLUMNS.find((c) => c.key === activeStage)!;
                const stageItems = pipeline[activeStage];
                return (
                  <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/12 bg-warm-white overflow-hidden">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--color-obsidian-espresso)]/10 px-5 py-3.5">
                      <div>
                        <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                          {colMeta.label} ({stageItems.length})
                        </h2>
                        <p className="text-[12px] text-muted-coffee">
                          {activeStage === "booked"
                            ? "Click a booking to confirm or assign a stylist. Confirmed bookings move to Upcoming."
                            : "Click any row to view full details and actions."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveStage(null)}
                        className="text-[12px] font-semibold text-muted-coffee hover:text-[var(--color-obsidian-espresso)] cursor-pointer"
                      >
                        Close
                      </button>
                    </div>

                    {stageItems.length === 0 ? (
                      <p className="px-5 py-8 text-center text-[13px] text-muted-coffee">
                        No {colMeta.label.toLowerCase()} appointments.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
                        {stageItems.map((appt) => (
                          <li key={appt.id}>
                            <button
                              type="button"
                              onClick={() => openDetail(appt)}
                              className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-[var(--color-alabaster)]/70 transition-colors cursor-pointer"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13.5px] font-semibold text-[var(--color-obsidian-espresso)]">
                                  {appt.customer_name}
                                  {appt.status === "booked" && !appt.employee_id ? (
                                    <span className="ml-2 inline-flex rounded-full bg-[var(--color-signal-terracotta)]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--color-signal-terracotta)]">
                                      Any available
                                    </span>
                                  ) : null}
                                </p>
                                <p className="truncate text-[12px] text-muted-coffee tabular-nums">
                                  {view !== "day"
                                    ? `${formatShortDate(appt.starts_at)}, `
                                    : ""}
                                  {formatShortTime(appt.starts_at)}
                                  {appt.employee_name
                                    ? `, ${appt.employee_name}`
                                    : appt.status === "booked"
                                      ? ", Unassigned"
                                      : ""}
                                </p>
                              </div>
                              <div className="flex items-center gap-2.5 shrink-0">
                                <AppointmentStatusBadge status={appt.status} />
                                <span className="text-[13px] font-semibold tabular-nums text-[var(--color-obsidian-espresso)]">
                                  {money(appt.booked_total)}
                                </span>
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })() : null}
            </div>
          ) : null}

          {/* Cancelled / No-show Collapsible Section */}
          {pipeline.dropped.length > 0 && !showDroppedSection ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowDropped(true)}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--color-obsidian-espresso)]/14 bg-warm-white px-4 text-[12.5px] font-medium text-muted-coffee hover:border-[var(--color-obsidian-espresso)]/35 hover:text-[var(--color-obsidian-espresso)] transition-colors cursor-pointer"
              >
                Show cancelled / no-show ({pipeline.dropped.length})
              </button>
            </div>
          ) : null}

          {showDroppedSection ? (
            <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--color-obsidian-espresso)]/10 pb-3">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-[15px] font-semibold text-[var(--color-obsidian-espresso)]">
                    Cancelled / No-show
                  </h2>
                  <Badge variant="neutral">{pipeline.dropped.length}</Badge>
                </div>
                {!onlyDroppedFilter && statusFilter !== "all" ? (
                  <button
                    type="button"
                    onClick={() => setShowDropped(false)}
                    className="text-[12px] font-semibold text-muted-coffee hover:text-[var(--color-obsidian-espresso)] cursor-pointer"
                  >
                    Hide
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {pipeline.dropped.map((appt) => renderPipelineCard(appt, false))}
              </div>
            </section>
          ) : null}
        </>
      )}

      {/* Entry Full Details Dialog */}
      <Dialog
        open={Boolean(detailTarget)}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
      >
        <DialogContent className="w-[min(94vw,30rem)]">
          <DialogHeader>
            <DialogTitle>{detailTarget?.customer_name ?? "Appointment"}</DialogTitle>
            <DialogDescription>
              {detailTarget
                ? `${formatShortDate(detailTarget.starts_at)}, ${formatShortTime(detailTarget.starts_at)} – ${formatShortTime(detailTarget.ends_at)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {detailTarget ? (
            <div className="space-y-3">
              {renderPipelineCard(detailTarget, false)}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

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
                <UiSelect
                  id="rs-emp"
                  name="employee_id"
                  value={rsEmployeeId}
                  onValueChange={setRsEmployeeId}
                  options={rescheduleEmployeeOptions}
                />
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
