"use client";

import { useActionState, useEffect, useState } from "react";
import { AlertCircle, Clock, Loader2 } from "lucide-react";
import { createAppointmentAction } from "../actions/appointment.actions";
import type {
  AvailabilitySlot,
  BookableEmployee,
  SelectableCustomer,
  SelectableService,
} from "../types/appointment.types";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult<{ id: string }> = { success: false };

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
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [employeeId, setEmployeeId] = useState<string>("any");
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(
    services[0] ? [services[0].id] : [],
  );
  const [date, setDate] = useState(defaultDate);
  const [source, setSource] = useState("staff");
  const [selectedSlotIso, setSelectedSlotIso] = useState("");
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotSummary, setSlotSummary] = useState({
    duration: 0,
    buffer: 0,
    total: 0,
  });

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(95vw,40rem)]">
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
              <Select
                id="bk-customer"
                name="customer_id"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                required
              >
                <option value="" disabled>
                  Select customer…
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.phone})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="bk-source">Booking source</Label>
              <Select
                id="bk-source"
                name="source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                <option value="staff">Front Desk / Staff</option>
                <option value="phone">Phone Call</option>
                <option value="walk_in">Walk-in</option>
                <option value="online">Online</option>
              </Select>
            </div>
          </div>

          <fieldset>
            <legend className="mb-1.5 block text-xs font-medium text-deep-espresso">
              Services *
            </legend>
            {services.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border-strong p-3 text-xs text-muted-coffee">
                No active services found. Add services under /services first.
              </p>
            ) : (
              <div className="grid max-h-40 gap-2 overflow-y-auto rounded-xl border border-border bg-ivory/40 p-2.5 sm:grid-cols-2">
                {services.map((svc) => {
                  const checked = selectedServiceIds.includes(svc.id);
                  return (
                    <label
                      key={svc.id}
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                        checked
                          ? "border-caramel bg-warm-white"
                          : "border-transparent bg-warm-white/60 hover:border-border"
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
            )}
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="bk-employee">Stylist</Label>
              <Select
                id="bk-employee"
                name="employee_id"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
              >
                <option value="any">Any available stylist</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name}
                    {e.title ? ` · ${e.title}` : ""}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="bk-date">Date *</Label>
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
