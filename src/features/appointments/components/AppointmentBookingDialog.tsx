"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import { AlertCircle, Clock, Loader2, Search, X } from "lucide-react";
import {
  filterAndGroupServices,
  getCategoryOptions,
  type BookableService,
} from "@/app/(public)/booking/service-picker.utils";
import { createAppointmentAction } from "../actions/appointment.actions";
import type {
  AvailabilitySlot,
  BookableEmployee,
  SelectableCustomer,
  SelectableService,
} from "../types/appointment.types";
import {
  isWalkInCustomerName,
  resolveBookingSourceForCustomer,
  WALK_IN_SENTINEL,
} from "../utils/pipeline";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { UiSelect, type UiSelectOption } from "@/components/ui/ui-select";
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult<{ id: string }> = { success: false };

const SOURCE_OPTIONS: UiSelectOption[] = [
  { value: "walk_in", label: "Walk-in", description: "Guest arrived at front desk" },
  { value: "staff", label: "Front Desk / Staff", description: "Scheduled by team" },
  { value: "phone", label: "Phone Call", description: "Booked via phone" },
  { value: "online", label: "Online", description: "Web booking" },
];

interface AppointmentBookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate: string;
  currencyCode: string;
  customers: SelectableCustomer[];
  employees: BookableEmployee[];
  services: SelectableService[];
}

export function AppointmentBookingDialog({
  open,
  onOpenChange,
  defaultDate,
  currencyCode,
  customers,
  employees,
  services,
}: AppointmentBookingDialogProps) {
  const [customerId, setCustomerId] = useState(
    customers[0]?.id ?? WALK_IN_SENTINEL,
  );
  const [employeeId, setEmployeeId] = useState<string>("any");
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(
    services[0] ? [services[0].id] : [],
  );
  const [serviceCategory, setServiceCategory] = useState("all");
  const [serviceSearch, setServiceSearch] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [source, setSource] = useState(() =>
    resolveBookingSourceForCustomer({
      customerId: customers[0]?.id ?? WALK_IN_SENTINEL,
      customerName: customers[0]?.full_name,
      selectedSource: "staff",
    }),
  );
  const [selectedSlotIso, setSelectedSlotIso] = useState("");
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotSummary, setSlotSummary] = useState({
    duration: 0,
    buffer: 0,
    total: 0,
  });

  const customerOptions = useMemo<UiSelectOption[]>(() => {
    const hasWalkIn = customers.some((c) => isWalkInCustomerName(c.full_name));
    const list: UiSelectOption[] = [];
    if (!hasWalkIn) {
      list.push({
        value: WALK_IN_SENTINEL,
        label: "Walk-in guest",
        description: "Auto-sets booking source to Walk-in",
      });
    }
    for (const c of customers) {
      list.push({
        value: c.id,
        label: c.full_name,
        description: isWalkInCustomerName(c.full_name)
          ? "Walk-in (auto-sets source)"
          : c.phone,
      });
    }
    return list;
  }, [customers]);

  const catalogServices = useMemo<BookableService[]>(
    () => services.map((s) => ({ ...s, description: null })),
    [services],
  );

  const serviceCategoryOptions = useMemo<UiSelectOption[]>(() => {
    const cats = getCategoryOptions(catalogServices);
    return [
      { value: "all", label: `All categories (${services.length})` },
      ...cats.map((c) => ({ value: c.name, label: `${c.name} (${c.count})` })),
    ];
  }, [catalogServices, services.length]);

  const groupedServices = useMemo(
    () => filterAndGroupServices(catalogServices, serviceCategory, serviceSearch),
    [catalogServices, serviceCategory, serviceSearch],
  );

  const serviceById = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services],
  );

  const employeeOptions = useMemo<UiSelectOption[]>(
    () => [
      { value: "any", label: "Any available stylist", description: "Auto-assign open chair" },
      ...employees.map((e) => ({
        value: e.id,
        label: e.full_name,
        description: e.title ?? undefined,
      })),
    ],
    [employees],
  );

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId],
  );
  const isWalkInSelected =
    customerId === WALK_IN_SENTINEL ||
    isWalkInCustomerName(selectedCustomer?.full_name);

  function handleCustomerChange(nextCustomerId: string) {
    setCustomerId(nextCustomerId);
    const nextCustomer = customers.find((c) => c.id === nextCustomerId);
    setSource((curr) =>
      resolveBookingSourceForCustomer({
        customerId: nextCustomerId,
        customerName: nextCustomer?.full_name,
        selectedSource: curr,
      }),
    );
  }

  const [state, formAction, isPending] = useActionState(
    async (prev: ActionResult<{ id: string }>, formData: FormData) => {
      const result = await createAppointmentAction(prev, formData);
      if (result.success) {
        onOpenChange(false);
        setSelectedSlotIso("");
      }
      return result;
    },
    initialResult,
  );

  useEffect(() => {
    if (!open || selectedServiceIds.length === 0 || !date) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSlots(true);
      try {
        const params = new URLSearchParams({
          date,
          serviceIds: selectedServiceIds.join(","),
          employeeId,
        });
        const res = await fetch(`/api/availability?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as {
            slots: AvailabilitySlot[];
            totalDurationMinutes: number;
            bufferMinutes: number;
            bookedTotal: number;
          };
          setSlots(data.slots);
          setSlotSummary({
            duration: data.totalDurationMinutes,
            buffer: data.bufferMinutes,
            total: data.bookedTotal,
          });
          setSelectedSlotIso((curr) =>
            data.slots.some((s) => s.startsAtIso === curr)
              ? curr
              : (data.slots[0]?.startsAtIso ?? ""),
          );
        }
      } catch {
        // Ignore aborted fetches when filters change quickly
      } finally {
        setLoadingSlots(false);
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, date, employeeId, selectedServiceIds]);

  function toggleService(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const tomorrowStr = format(addDays(new Date(), 1), "yyyy-MM-dd");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(95vw,42rem)]">
        <DialogHeader>
          <DialogTitle>New appointment</DialogTitle>
          <DialogDescription>
            Available slots are calculated live from staff schedules, breaks,
            leaves, and buffer times.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="starts_at" value={selectedSlotIso} />
          {selectedServiceIds.map((id) => (
            <input key={id} type="hidden" name="service_ids" value={id} />
          ))}

          {state.error ? (
            <div
              role="alert"
              className="flex gap-2 rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{state.error}</span>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="bk-customer">Customer *</Label>
              <UiSelect
                id="bk-customer"
                name="customer_id"
                value={customerId}
                onValueChange={handleCustomerChange}
                options={customerOptions}
                placeholder="Select customer…"
                searchable
                searchPlaceholder="Search name or phone…"
                required
              />
            </div>
            <div>
              <Label htmlFor="bk-source">Booking source</Label>
              <UiSelect
                id="bk-source"
                name="source"
                value={isWalkInSelected ? "walk_in" : source}
                onValueChange={setSource}
                options={SOURCE_OPTIONS}
                disabled={isWalkInSelected}
              />
              {isWalkInSelected ? (
                <p className="mt-1 text-[11px] text-muted-coffee">
                  Automatically set to Walk-in for walk-in guests.
                </p>
              ) : null}
            </div>
          </div>

          <fieldset className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <legend className="block text-xs font-medium text-deep-espresso">
                Services *
              </legend>
              <span className="text-[11px] font-medium text-muted-coffee tabular-nums">
                {selectedServiceIds.length} selected
              </span>
            </div>

            {selectedServiceIds.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedServiceIds.map((id) => {
                  const svc = serviceById.get(id);
                  if (!svc) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleService(id)}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--color-obsidian-espresso)] px-2.5 py-1 text-[11px] font-medium text-warm-white hover:bg-[var(--color-signal-terracotta)] transition-colors cursor-pointer"
                    >
                      <span className="max-w-[180px] truncate">{svc.name}</span>
                      <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            ) : null}

            {services.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border-strong p-3 text-xs text-muted-coffee">
                No active services found. Add services under /services first.
              </p>
            ) : (
              <>
                <div className="grid gap-2 sm:grid-cols-[190px_1fr]">
                  <UiSelect
                    ariaLabel="Filter services by category"
                    value={serviceCategory}
                    onValueChange={setServiceCategory}
                    options={serviceCategoryOptions}
                    searchable={serviceCategoryOptions.length > 7}
                    searchPlaceholder="Find category…"
                    triggerClassName="h-9 text-[12.5px]"
                  />
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-coffee"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Search services"
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      placeholder="Search service name…"
                      className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white pl-8 pr-3 text-[12.5px] text-[var(--color-obsidian-espresso)] placeholder:text-muted-coffee/70 focus:border-[var(--color-signal-terracotta)] focus:outline-none"
                    />
                  </div>
                </div>

                {groupedServices.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border px-4 py-4 text-center text-xs text-muted-coffee">
                    No services match this category or search.
                  </p>
                ) : (
                  <div className="max-h-56 space-y-3 overflow-y-auto rounded-xl border border-border bg-ivory/40 p-2.5">
                    {groupedServices.map((group) => (
                      <div key={group.category} className="space-y-1.5">
                        <p className="px-1 text-[11px] font-semibold text-muted-coffee">
                          {group.category} ({group.services.length})
                        </p>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {group.services.map((svc) => {
                            const checked = selectedServiceIds.includes(svc.id);
                            return (
                              <label
                                key={svc.id}
                                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? "border-[var(--color-signal-terracotta)] bg-warm-white"
                                    : "border-transparent bg-warm-white/70 hover:border-border"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleService(svc.id)}
                                  className="mt-0.5 h-3.5 w-3.5 accent-caramel"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block font-medium text-deep-espresso truncate">
                                    {svc.name}
                                  </span>
                                  <span className="text-[11px] text-muted-coffee tabular-nums">
                                    {formatDuration(svc.duration_minutes)} ·{" "}
                                    {formatCurrency(svc.price, currencyCode)}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="bk-employee">Stylist</Label>
              <UiSelect
                id="bk-employee"
                name="employee_id"
                value={employeeId}
                onValueChange={setEmployeeId}
                options={employeeOptions}
                searchable={employees.length > 6}
                searchPlaceholder="Search stylist…"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <Label htmlFor="bk-date" className="mb-0">
                  Date *
                </Label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDate(todayStr)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      date === todayStr
                        ? "bg-[var(--color-obsidian-espresso)] text-warm-white"
                        : "bg-[var(--color-alabaster)] text-muted-coffee hover:text-[var(--color-obsidian-espresso)]"
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setDate(tomorrowStr)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      date === tomorrowStr
                        ? "bg-[var(--color-obsidian-espresso)] text-warm-white"
                        : "bg-[var(--color-alabaster)] text-muted-coffee hover:text-[var(--color-obsidian-espresso)]"
                    }`}
                  >
                    Tomorrow
                  </button>
                </div>
              </div>
              <Input
                id="bk-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Slot Picker */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label className="mb-0">Available time slots *</Label>
              {slotSummary.duration > 0 ? (
                <span className="text-[11px] text-muted-coffee tabular-nums">
                  {formatDuration(slotSummary.duration)}
                  {slotSummary.buffer > 0 ? ` + ${slotSummary.buffer}m buffer` : ""} ·{" "}
                  <strong className="text-deep-espresso">
                    {formatCurrency(slotSummary.total, currencyCode)}
                  </strong>
                </span>
              ) : null}
            </div>

            {loadingSlots ? (
              <div className="flex items-center gap-2 rounded-xl border border-border bg-ivory/40 px-4 py-5 text-xs text-muted-coffee">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Checking staff availability…
              </div>
            ) : selectedServiceIds.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-4 text-xs text-muted-coffee">
                Select at least one service to see available slots.
              </p>
            ) : slots.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-border-strong bg-soft-oat/40 px-4 py-4 text-xs text-muted-coffee">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                No open slots on this date for the selected stylist and services.
              </div>
            ) : (
              <div className="grid max-h-40 grid-cols-3 gap-1.5 overflow-y-auto rounded-xl border border-border bg-ivory/35 p-2 sm:grid-cols-4">
                {slots.map((slot) => {
                  const selected = selectedSlotIso === slot.startsAtIso;
                  return (
                    <button
                      key={slot.startsAtIso}
                      type="button"
                      onClick={() => setSelectedSlotIso(slot.startsAtIso)}
                      className={`rounded-lg border px-2 py-2 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                        selected
                          ? "border-caramel bg-caramel text-warm-white"
                          : "border-border bg-warm-white text-deep-espresso hover:border-caramel"
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="bk-notes">Notes</Label>
            <Textarea
              id="bk-notes"
              name="notes"
              rows={2}
              placeholder="Client preferences, hair length notes, or special requests."
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || !selectedSlotIso || !customerId}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Booking…
                </>
              ) : (
                "Confirm Appointment"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
