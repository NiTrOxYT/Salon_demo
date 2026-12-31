import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/session";
import { resolveDateRange } from "@/lib/formatting/dates";
import { getFinancialReport, ReportsClient } from "@/features/reports";

export const metadata: Metadata = {
  title: "Reports & Analytics",
};

interface ReportsPageProps {
  searchParams: Promise<{
    range?: string;
    from?: string;
    to?: string;
    employee?: string;
    category?: string;
    method?: string;
  }>;
}

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const session = await requirePermission("reports:view");
  const params = await searchParams;
  const range = resolveDateRange(params.range, params.from, params.to);
  const report = await getFinancialReport(
    session.salonId,
    range,
    {
      employeeId: params.employee,
      categoryId: params.category,
      paymentMethod: params.method,
    },
    session.timezone,
  );

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-[var(--color-obsidian-espresso)]">
          Reports and analytics
          <span className="text-[var(--color-signal-terracotta)]">.</span>
        </h1>
        <p className="text-[13.5px] text-muted-coffee">
          Full financial reconciliation, service demand, team output, and
          exportable CSV reports for {session.salonName}.
        </p>
      </div>

      <ReportsClient
        report={report}
        currentPreset={range.preset}
        fromValue={range.startDateParam}
        toValue={range.endDateParam}
        rangeLabel={range.label}
        employeeFilter={params.employee ?? ""}
        categoryFilter={params.category ?? ""}
        paymentMethodFilter={params.method ?? ""}
        currencyCode={session.currencyCode}
      />
    </div>
  );
}
