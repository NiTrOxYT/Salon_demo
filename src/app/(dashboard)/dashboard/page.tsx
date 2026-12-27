import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  Clock,
  CreditCard,
  IndianRupee,
  PackageX,
  Receipt,
  RotateCcw,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortTime, resolveDateRange } from "@/lib/formatting/dates";
import {
  DashboardCharts,
  DateRangeFilter,
  getDashboardData,
  MetricCard,
} from "@/features/dashboard";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
            {session.salonName}
            {session.branchName ? ` · ${session.branchName}` : ""}
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
            Owner Overview
          </h1>
          <p className="mt-1 text-xs text-muted-coffee">
            Live database figures for <strong className="text-deep-espresso">{range.label}</strong>.
            Booked, invoiced, collected, refunds, and balances are tracked separately.
          </p>
        </div>

        <DateRangeFilter
          currentPreset={range.preset}
          fromValue={range.startDateParam}
          toValue={range.endDateParam}
        />
      </div>

      {/* Primary KPI Grid */}
      {canViewFinancials ? (
        <section aria-label="Financial summary" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Today's Revenue"
              value={money(metrics.todayRevenue)}
              hint="Collected payments today"
              icon={IndianRupee}
              tone="caramel"
            />
            <MetricCard
              label="Monthly Revenue"
              value={money(metrics.monthlyRevenue)}
              hint="Collected this calendar month"
              icon={TrendingUp}
              tone="sage"
            />
            <MetricCard
              label="Operating Profit"
              value={money(metrics.operatingProfit)}
              hint="Collected − refunds − expenses"
              icon={Wallet}
              tone={metrics.operatingProfit >= 0 ? "sage" : "danger"}
            />
            <MetricCard
              label="Outstanding Balances"
              value={money(metrics.outstandingBalances)}
              hint="Unpaid balance on issued invoices"
              icon={Clock}
              tone={metrics.outstandingBalances > 0 ? "warning" : "default"}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Booked Revenue"
              value={money(metrics.bookedRevenue)}
              hint="Active appointments (excl. cancelled)"
              icon={CalendarClock}
            />
            <MetricCard
              label="Invoiced Revenue"
              value={money(metrics.invoicedRevenue)}
              hint="Issued & paid invoices in range"
              icon={Receipt}
            />
            <MetricCard
              label="Refunds"
              value={money(metrics.refundsTotal)}
              hint="Recorded refund transactions"
              icon={RotateCcw}
              tone={metrics.refundsTotal > 0 ? "danger" : "default"}
            />
            <MetricCard
              label="Expenses"
              value={money(metrics.expensesTotal)}
              hint="Operating expenses in selected range"
              icon={CreditCard}
            />
          </div>
        </section>
      ) : null}

      {/* Appointment & Customer KPI Row */}
      <section
        aria-label="Operations and customers"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <MetricCard
          label="Today's Appointments"
          value={String(metrics.todayAppointments)}
          hint={`${metrics.upcomingAppointments} upcoming in range`}
          icon={CalendarClock}
          tone="caramel"
        />
        <MetricCard
          label="Completed"
          value={String(metrics.completedAppointments)}
          hint="Finished visits in range"
          icon={CalendarCheck2}
          tone="sage"
        />
        <MetricCard
          label="Cancelled / No-Show"
          value={`${metrics.cancelledAppointments} / ${metrics.noShowAppointments}`}
          hint="Cancelled vs no-show count"
          icon={CalendarX2}
        />
        <MetricCard
          label="New / Returning Guests"
          value={`${metrics.newCustomers} / ${metrics.returningCustomers}`}
          hint="Customer acquisition vs repeat"
          icon={metrics.newCustomers > 0 ? UserPlus : Users}
        />
      </section>

      {/* Charts */}
      <DashboardCharts
        revenueSeries={data.revenueSeries}
        appointmentBreakdown={data.appointmentBreakdown}
        currencyCode={session.currencyCode}
      />

      {/* Operational Panels */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today's Schedule */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Today&apos;s Schedule</CardTitle>
              <CardDescription>Live appointments for today</CardDescription>
            </div>
            <Badge variant="neutral">Phase 2 Booking</Badge>
          </CardHeader>
          <CardContent>
            {data.todaySchedule.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No appointments scheduled today"
                description="Once appointment booking is enabled in Phase 2, today's live chair schedule will appear here."
              />
            ) : (
              <ul className="divide-y divide-border/70">
                {data.todaySchedule.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-deep-espresso truncate">
                        {item.customerName}
                      </p>
                      <p className="text-xs text-muted-coffee truncate">
                        {formatShortTime(item.startsAt)} · {item.employeeName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="caramel">{item.status}</Badge>
                      <span className="font-semibold text-xs tabular-nums text-deep-espresso">
                        {money(item.bookedTotal)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Transactions</CardTitle>
              <CardDescription>Verified payments in selected range</CardDescription>
            </div>
            <Badge variant="neutral">Phase 3 POS</Badge>
          </CardHeader>
          <CardContent>
            {data.recentTransactions.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="No payment transactions yet"
                description="Payments recorded via POS & Billing will appear here in real time."
              />
            ) : (
              <ul className="divide-y divide-border/70">
                {data.recentTransactions.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-deep-espresso truncate">
                        {tx.customerName}
                      </p>
                      <p className="text-xs text-muted-coffee truncate">
                        {tx.invoiceNumber} · {tx.method.toUpperCase()}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums text-deep-espresso">
                      {money(tx.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Top Services, Employee Performance, Low Stock */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Top Services</CardTitle>
              <CardDescription>Highest demand in range</CardDescription>
            </div>
            <Link
              href="/services"
              className="inline-flex items-center gap-1 text-xs font-medium text-caramel hover:underline"
            >
              Manage
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.topServices.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="No service bookings yet"
                description="Configure your menu in Services to prepare for bookings."
                className="py-7"
              />
            ) : (
              <ul className="space-y-2.5">
                {data.topServices.map((svc) => (
                  <li
                    key={svc.serviceName}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="truncate font-medium text-deep-espresso">
                      {svc.serviceName}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-coffee">
                      {svc.bookingsCount}× · {money(svc.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Employee Performance</CardTitle>
            <CardDescription>Completed visits &amp; booked value</CardDescription>
          </CardHeader>
          <CardContent>
            {data.employeePerformance.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No completed visits yet"
                description="Stylist performance populates automatically as appointments are completed."
                className="py-7"
              />
            ) : (
              <ul className="space-y-2.5">
                {data.employeePerformance.map((emp) => (
                  <li
                    key={emp.employeeName}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="truncate font-medium text-deep-espresso">
                      {emp.employeeName}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-coffee">
                      {emp.completedCount} done · {money(emp.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Low-Stock Alerts</CardTitle>
            <CardDescription>Products at or below threshold</CardDescription>
          </CardHeader>
          <CardContent>
            {data.lowStockAlerts.length === 0 ? (
              <EmptyState
                icon={PackageX}
                title="No low-stock alerts"
                description="Inventory alerts activate automatically when stock drops below reorder levels (Phase 4)."
                className="py-7"
              />
            ) : (
              <ul className="space-y-2.5">
                {data.lowStockAlerts.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex items-center gap-1.5 truncate font-medium text-deep-espresso">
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
