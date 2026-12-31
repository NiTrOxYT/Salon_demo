"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, format } from "date-fns";
import { CalendarClock, Clock, Loader2, X } from "lucide-react";
import {
  cancelRescheduleRequestAction,
  requestRescheduleAction,
} from "./reschedule.actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm-button";

interface SlotItem {
  startsAtIso: string;
  label: string;
}

interface CustomerRescheduleButtonProps {
  appointmentId: string;
  servicesSummary: string;
  timezone: string;
  pendingRequest?: {
    id: string;
    requestedStartsAt: string;
  } | null;
}

export function CustomerRescheduleButton({
  appointmentId,
  servicesSummary,
  timezone,
  pendingRequest,
}: CustomerRescheduleButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const tomorrowStr = format(addDays(new Date(), 1), "yyyy-MM-dd");

  const [date, setDate] = useState(todayStr);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !date) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/account/appointments/${appointmentId}/availability?date=${encodeURIComponent(date)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        if (res.ok) {
          const data = (await res.json()) as { slots: SlotItem[] };
          setSlots(data.slots ?? []);
          setSelectedSlot((curr) =>
            (data.slots ?? []).some((s) => s.startsAtIso === curr)
              ? curr
              : (data.slots?.[0]?.startsAtIso ?? ""),
          );
        } else {
          setSlots([]);
          setSelectedSlot("");
        }
      } catch {
        // Ignore abort
      } finally {
        setLoading(false);
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, appointmentId, date]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await requestRescheduleAction(appointmentId, selectedSlot, reason);
      if (!res.success) {
        setError(res.error ?? "Could not send reschedule request.");
        return;
      }
      setOpen(false);
      setReason("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelRequest() {
    if (!pendingRequest) return;
    setCancelling(true);
    try {
      await cancelRescheduleRequestAction(pendingRequest.id);
      router.refresh();
    } finally {
      setCancelling(false);
    }
  }

  if (pendingRequest) {
    const requestedLabel = new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(pendingRequest.requestedStartsAt));

    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-signal-terracotta)]/35 bg-[var(--color-signal-terracotta)]/10 px-2.5 py-0.5 font-medium text-[var(--color-signal-terracotta)] tabular-nums">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Reschedule pending: {requestedLabel}
        </span>
        <HoldToConfirmButton
          size="sm"
          variant="subtle"
          busy={cancelling}
          holdingLabel="Keep holding…"
          onConfirm={handleCancelRequest}
        >
          <X className="h-3 w-3" aria-hidden="true" />
          <span>{cancelling ? "Cancelling…" : "Hold to cancel"}</span>
        </HoldToConfirmButton>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-3 text-[12px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-signal-terracotta)] hover:text-[var(--color-signal-terracotta)] transition-colors cursor-pointer"
      >
        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Reschedule</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[min(94vw,30rem)]">
          <DialogHeader>
            <DialogTitle>Request reschedule</DialogTitle>
            <DialogDescription>
              Pick another open slot for <strong>{servicesSummary}</strong>. The
              salon or your stylist will confirm the change.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger"
              >
                {error}
              </p>
            ) : null}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`rs-date-${appointmentId}`} className="mb-0">
                  Choose a date
                </Label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDate(todayStr)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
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
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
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
                id={`rs-date-${appointmentId}`}
                type="date"
                min={todayStr}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="mb-0">Open time slots</Label>
              {loading ? (
                <p className="flex items-center gap-2 py-4 text-xs text-muted-coffee">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Checking open slots…
                </p>
              ) : slots.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-4 py-4 text-xs text-muted-coffee">
                  No open slots on this date. Try another day.
                </p>
              ) : (
                <div className="grid max-h-44 grid-cols-3 gap-1.5 overflow-y-auto rounded-xl border border-border bg-ivory/40 p-2">
                  {slots.map((slot) => {
                    const active = selectedSlot === slot.startsAtIso;
                    return (
                      <button
                        key={slot.startsAtIso}
                        type="button"
                        onClick={() => setSelectedSlot(slot.startsAtIso)}
                        className={`rounded-lg border px-2 py-2 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                          active
                            ? "border-[var(--color-signal-terracotta)] bg-[var(--color-signal-terracotta)] text-warm-white"
                            : "border-border bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-signal-terracotta)]"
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
              <Label htmlFor={`rs-reason-${appointmentId}`}>
                Note (optional)
              </Label>
              <Textarea
                id={`rs-reason-${appointmentId}`}
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Let the salon know why you'd like to move this slot."
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || !selectedSlot}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Sending…
                  </>
                ) : (
                  "Send request"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
