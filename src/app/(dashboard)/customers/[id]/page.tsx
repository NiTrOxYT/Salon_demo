import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  IndianRupee,
  Receipt,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortDate, formatShortTime } from "@/lib/formatting/dates";
import { CustomerNoteForm, getCustomerProfile } from "@/features/customers";
import { AppointmentStatusBadge } from "@/features/appointments/components/AppointmentStatusBadge";
import { MetricCard } from "@/features/dashboard";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AppointmentStatus } from "@/types/database.types";

export const metadata: Metadata = {
  title: "Customer Profile",
};

interface CustomerProfilePageProps {
  params: Promise<{ id: string }>;
}

export default async function CustomerProfilePage({
  params,
}: CustomerProfilePageProps) {
  const session = await requireSession();
  const { id } = await params;

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  if (!isUuid) notFound();

  const data = await getCustomerProfile(session.salonId, id);
  if (!data) notFound();

  const { customer, averageSpend, appointments, invoices, previousServices, notes } =
    data;
  const money = (v: number) => formatCurrency(v, session.currencyCode);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-caramel hover:underline mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to customers
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso">
              {customer.full_name}
            </h1>
            <p className="mt-1 text-xs text-muted-coffee">
              {customer.phone}
              {customer.email ? ` · ${customer.email}` : ""}
              {customer.preferred_employee_name
                ? ` · Preferred stylist: ${customer.preferred_employee_name}`
                : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge variant="caramel">{customer.segment}</Badge>
              {customer.marketing_consent ? (
                <Badge variant="sage">Marketing consent</Badge>
              ) : null}
              {customer.photo_consent ? (
                <Badge variant="sage">Photo consent</Badge>
              ) : null}
              {customer.tags.map((tag) => (
                <Badge key={tag} variant="neutral">
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Completed Visits"
          value={String(customer.visit_count)}
          icon={CalendarClock}
          tone="caramel"
        />
        <MetricCard
          label="Total Spending"
          value={money(customer.total_spent)}
          icon={IndianRupee}
          tone="sage"
        />
        <MetricCard
          label="Average Spend"
          value={money(averageSpend)}
          icon={TrendingUp}
        />
        <MetricCard
          label="Last Visit"
          value={
            customer.last_visit_at
              ? formatShortDate(customer.last_visit_at)
              : "None yet"
          }
          icon={Sparkles}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Appointment History</CardTitle>
            <CardDescription>Recent bookings and completed visits</CardDescription>
          </CardHeader>
          <CardContent>
            {appointments.length === 0 ? (
              <p className="text-xs text-muted-coffee">No appointments recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {appointments.map((appt) => (
                  <li
                    key={appt.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-deep-espresso">
                        {formatShortDate(appt.starts_at)} · {formatShortTime(appt.starts_at)}
                      </p>
                      <p className="text-xs text-muted-coffee">
                        {appt.employee_name ?? "Unassigned"} ·{" "}
                        {appt.services.join(", ") || "No services listed"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <AppointmentStatusBadge
                        status={appt.status as AppointmentStatus}
                      />
                      <span className="font-semibold tabular-nums text-xs">
                        {money(appt.booked_total)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Consultation Notes</CardTitle>
            <CardDescription>Formulas, sensitivities, and consent logs</CardDescription>
          </CardHeader>
          <CardContent>
            <CustomerNoteForm customerId={customer.id} />
            {notes.length === 0 ? (
              <p className="text-xs text-muted-coffee">No notes added yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {notes.map((n) => (
                  <li
                    key={n.id}
                    className="rounded-lg border border-border bg-ivory/40 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral">{n.note_type.replace("_", " ")}</Badge>
                      <span className="text-[10px] text-muted-coffee">
                        {formatShortDate(n.created_at)}
                      </span>
                    </div>
                    <p className="text-deep-espresso leading-relaxed">{n.content}</p>
                    {n.author_name ? (
                      <p className="text-[10px] text-muted-coffee">By {n.author_name}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Previous Services</CardTitle>
            <CardDescription>Most booked treatments for this guest</CardDescription>
          </CardHeader>
          <CardContent>
            {previousServices.length === 0 ? (
              <p className="text-xs text-muted-coffee">No previous services yet.</p>
            ) : (
              <ul className="space-y-2">
                {previousServices.map((svc) => (
                  <li
                    key={svc.service_name}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-deep-espresso">
                      {svc.service_name}
                    </span>
                    <span className="text-muted-coffee tabular-nums">
                      {svc.count}× · last {formatShortDate(svc.last_used_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Previous Invoices</CardTitle>
              <CardDescription>Billing history (Phase 3 POS)</CardDescription>
            </div>
            <Receipt className="h-4 w-4 text-muted-coffee" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            {invoices.length === 0 ? (
              <p className="text-xs text-muted-coffee">No invoices generated yet.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {invoices.map((inv) => (
                  <li key={inv.id} className="flex items-center justify-between py-2 text-xs">
                    <div>
                      <p className="font-semibold text-deep-espresso">
                        {inv.invoice_number}
                      </p>
                      <p className="text-muted-coffee">
                        {formatShortDate(inv.created_at)} · {inv.status}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {money(inv.total_amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
