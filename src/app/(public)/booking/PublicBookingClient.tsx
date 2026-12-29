"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
} from "lucide-react";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ServicePicker } from "./ServicePicker";
import type { BookableService } from "./service-picker.utils";

interface LoggedInCustomerSummary {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  loyaltyPoints: number;
  preferredEmployeeId: string | null;
}

interface PublicBookingClientProps {
  salonSlug: string;
  salonName: string;
  cityLabel: string;
  currencyCode: string;
  todayDate: string;
  tomorrowDate: string;
  defaultDate: string;
  services: BookableService[];
  stylists: Array<{
    id: string;
    full_name: string;
    title: string | null;
    avatar_url: string | null;
  }>;
  loggedInCustomer: LoggedInCustomerSummary | null;
}

interface SlotItem {
  startsAtIso: string;
  label: string;
}

export function PublicBookingClient({
  salonSlug,
  salonName,
  cityLabel,
  currencyCode,
  todayDate,
  tomorrowDate,
  defaultDate,
  services,
  stylists,
  loggedInCustomer,
}: PublicBookingClientProps) {
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(
    services[0] ? [services[0].id] : [],
  );
  const [employeeId, setEmployeeId] = useState(
    loggedInCustomer?.preferredEmployeeId &&
      stylists.some((s) => s.id === loggedInCustomer.preferredEmployeeId)
      ? loggedInCustomer.preferredEmployeeId
      : "any",
  );
  const [date, setDate] = useState(defaultDate);
  const [showDatePicker, setShowDatePicker] = useState(
    defaultDate !== todayDate && defaultDate !== tomorrowDate,
  );
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotIso, setSelectedSlotIso] = useState("");
  const [name, setName] = useState(loggedInCustomer?.fullName ?? "");
  const [phone, setPhone] = useState(loggedInCustomer?.phone ?? "");
  const [email, setEmail] = useState(loggedInCustomer?.email ?? "");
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
          customer_name: loggedInCustomer?.fullName ?? name,
          customer_phone: loggedInCustomer?.phone ?? phone,
          customer_email: loggedInCustomer?.email ?? email,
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

  const chosenServices = services.filter((s) =>
    selectedServiceIds.includes(s.id),
  );
  const totalPrice = chosenServices.reduce((sum, s) => sum + s.price, 0);
  const totalMinutes = chosenServices.reduce(
    (sum, s) => sum + s.duration_minutes,
    0,
  );
  const activeStylist = stylists.find((s) => s.id === employeeId);
  const dateMode =
    date === todayDate
      ? "today"
      : date === tomorrowDate
        ? "tomorrow"
        : "custom";
  const dateDisplayLabel =
    dateMode === "today"
      ? "Today"
      : dateMode === "tomorrow"
        ? "Tomorrow"
        : date;
  const activeSlot = slots.find((s) => s.startsAtIso === selectedSlotIso);
  const displayCustomerName = loggedInCustomer?.fullName ?? name.trim();

  if (confirmation) {
    return (
      <div className="max-w-lg mx-auto rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] text-warm-white shadow-[var(--shadow-elevated)] overflow-hidden">
        <div className="p-8 space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-signal-terracotta)]/20 text-[var(--color-signal-terracotta)]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-warm-white">
              Chair confirmed.
            </h2>
            <p className="text-[14.5px] leading-[1.6] text-soft-oat/80">
              See you at <strong className="text-warm-white">{salonName}</strong>{" "}
              on <strong className="text-warm-white tabular-nums">{confirmation.date}</strong>{" "}
              at <strong className="text-warm-white tabular-nums">{confirmation.slotLabel}</strong>.
            </p>
          </div>
        </div>

        {/* Perforated tear-line */}
        <div className="relative flex items-center" aria-hidden="true">
          <span className="h-6 w-6 -ml-3 shrink-0 rounded-full bg-[var(--color-alabaster)]" />
          <span className="w-full border-t border-dashed border-warm-white/22" />
          <span className="h-6 w-6 -mr-3 shrink-0 rounded-full bg-[var(--color-alabaster)]" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 px-8 py-6">
          <div>
            <p className="text-[12px] text-soft-oat/65">Estimated total</p>
            <p className="font-display text-[28px] font-extrabold leading-none tracking-[-0.03em] text-warm-white tabular-nums">
              {money(confirmation.bookedTotal)}
            </p>
            <p className="text-[11.5px] text-soft-oat/60 mt-1">
              Payable at the studio
            </p>
          </div>
          <div className="flex items-center gap-3">
            {loggedInCustomer ? (
              <Link
                href="/account"
                className="inline-flex h-10 items-center rounded-[var(--radius-control)] border border-warm-white/25 px-4 text-[13px] font-semibold text-warm-white hover:border-warm-white transition-colors"
              >
                My visits
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="inline-flex h-10 items-center rounded-[var(--radius-control)] border border-warm-white/25 px-4 text-[13px] font-semibold text-warm-white hover:border-warm-white transition-colors cursor-pointer"
              >
                Book again
              </button>
            )}
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
            >
              <span>Home</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-10 lg:grid-cols-12 lg:gap-12 lg:items-start">
      {/* Left: Hairline-divided editorial booking steps */}
      <div className="lg:col-span-7 space-y-10 min-w-0">
        {error ? (
          <p
            role="alert"
            className="rounded-[var(--radius-inner)] border border-[#E7C0B8] bg-danger-soft px-4 py-3 text-[13px] text-danger"
          >
            {error}
          </p>
        ) : null}

        {/* Your details — shown only when not signed in */}
        {!loggedInCustomer ? (
          <section className="space-y-5 border-t border-[var(--color-obsidian-espresso)]/15 pt-7">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-display text-[clamp(1.5rem,2.4vw,1.9rem)] font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)]">
                Your details
              </h2>
              <p className="text-[13.5px] text-muted-coffee">
                Regular customer?{" "}
                <Link
                  href="/account/login?next=/booking"
                  className="font-semibold text-[var(--color-signal-terracotta)] underline underline-offset-4 hover:text-[var(--color-obsidian-espresso)] transition-colors"
                >
                  Login
                </Link>
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pb-name">Full name *</Label>
                <Input
                  id="pb-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  autoComplete="name"
                  required
                />
              </div>
              <div>
                <Label htmlFor="pb-phone">Phone number *</Label>
                <Input
                  id="pb-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98000 00000"
                  autoComplete="tel"
                  required
                />
              </div>
            </div>
            <div>
              <Label htmlFor="pb-email">Email (optional)</Label>
              <Input
                id="pb-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <div>
              <Label htmlFor="pb-notes">Special requests (optional)</Label>
              <Textarea
                id="pb-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hair texture, styling preference, or timing notes"
              />
            </div>
          </section>
        ) : null}

        {/* Choose services — categorized dropdown + search + single-open accordion */}
        <ServicePicker
          services={services}
          selectedServiceIds={selectedServiceIds}
          onToggleService={toggleService}
          onClearAll={() => setSelectedServiceIds([])}
          formatMoney={money}
        />

        {/* Stylist, Date & Time */}
        <section className="space-y-6 border-t border-[var(--color-obsidian-espresso)]/15 pt-7">
          <h2 className="font-display text-[clamp(1.5rem,2.4vw,1.9rem)] font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)]">
            Stylist and time
          </h2>

          {/* Stylist pill switcher with real photos */}
          <div className="space-y-2.5">
            <p className="text-[13px] font-medium text-muted-coffee">
              Preferred stylist
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={employeeId === "any"}
                onClick={() => setEmployeeId("any")}
                className={`rounded-full border px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                  employeeId === "any"
                    ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white"
                    : "border-[var(--color-obsidian-espresso)]/16 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)]/45"
                }`}
              >
                Any available
              </button>
              {stylists.map((s) => {
                const active = employeeId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEmployeeId(s.id)}
                    className={`inline-flex items-center gap-2 rounded-full border py-1.5 pr-4 text-[13px] font-medium transition-colors cursor-pointer ${
                      s.avatar_url ? "pl-1.5" : "pl-4"
                    } ${
                      active
                        ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white"
                        : "border-[var(--color-obsidian-espresso)]/16 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)]/45"
                    }`}
                  >
                    {s.avatar_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={s.avatar_url}
                        alt=""
                        width={24}
                        height={24}
                        className="h-6 w-6 rounded-full object-cover object-top"
                      />
                    ) : null}
                    <span>{s.full_name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-[13px] font-medium text-muted-coffee">Date</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={dateMode === "today" && !showDatePicker}
                onClick={() => {
                  setDate(todayDate);
                  setShowDatePicker(false);
                }}
                className={`rounded-full border px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                  dateMode === "today" && !showDatePicker
                    ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white"
                    : "border-[var(--color-obsidian-espresso)]/16 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)]/45"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                aria-pressed={dateMode === "tomorrow" && !showDatePicker}
                onClick={() => {
                  setDate(tomorrowDate);
                  setShowDatePicker(false);
                }}
                className={`rounded-full border px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                  dateMode === "tomorrow" && !showDatePicker
                    ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white"
                    : "border-[var(--color-obsidian-espresso)]/16 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)]/45"
                }`}
              >
                Tomorrow
              </button>
              <button
                type="button"
                aria-pressed={showDatePicker || dateMode === "custom"}
                onClick={() => setShowDatePicker(true)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                  showDatePicker || dateMode === "custom"
                    ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white"
                    : "border-[var(--color-obsidian-espresso)]/16 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)]/45"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dateMode === "custom" ? date : "Pick a date"}</span>
              </button>
            </div>
            {showDatePicker || dateMode === "custom" ? (
              <div className="max-w-xs pt-1">
                <Label htmlFor="pb-date" className="sr-only">
                  Choose a specific date
                </Label>
                <Input
                  id="pb-date"
                  type="date"
                  min={todayDate}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            ) : null}
          </div>

          <div className="space-y-2.5">
            <p className="text-[13px] font-medium text-muted-coffee">
              Open time slots
            </p>
            {loadingSlots ? (
              <p className="flex items-center gap-2 text-[13px] text-muted-coffee py-3">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Checking available times…
              </p>
            ) : slots.length === 0 ? (
              <p className="flex items-center gap-2 rounded-[var(--radius-inner)] border border-dashed border-[var(--color-obsidian-espresso)]/25 p-4 text-[13px] text-muted-coffee">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                No open slots on this date. Please choose another day.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {slots.map((slot) => {
                  const active = selectedSlotIso === slot.startsAtIso;
                  return (
                    <button
                      key={slot.startsAtIso}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedSlotIso(slot.startsAtIso)}
                      className={`rounded-[var(--radius-control)] border px-2 py-2.5 text-[12.5px] font-semibold tabular-nums transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--color-signal-terracotta)] bg-[var(--color-signal-terracotta)] text-warm-white"
                          : "border-[var(--color-obsidian-espresso)]/14 bg-warm-white text-[var(--color-obsidian-espresso)] hover:border-[var(--color-signal-terracotta)]"
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Right: Sticky Obsidian Reservation Pass (matches homepage Express chair pass) */}
      <aside className="lg:col-span-5 lg:sticky lg:top-24 min-w-0">
        <div className="w-full max-w-[440px] lg:ml-auto rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] text-warm-white shadow-[var(--shadow-elevated)] overflow-hidden">
          <div className="p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-warm-white/12 pb-5">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/salon-mark-light.webp"
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 object-contain"
                />
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold leading-tight text-warm-white truncate">
                    {salonName}
                  </p>
                  <p className="text-[12px] text-soft-oat/65 truncate">
                    {displayCustomerName || "Reservation summary"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-warm-white/18 px-3 py-1 text-[11.5px] font-medium text-soft-oat/85">
                {cityLabel}
              </span>
            </div>

            {chosenServices.length > 0 ? (
              <ul className="divide-y divide-warm-white/10">
                {chosenServices.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-baseline justify-between gap-4 py-2.5 text-[13.5px]"
                  >
                    <span className="min-w-0 truncate text-warm-white font-medium">
                      {s.name}
                    </span>
                    <span className="shrink-0 tabular-nums text-soft-oat/80">
                      {money(s.price)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-soft-oat/60 py-2">
                Select at least one service to continue.
              </p>
            )}

            <dl className="grid grid-cols-2 gap-4 border-t border-warm-white/12 pt-4 text-[12.5px]">
              <div className="space-y-0.5">
                <dt className="text-soft-oat/60">Stylist</dt>
                <dd className="font-semibold text-warm-white truncate">
                  {activeStylist ? activeStylist.full_name : "Any available"}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-soft-oat/60">When</dt>
                <dd className="font-semibold text-warm-white tabular-nums truncate">
                  {activeSlot
                    ? `${dateDisplayLabel}, ${activeSlot.label}`
                    : dateDisplayLabel}
                </dd>
              </div>
            </dl>
          </div>

          {/* Perforated tear-line matching homepage pass */}
          <div className="relative flex items-center" aria-hidden="true">
            <span className="h-6 w-6 -ml-3 shrink-0 rounded-full bg-[var(--color-alabaster)]" />
            <span className="w-full border-t border-dashed border-warm-white/22" />
            <span className="h-6 w-6 -mr-3 shrink-0 rounded-full bg-[var(--color-alabaster)]" />
          </div>

          <div className="p-6 sm:px-7 sm:py-6 space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[12px] text-soft-oat/65">Estimated total</p>
                <p className="font-display text-[32px] font-extrabold leading-none tracking-[-0.03em] text-warm-white tabular-nums">
                  {money(totalPrice)}
                </p>
              </div>
              <span className="text-[12.5px] text-soft-oat/70 tabular-nums">
                {totalMinutes > 0 ? formatDuration(totalMinutes) : "—"}
              </span>
            </div>

            <button
              type="submit"
              disabled={
                submitting ||
                !selectedSlotIso ||
                selectedServiceIds.length === 0
              }
              className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-6 text-[14px] font-bold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Confirm appointment</span>
              {!submitting ? (
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              ) : null}
            </button>
            <p className="text-center text-[11.5px] text-soft-oat/55">
              Payable at the studio after your visit
            </p>
          </div>
        </div>
      </aside>
    </form>
  );
}
