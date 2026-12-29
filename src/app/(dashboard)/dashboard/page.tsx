import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Plus } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortTime, resolveDateRange } from "@/lib/formatting/dates";
import {
  DashboardCharts,
  DateRangeFilter,
  getDashboardData,
} from "@/features/dashboard";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Dashboard",
};

interface DashboardPageProps {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const session = await requireSession();
  const params = await searchParams;
  const range = resolveDateRange(params.range, params.from, params.to);
  const canViewFinancials = hasPermission(session.role, "dashboard:financials");
  const data = await getDashboardData(session.salonId, range);
  const { metrics } = data;
  const money = (v: number) => formatCurrency(v, session.currencyCode);

  return (
    <div className="space-y-8">
      {/* Header + Quick Actions */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-[var(--color-obsidian-espresso)]">
            Owner overview
            <span className="text-[var(--color-signal-terracotta)]">.</span>
          </h1>
          <p className="text-[13.5px] text-muted-coffee">
            {session.salonName}
            {session.branchName ? `, ${session.branchName}` : ""} for{" "}
            <strong className="font-semibold text-[var(--color-obsidian-espresso)]">
              {range.label}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangeFilter
            currentPreset={range.preset}
            fromValue={range.startDateParam}
            toValue={range.endDateParam}
          />
          <Link
            href="/billing"
            className="inline-flex h-10 items-center rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-4 text-[13px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)] transition-colors"
          >
            Open POS
          </Link>
          <Link
            href="/appointments"
            className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New booking</span>
          </Link>
        </div>
      </div>

      {/* Hero Obsidian Command Band — replaces 12 identical KPI boxes */}
      <section
        aria-label="Key business metrics"
        className="rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] text-warm-white p-6 sm:p-8 shadow-[var(--shadow-elevated)]"
      >
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          {/* Primary focal figure */}
          <div className="lg:col-span-5 space-y-2">
            {canViewFinancials ? (
              <>
                <p className="text-[13px] font-medium text-soft-oat/65">
                  Monthly collected revenue
                </p>
                <p className="font-display text-[clamp(2.6rem,5vw,3.9rem)] font-bold leading-[0.95] tracking-[-0.04em] text-warm-white tabular-nums">
                  {money(metrics.monthlyRevenue)}
                </p>
                <p className="text-[13px] text-soft-oat/65 tabular-nums">
                  Today collected:{" "}
                  <strong className="font-semibold text-[var(--color-signal-terracotta)]">
                    {money(metrics.todayRevenue)}
                  </strong>
                </p>
              </>
            ) : (
              <>
                <p className="text-[13px] font-medium text-soft-oat/65">
                  Today&apos;s appointments
                </p>
                <p className="font-display text-[clamp(2.6rem,5vw,3.9rem)] font-bold leading-[0.95] tracking-[-0.04em] text-warm-white tabular-nums">
                  {metrics.todayAppointments}
                </p>
                <p className="text-[13px] text-soft-oat/65 tabular-nums">
                  {metrics.upcomingAppointments} upcoming in {range.label}
                </p>
              </>
            )}
          </div>

          {/* Right hairline mini-ledger */}
          <dl className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6 border-t border-warm-white/12 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            {canViewFinancials ? (
              <>
                <div className="space-y-1">
                  <dt className="text-[12px] text-soft-oat/60">
                    Operating profit
                  </dt>
                  <dd
                    className={`font-display text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${
                      metrics.operatingProfit < 0
                        ? "text-[#F5B4A8]"
                        : "text-warm-white"
                    }`}
                  >
                    {money(metrics.operatingProfit)}
                  </dd>
                  <dd className="text-[11.5px] text-soft-oat/50">
                    Collected less refunds and spend
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-[12px] text-soft-oat/60">Outstanding</dt>
                  <dd
                    className={`font-display text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${
                      metrics.outstandingBalances > 0
                        ? "text-[var(--color-signal-terracotta)]"
                        : "text-warm-white"
                    }`}
                  >
                    {money(metrics.outstandingBalances)}
                  </dd>
                  <dd className="text-[11.5px] text-soft-oat/50">
                    Unpaid issued invoices
                  </dd>
                </div>
                <div className="space-y-1 col-span-2 sm:col-span-1">
                  <dt className="text-[12px] text-soft-oat/60">
                    Today&apos;s chairs
                  </dt>
                  <dd className="font-display text-[26px] font-semibold leading-none tracking-[-0.03em] text-warm-white tabular-nums">
                    {metrics.todayAppointments}
                  </dd>
                  <dd className="text-[11.5px] text-soft-oat/50 tabular-nums">
                    {metrics.upcomingAppointments} upcoming in range
                  </dd>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <dt className="text-[12px] text-soft-oat/60">Completed</dt>
                  <dd className="font-display text-[26px] font-semibold leading-none tracking-[-0.03em] text-warm-white tabular-nums">
                    {metrics.completedAppointments}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-[12px] text-soft-oat/60">
                    Cancelled / No-show
                  </dt>
                  <dd className="font-display text-[26px] font-semibold leading-none tracking-[-0.03em] text-warm-white tabular-nums">
                    {metrics.cancelledAppointments} / {metrics.noShowAppointments}
                  </dd>
                </div>
                <div className="space-y-1 col-span-2 sm:col-span-1">
                  <dt className="text-[12px] text-soft-oat/60">
                    New / returning
                  </dt>
                  <dd className="font-display text-[26px] font-semibold leading-none tracking-[-0.03em] text-warm-white tabular-nums">
                    {metrics.newCustomers} / {metrics.returningCustomers}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>
      </section>

      {/* Secondary Hairline Ledger Strip (zero nested card soup) */}
      {canViewFinancials ? (
        <dl
          aria-label="Period breakdown"
          className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--color-obsidian-espresso)]/12 border-t border-b border-[var(--color-obsidian-espresso)]/12"
        >
          <div className="py-5 pr-4 lg:px-6 lg:first:pl-0 space-y-1">
            <dt className="text-[12px] font-medium text-muted-coffee">
              Booked value
            </dt>
            <dd className="font-display text-[24px] font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)] tabular-nums">
              {money(metrics.bookedRevenue)}
            </dd>
          </div>
          <div className="py-5 pl-4 lg:px-6 space-y-1 border-l border-[var(--color-obsidian-espresso)]/12 lg:border-l-0">
            <dt className="text-[12px] font-medium text-muted-coffee">
              Invoiced
            </dt>
            <dd className="font-display text-[24px] font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)] tabular-nums">
              {money(metrics.invoicedRevenue)}
            </dd>
          </div>
          <div className="py-5 pr-4 lg:px-6 space-y-1">
            <dt className="text-[12px] font-medium text-muted-coffee">
              Expenses
            </dt>
            <dd className="font-display text-[24px] font-semibold tracking-[-0.025em] text-[var(--color-obsidian-espresso)] tabular-nums">
              {money(metrics.expensesTotal)}
            </dd>
          </div>
          <div className="py-5 pl-4 lg:px-6 lg:last:pr-0 space-y-1 border-l border-[var(--color-obsidian-espresso)]/12 lg:border-l-0">
            <dt className="text-[12px] font-medium text-muted-coffee">
              Refunds
            </dt>
            <dd
              className={`font-display text-[24px] font-semibold tracking-[-0.025em] tabular-nums ${
                metrics.refundsTotal > 0
                  ? "text-danger"
                  : "text-[var(--color-obsidian-espresso)]"
              }`}
            >
              {money(metrics.refundsTotal)}
            </dd>
          </div>
        </dl>
      ) : null}

      {/* Compact Operations Row */}
      {canViewFinancials ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 -mt-3">
          <div>
            <p className="text-[12px] text-muted-coffee">Completed visits</p>
            <p className="mt-0.5 font-display text-[20px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
              {metrics.completedAppointments}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-muted-coffee">Cancelled</p>
            <p className="mt-0.5 font-display text-[20px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
              {metrics.cancelledAppointments}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-muted-coffee">No-show</p>
            <p className="mt-0.5 font-display text-[20px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
              {metrics.noShowAppointments}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-muted-coffee">New and returning</p>
            <p className="mt-0.5 font-display text-[20px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
              {metrics.newCustomers} new, {metrics.returningCustomers} return
            </p>
          </div>
        </div>
      ) : null}

      {/* Charts */}
      <DashboardCharts
        revenueSeries={data.revenueSeries}
        appointmentBreakdown={data.appointmentBreakdown}
        currencyCode={session.currencyCode}
      />

      {/* Operational Lists: Schedule & Transactions */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <div className="flex items-baseline justify-between gap-3 border-b border-[var(--color-obsidian-espresso)]/10 pb-4">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
              Today&apos;s schedule
            </h2>
            <Link
              href="/appointments"
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--color-signal-terracotta)] hover:underline"
            >
              <span>Calendar</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {data.todaySchedule.length === 0 ? (
            <p className="py-8 text-center text-[13.5px] text-muted-coffee">
              No appointments booked for today yet.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
              {data.todaySchedule.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-[13.5px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--color-obsidian-espresso)] truncate">
                      {item.customerName}
                    </p>
                    <p className="text-[12px] text-muted-coffee truncate tabular-nums">
                      {formatShortTime(item.startsAt)}, {item.employeeName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <Badge variant="caramel">{item.status}</Badge>
                    <span className="font-semibold tabular-nums text-[var(--color-obsidian-espresso)]">
                      {money(item.bookedTotal)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <div className="flex items-baseline justify-between gap-3 border-b border-[var(--color-obsidian-espresso)]/10 pb-4">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
              Recent transactions
            </h2>
            <Link
              href="/billing"
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--color-signal-terracotta)] hover:underline"
            >
              <span>Billing</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="py-8 text-center text-[13.5px] text-muted-coffee">
              Payments recorded in POS will appear here in real time.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8">
              {data.recentTransactions.map((tx) => (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3 text-[13.5px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--color-obsidian-espresso)] truncate">
                      {tx.customerName}
                    </p>
                    <p className="text-[12px] text-muted-coffee truncate">
                      {tx.invoiceNumber}, {tx.method.toUpperCase()}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-[var(--color-obsidian-espresso)]">
                    {money(tx.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom Row: Top Services, Stylists, Inventory */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <div className="flex items-baseline justify-between gap-3 border-b border-[var(--color-obsidian-espresso)]/10 pb-3.5">
            <h2 className="font-display text-[16px] font-semibold text-[var(--color-obsidian-espresso)]">
              Top services
            </h2>
            <Link
              href="/services"
              className="text-[12px] font-semibold text-[var(--color-signal-terracotta)] hover:underline"
            >
              Manage
            </Link>
          </div>
          {data.topServices.length === 0 ? (
            <p className="py-6 text-[13px] text-muted-coffee">
              No service bookings in this range yet.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8 pt-1">
              {data.topServices.map((svc) => (
                <li
                  key={svc.serviceName}
                  className="flex items-center justify-between gap-2 py-2.5 text-[13px]"
                >
                  <span className="truncate font-medium text-[var(--color-obsidian-espresso)]">
                    {svc.serviceName}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-coffee">
                    {svc.bookingsCount} booked, {money(svc.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <div className="flex items-baseline justify-between gap-3 border-b border-[var(--color-obsidian-espresso)]/10 pb-3.5">
            <h2 className="font-display text-[16px] font-semibold text-[var(--color-obsidian-espresso)]">
              Team performance
            </h2>
            <Link
              href="/employees"
              className="text-[12px] font-semibold text-[var(--color-signal-terracotta)] hover:underline"
            >
              Team
            </Link>
          </div>
          {data.employeePerformance.length === 0 ? (
            <p className="py-6 text-[13px] text-muted-coffee">
              Updates automatically as visits are completed.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8 pt-1">
              {data.employeePerformance.map((emp) => (
                <li
                  key={emp.employeeName}
                  className="flex items-center justify-between gap-2 py-2.5 text-[13px]"
                >
                  <span className="truncate font-medium text-[var(--color-obsidian-espresso)]">
                    {emp.employeeName}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-coffee">
                    {emp.completedCount} done, {money(emp.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <div className="flex items-baseline justify-between gap-3 border-b border-[var(--color-obsidian-espresso)]/10 pb-3.5">
            <h2 className="font-display text-[16px] font-semibold text-[var(--color-obsidian-espresso)]">
              Low-stock alerts
            </h2>
            <Link
              href="/inventory"
              className="text-[12px] font-semibold text-[var(--color-signal-terracotta)] hover:underline"
            >
              Inventory
            </Link>
          </div>
          {data.lowStockAlerts.length === 0 ? (
            <p className="py-6 text-[13px] text-muted-coffee">
              All tracked products are above reorder levels.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-obsidian-espresso)]/8 pt-1">
              {data.lowStockAlerts.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-[13px]"
                >
                  <span className="flex items-center gap-1.5 truncate font-medium text-[var(--color-obsidian-espresso)]">
                    <AlertTriangle
                      className="h-3.5 w-3.5 shrink-0 text-warning"
                      aria-hidden="true"
                    />
                    {item.name}
                  </span>
                  <Badge variant="warning">
                    {item.currentStock} {item.unit}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
