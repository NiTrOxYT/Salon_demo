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
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
          Point of Sale &amp; Payments
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
          POS &amp; Billing
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Generate GST-ready invoices from appointments or walk-ins, accept
          split/partial payments, record refunds, and print A4 or 80mm thermal
          receipts.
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
        canManage={canManage}
      />
    </div>
  );
}
