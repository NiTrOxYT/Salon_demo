import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { listBookableEmployees } from "@/features/appointments";
import { CustomersClient, listCustomers } from "@/features/customers";

export const metadata: Metadata = {
  title: "Customers",
};

export default async function CustomersPage() {
  const session = await requireSession();
  const canManage = hasPermission(session.role, "customers:manage");

  const [customers, employees] = await Promise.all([
    listCustomers(session.salonId),
    listBookableEmployees(session.salonId),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
          Client Relationship Management
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
          Customers
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Search, segment, and manage guest profiles, visit history,
          preferences, and consultation notes.
        </p>
      </div>

      <CustomersClient
        customers={customers}
        employees={employees}
        currencyCode={session.currencyCode}
        canManage={canManage}
      />
    </div>
  );
}
