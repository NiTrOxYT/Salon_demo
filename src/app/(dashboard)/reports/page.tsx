import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { resolveDateRange } from "@/lib/formatting/dates";
import { getFinancialReport, ReportsClient } from "@/features/reports";

export const metadata: Metadata = {
  title: "Financial Reports",
};

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const session = await requireSession();
  const params = await searchParams;
  const range = resolveDateRange(params.range);
  const report = await getFinancialReport(session.salonId, range);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
          Finance &amp; Reconciliation
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
          Financial Reports
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Reconcile payment methods, operating expenses, outstanding balances,
          and daily operating profit with CSV export.
        </p>
      </div>

      <ReportsClient
        report={report}
        currentPreset={range.preset}
        rangeLabel={range.label}
        currencyCode={session.currencyCode}
      />
    </div>
  );
}
