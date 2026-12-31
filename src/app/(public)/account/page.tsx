import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, LogOut } from "lucide-react";
import { query } from "@/lib/db/pool";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { customerSignOutAction } from "@/lib/auth/customer-auth.actions";
import { formatCurrency } from "@/lib/formatting/currency";
import { CustomerNotificationPrompt } from "./CustomerNotificationPrompt";
import { CustomerRescheduleButton } from "./CustomerRescheduleButton";

export const metadata: Metadata = {
  title: "My Account",
};

interface AppointmentRow {
  id: string;
  starts_at: string;
  status: string;
  booked_total: string;
  stylist_name: string | null;
  services_summary: string | null;
  is_upcoming: boolean;
  pending_reschedule_id: string | null;
  pending_reschedule_starts_at: Date | string | null;
}

const STATUS_LABELS: Record<string, string> = {
  booked: "Booked",
  confirmed: "Confirmed",
  checked_in: "Checked in",
  in_service: "In service",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No show",
};

export default async function CustomerAccountPage() {
  const customer = await getCustomerSession();
  if (!customer) {
    redirect("/account/login?next=/account");
  }

  const { rows: appointments } = await query<AppointmentRow>(
    `SELECT
       a.id,
       a.starts_at,
       a.status::text AS status,
       a.booked_total,
       e.full_name AS stylist_name,
       string_agg(aps.service_name_snapshot, ', ' ORDER BY aps.created_at) AS services_summary,
       (a.starts_at >= now() AND a.status NOT IN ('cancelled', 'no_show')) AS is_upcoming,
       rr.id AS pending_reschedule_id,
       rr.requested_starts_at AS pending_reschedule_starts_at
     FROM public.appointments a
     LEFT JOIN public.employees e ON e.id = a.employee_id
     LEFT JOIN public.appointment_services aps ON aps.appointment_id = a.id
     LEFT JOIN public.appointment_reschedule_requests rr
       ON rr.appointment_id = a.id AND rr.status = 'pending'
     WHERE a.salon_id = $1 AND a.customer_id = $2
     GROUP BY a.id, e.full_name, rr.id, rr.requested_starts_at
     ORDER BY a.starts_at DESC
     LIMIT 20`,
    [customer.salonId, customer.id],
  );

  const money = (v: number) => formatCurrency(v, customer.currencyCode);
  const upcoming = appointments.filter((a) => a.is_upcoming);
  const past = appointments.filter((a) => !a.is_upcoming);

  const formatSlot = (iso: string) =>
    new Intl.DateTimeFormat("en-IN", {
      timeZone: customer.timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));

  return (
    <div className="space-y-12">
      <CustomerNotificationPrompt />
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--color-obsidian-espresso)]/15 pb-8">
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.4rem,5vw,3.9rem)] font-semibold leading-[0.98] tracking-[-0.04em] text-[var(--color-obsidian-espresso)]">
            Hello,{" "}
            <span className="text-[var(--color-signal-terracotta)]">
              {customer.fullName.trim().split(/\s+/)[0] || customer.fullName}.
            </span>
          </h1>
          <p className="text-[14.5px] text-muted-coffee tabular-nums">
            {customer.phone}
            {customer.email ? `, ${customer.email}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/booking"
            className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-5 text-[13.5px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
          >
            <span>Book a chair</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <form action={customerSignOutAction}>
            <input type="hidden" name="next" value="/booking" />
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/20 bg-warm-white px-4 text-[13.5px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)] transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </div>

      {/* Rewards summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] p-6 text-warm-white">
          <p className="text-[12.5px] text-soft-oat/65">Loyalty points</p>
          <p className="mt-2 font-display text-4xl font-extrabold tracking-[-0.03em] tabular-nums">
            {customer.loyaltyPoints}
          </p>
        </div>
        <div className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/12 bg-warm-white p-6">
          <p className="text-[12.5px] text-muted-coffee">Upcoming visits</p>
          <p className="mt-2 font-display text-4xl font-extrabold tracking-[-0.03em] text-[var(--color-obsidian-espresso)] tabular-nums">
            {upcoming.length}
          </p>
        </div>
      </div>

      {/* Appointments */}
      <section className="space-y-5">
        <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)]">
          Upcoming appointments
        </h2>
        {upcoming.length === 0 ? (
          <div className="rounded-[var(--radius-outer)] border border-dashed border-[var(--color-obsidian-espresso)]/22 p-8 text-center space-y-3">
            <p className="text-[14.5px] text-muted-coffee">
              No upcoming visits booked yet.
            </p>
            <Link
              href="/booking"
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--color-obsidian-espresso)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta)] transition-colors"
            >
              <span>Reserve a slot</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--color-obsidian-espresso)]/12 border-t border-b border-[var(--color-obsidian-espresso)]/12">
            {upcoming.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-4 py-5"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-[15.5px] font-semibold text-[var(--color-obsidian-espresso)]">
                    {a.services_summary || "Salon appointment"}
                  </p>
                  <p className="text-[13px] text-muted-coffee tabular-nums">
                    {formatSlot(a.starts_at)}
                    {a.stylist_name ? `, with ${a.stylist_name}` : ""}
                  </p>
                  {(a.status === "booked" || a.status === "confirmed") &&
                  a.pending_reschedule_id &&
                  a.pending_reschedule_starts_at ? (
                    <CustomerRescheduleButton
                      appointmentId={a.id}
                      servicesSummary={a.services_summary || "Salon appointment"}
                      timezone={customer.timezone}
                      pendingRequest={{
                        id: a.pending_reschedule_id,
                        requestedStartsAt: new Date(
                          a.pending_reschedule_starts_at,
                        ).toISOString(),
                      }}
                    />
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-[var(--color-signal-terracotta)]/12 px-3 py-1 text-[12px] font-semibold text-[var(--color-signal-terracotta)]">
                    {STATUS_LABELS[a.status] ?? a.status}
                  </span>
                  <span className="text-[15px] font-bold text-[var(--color-obsidian-espresso)] tabular-nums">
                    {money(Number(a.booked_total))}
                  </span>
                  {(a.status === "booked" || a.status === "confirmed") &&
                  !a.pending_reschedule_id ? (
                    <CustomerRescheduleButton
                      appointmentId={a.id}
                      servicesSummary={a.services_summary || "Salon appointment"}
                      timezone={customer.timezone}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 ? (
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)]">
            Past visits
          </h2>
          <ul className="divide-y divide-[var(--color-obsidian-espresso)]/10 border-t border-b border-[var(--color-obsidian-espresso)]/10">
            {past.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 text-[14px]"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-medium text-[var(--color-obsidian-espresso)]">
                    {a.services_summary || "Salon appointment"}
                  </p>
                  <p className="text-[12.5px] text-muted-coffee tabular-nums">
                    {formatSlot(a.starts_at)}
                    {a.stylist_name ? `, with ${a.stylist_name}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[12.5px] text-muted-coffee">
                    {STATUS_LABELS[a.status] ?? a.status}
                  </span>
                  <span className="font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
                    {money(Number(a.booked_total))}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
