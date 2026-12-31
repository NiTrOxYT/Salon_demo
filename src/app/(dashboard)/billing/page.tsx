import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import {
  listBookableEmployees,
  listSelectableCustomers,
  listSelectableServices,
} from "@/features/appointments";
import {
  BillingClient,
  getBillingDefaults,
  listBillableAppointments,
  listInvoices,
} from "@/features/billing";

export const metadata: Metadata = {
  title: "POS & Billing",
};

export default async function BillingPage() {
  const session = await requireSession();
  const canManage = hasPermission(session.role, "billing:manage");

  const [invoices, billableAppointments, customers, employees, services, defaults] =
    await Promise.all([
      listInvoices(session.salonId),
      listBillableAppointments(session.salonId),
      listSelectableCustomers(session.salonId),
      listBookableEmployees(session.salonId),
      listSelectableServices(session.salonId),
      getBillingDefaults(session.salonId),
    ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-[var(--color-obsidian-espresso)]">
          POS and billing
          <span className="text-[var(--color-signal-terracotta)]">.</span>
        </h1>
        <p className="text-[13.5px] text-muted-coffee">
          Track checked-in guests through checkout, collect split or partial
          payments, and browse billed invoices with sorting and filters.
        </p>
      </div>

      <BillingClient
        invoices={invoices}
        billableAppointments={billableAppointments}
        customers={customers}
        employees={employees}
        services={services}
        defaults={defaults}
        currencyCode={session.currencyCode}
        timezone={session.timezone}
        canManage={canManage}
      />
    </div>
  );
}
