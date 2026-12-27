import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { listMembershipsSnapshot, MembershipsClient } from "@/features/memberships";

export const metadata: Metadata = {
  title: "Memberships & Loyalty",
};

export default async function MembershipsPage() {
  const session = await requireSession();
  const data = await listMembershipsSnapshot(session.salonId);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
          Retention &amp; Prepaid
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
          Memberships &amp; Loyalty
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Manage membership plans, customer enrollments, prepaid wallets, and
          loyalty balances with full transaction history.
        </p>
      </div>

      <MembershipsClient
        {...data}
        currencyCode={session.currencyCode}
        canManage={hasPermission(session.role, "memberships:manage")}
      />
    </div>
  );
}
