import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { InventoryClient, listInventorySnapshot } from "@/features/inventory";

export const metadata: Metadata = {
  title: "Inventory",
};

export default async function InventoryPage() {
  const session = await requireSession();
  const snapshot = await listInventorySnapshot(session.salonId);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
          Stock &amp; Suppliers
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
          Inventory
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Track retail items, consumables, suppliers, expiry dates, and stock
          valuation with an immutable stock movement ledger.
        </p>
      </div>

      <InventoryClient
        {...snapshot}
        currencyCode={session.currencyCode}
        canManage={hasPermission(session.role, "inventory:manage")}
      />
    </div>
  );
}
