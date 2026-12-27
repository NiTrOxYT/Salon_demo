"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";

interface PublicBookingClientProps {
  salonSlug: string;
  salonName: string;
  currencyCode: string;
  defaultDate: string;
  services: Array<{
    id: string;
    name: string;
    price: number;
    duration_minutes: number;
    category_name: string | null;
  }>;
  stylists: Array<{ id: string; full_name: string; title: string | null }>;
}

interface SlotItem {
  startsAtIso: string;
  label: string;
}

export function PublicBookingClient({
  salonSlug,
  salonName,
  currencyCode,
  defaultDate,
  services,
  stylists,
}: PublicBookingClientProps) {
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(
    services[0] ? [services[0].id] : [],
  );
  const [employeeId, setEmployeeId] = useState("any");
  const [date, setDate] = useState(defaultDate);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotIso, setSelectedSlotIso] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    date: string;
    slotLabel: string;
    bookedTotal: number;
  } | null>(null);

  const money = (v: number) => formatCurrency(v, currencyCode);

  useEffect(() => {
    if (selectedServiceIds.length === 0 || !date) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSlots(true);
      try {
        const params = new URLSearchParams({
          salon: salonSlug,
          date,
          serviceIds: selectedServiceIds.join(","),
          employeeId,
        });
        const res = await fetch(`/api/bookings/availability?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { slots: SlotItem[] };
          setSlots(data.slots);
          setSelectedSlotIso((curr) =>
            data.slots.some((s) => s.startsAtIso === curr)
              ? curr
              : (data.slots[0]?.startsAtIso ?? ""),
          );
        }
      } catch {
        // Ignore abort
      } finally {
        setLoadingSlots(false);
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [salonSlug, date, employeeId, selectedServiceIds]);

  function toggleService(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salon_slug: salonSlug,
          service_ids: selectedServiceIds,
          employee_id: employeeId,
          starts_at: selectedSlotIso,
          customer_name: name,
          customer_phone: phone,
          customer_email: email,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not confirm booking.");
        return;
      }
      setConfirmation({
        date: data.date,
        slotLabel: data.slotLabel,
        bookedTotal: data.bookedTotal,
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <Card className="p-8 text-center space-y-4 max-w-lg mx-auto">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-[#536044]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-serif text-3xl font-semibold text-deep-espresso">
          Booking confirmed
        </h2>
        <p className="text-sm text-muted-coffee">
          We look forward to welcoming you to <strong>{salonName}</strong> on{" "}
          <strong>{confirmation.date}</strong> at{" "}
          <strong>{confirmation.slotLabel}</strong>.
        </p>
        <p className="text-xs text-muted-coffee">
          Estimated total: <strong className="text-deep-espresso">{money(confirmation.bookedTotal)}</strong>{" "}
          (payable at the studio).
        </p>
        <Button type="button" variant="outline" onClick={() => setConfirmation(null)}>
          Book Another Visit
        </Button>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <p role="alert" className="rounded-xl border border-[#E7C0B8] bg-danger-soft px-4 py-3 text-xs text-danger">
          {error}
        </p>
      ) : null}

      <Card className="p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-2xl font-semibold">1. Choose your services</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {services.map((svc) => {
            const active = selectedServiceIds.includes(svc.id);
            return (
              <label
                key={svc.id}
                className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                  active ? "border-caramel bg-[#FAF4EE]" : "border-border bg-warm-white hover:border-border-strong"
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleService(svc.id)}
                  className="mt-1 h-4 w-4 accent-caramel"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-deep-espresso">{svc.name}</span>
                  <span className="text-xs text-muted-coffee tabular-nums">
                    {formatDuration(svc.duration_minutes)} · {money(svc.price)}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </Card>

      <Card className="p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-2xl font-semibold">2. Stylist, date &amp; time</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="pb-stylist">Preferred stylist</Label>
            <Select id="pb-stylist" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="any">Any available stylist</option>
              {stylists.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}{s.title ? ` — ${s.title}` : ""}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="pb-date">Date</Label>
            <Input id="pb-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
        </div>

        {loadingSlots ? (
          <p className="flex items-center gap-2 text-xs text-muted-coffee py-3">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Checking available times…
          </p>
        ) : slots.length === 0 ? (
          <p className="flex items-center gap-2 rounded-xl border border-dashed border-border-strong p-4 text-xs text-muted-coffee">
            <Clock className="h-4 w-4" aria-hidden="true" />
            No open slots on this date. Please choose another day.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {slots.map((slot) => (
              <button
                key={slot.startsAtIso}
                type="button"
                onClick={() => setSelectedSlotIso(slot.startsAtIso)}
                className={`rounded-lg border px-2 py-2.5 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                  selectedSlotIso === slot.startsAtIso
                    ? "border-caramel bg-caramel text-warm-white"
                    : "border-border bg-warm-white text-deep-espresso hover:border-caramel"
                }`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-2xl font-semibold">3. Your details</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="pb-name">Full name *</Label>
            <Input id="pb-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="pb-phone">Phone number *</Label>
            <Input id="pb-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
        </div>
        <div>
          <Label htmlFor="pb-email">Email (optional)</Label>
          <Input id="pb-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="pb-notes">Special requests (optional)</Label>
          <Textarea id="pb-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={submitting || !selectedSlotIso || selectedServiceIds.length === 0}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Confirm Appointment
        </Button>
      </Card>
    </form>
  );
}
