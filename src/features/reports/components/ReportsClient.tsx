"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  Download,
  Printer,
  RotateCcw,
} from "lucide-react";
import {
  DATE_RANGE_PRESETS,
  type DateRangePreset,
} from "@/lib/formatting/dates";
import { formatCurrency } from "@/lib/formatting/currency";
import {
  PAYMENT_METHOD_OPTIONS,
  type FinancialReportData,
} from "../types/report.types";
import { serializeCsv, triggerCsvDownload } from "../utils/csv";
import { ReportsCharts } from "./ReportsCharts";

type ExportDataset =
  | "full"
  | "daily"
  | "services"
  | "team"
  | "payments"
  | "expenses";

type DetailTab = "daily" | "services" | "team" | "payments" | "expenses";

interface ReportsClientProps {
  report: FinancialReportData;
  currentPreset: DateRangePreset;
  fromValue: string;
  toValue: string;
  rangeLabel: string;
  employeeFilter: string;
  categoryFilter: string;
  paymentMethodFilter: string;
  currencyCode: string;
}

export function ReportsClient({
  report,
  currentPreset,
  fromValue,
  toValue,
  rangeLabel,
  employeeFilter,
  categoryFilter,
  paymentMethodFilter,
  currencyCode,
}: ReportsClientProps) {
  const router = useRouter();
  const [preset, setPreset] = useState<DateRangePreset>(currentPreset);
  const [from, setFrom] = useState(fromValue);
  const [to, setTo] = useState(toValue);
  const [exportDataset, setExportDataset] = useState<ExportDataset>("full");
  const [detailTab, setDetailTab] = useState<DetailTab>("daily");

  const money = (v: number) => formatCurrency(v, currencyCode);
  const s = report.summary;

  const hasExtraFilters = Boolean(
    employeeFilter || categoryFilter || paymentMethodFilter || currentPreset !== "this_month",
  );

  function pushFilters(next: {
    range?: string;
    from?: string;
    to?: string;
    employee?: string;
    category?: string;
    method?: string;
  }) {
    const params = new URLSearchParams();
    const r = next.range ?? preset;
    params.set("range", r);
    if (r === "custom") {
      const f = next.from ?? from;
      const t = next.to ?? to;
      if (f) params.set("from", f);
      if (t) params.set("to", t);
    }
    const emp = next.employee !== undefined ? next.employee : employeeFilter;
    const cat = next.category !== undefined ? next.category : categoryFilter;
    const meth = next.method !== undefined ? next.method : paymentMethodFilter;
    if (emp) params.set("employee", emp);
    if (cat) params.set("category", cat);
    if (meth) params.set("method", meth);
    router.push(`/reports?${params.toString()}`);
  }

  function handleExport(dataset: ExportDataset = exportDataset) {
    const stamp = `${fromValue}_to_${toValue}`;

    if (dataset === "daily") {
      const csv = serializeCsv(
        ["Date", "Booked", "Collected", "Refunds", "Expenses", "Operating Profit"],
        report.dailyRows.map((r) => [
          r.day,
          r.booked,
          r.collected,
          r.refunds,
          r.expenses,
          r.operatingProfit,
        ]),
      );
      triggerCsvDownload(`salonos-daily-ledger-${stamp}.csv`, csv);
      return;
    }

    if (dataset === "services") {
      const csv = serializeCsv(
        ["Service", "Category", "Bookings", "Revenue", "Share %"],
        report.topServices.map((row) => [
          row.serviceName,
          row.categoryName,
          row.bookingsCount,
          row.revenue,
          row.sharePct,
        ]),
      );
      triggerCsvDownload(`salonos-services-${stamp}.csv`, csv);
      return;
    }

    if (dataset === "team") {
      const csv = serializeCsv(
        ["Employee", "Completed", "Active Total", "Revenue", "Avg Ticket", "Commissions"],
        report.employeePerformance.map((row) => [
          row.employeeName,
          row.completedCount,
          row.totalCount,
          row.revenue,
          row.avgTicket,
          row.commissions,
        ]),
      );
      triggerCsvDownload(`salonos-team-${stamp}.csv`, csv);
      return;
    }

    if (dataset === "payments") {
      const csv = serializeCsv(
        ["Payment Method", "Transactions", "Total", "Share %"],
        report.paymentReconciliation.map((row) => [
          row.method,
          row.txCount,
          row.total,
          row.sharePct,
        ]),
      );
      triggerCsvDownload(`salonos-payments-${stamp}.csv`, csv);
      return;
    }

    if (dataset === "expenses") {
      const csv = serializeCsv(
        ["Category", "Entries", "Total", "Share %"],
        report.expenseByCategory.map((row) => [
          row.category,
          row.txCount,
          row.total,
          row.sharePct,
        ]),
      );
      triggerCsvDownload(`salonos-expenses-${stamp}.csv`, csv);
      return;
    }

    // Full combined report snapshot
    const csv = serializeCsv(
      ["Section", "Label", "Count / Metric", "Amount", "Extra"],
      [
        ["Summary", "Period", rangeLabel, "", ""],
        ["Summary", "Collected Revenue", "", s.collectedRevenue, `${s.profitMarginPct}% margin`],
        ["Summary", "Booked Value", "", s.bookedRevenue, `${s.totalAppointments} appointments`],
        ["Summary", "Invoiced Revenue", "", s.invoicedRevenue, ""],
        ["Summary", "Expenses", "", s.expensesTotal, ""],
        ["Summary", "Refunds", "", s.refundsTotal, ""],
        ["Summary", "Operating Profit", "", s.operatingProfit, "Cash operating basis"],
        ["Summary", "Outstanding Balances", "", s.outstandingBalances, ""],
        ["Summary", "Average Ticket", "", s.avgTicket, ""],
        ...report.paymentReconciliation.map((p) => [
          "Payment Method",
          p.method,
          p.txCount,
          p.total,
          `${p.sharePct}%`,
        ]),
        ...report.expenseByCategory.map((e) => [
          "Expense Category",
          e.category,
          e.txCount,
          e.total,
          `${e.sharePct}%`,
        ]),
        ...report.topServices.map((sv) => [
          "Service",
          `${sv.serviceName} (${sv.categoryName})`,
          sv.bookingsCount,
          sv.revenue,
          `${sv.sharePct}%`,
        ]),
        ...report.employeePerformance.map((em) => [
          "Team",
          em.employeeName,
          em.completedCount,
          em.revenue,
          `Comm: ${em.commissions}`,
        ]),
        ...report.dailyRows.map((d) => [
          "Daily Ledger",
          d.day,
          `Booked: ${d.booked}`,
          d.collected,
          `Exp: ${d.expenses}, Ref: ${d.refunds}, Profit: ${d.operatingProfit}`,
        ]),
      ],
    );
    triggerCsvDownload(`salonos-full-report-${stamp}.csv`, csv);
  }

  const selectClass =
    "h-10 appearance-none rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white pl-3.5 pr-9 text-[13px] font-medium text-[var(--color-obsidian-espresso)] transition-[border-color] duration-150 focus:border-[var(--color-signal-terracotta)] focus:outline-none cursor-pointer";

  return (
    <div className="space-y-7">
      {/* Comprehensive Filter & Export Toolbar */}
      <div className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date preset */}
          <div className="relative flex items-center">
            <CalendarDays
              className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted-coffee"
              aria-hidden="true"
            />
            <select
              aria-label="Date range"
              value={preset}
              onChange={(e) => {
                const next = e.target.value as DateRangePreset;
                setPreset(next);
                if (next !== "custom") {
                  pushFilters({ range: next });
                }
              }}
              className={`${selectClass} pl-9`}
            >
              {DATE_RANGE_PRESETS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-muted-coffee"
              aria-hidden="true"
            />
          </div>

          {preset === "custom" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                pushFilters({ range: "custom", from, to });
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="date"
                aria-label="Start date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                required
                className="h-10 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-3 text-[13px] text-[var(--color-obsidian-espresso)] focus:border-[var(--color-signal-terracotta)] focus:outline-none"
              />
              <input
                type="date"
                aria-label="End date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                required
                className="h-10 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-3 text-[13px] text-[var(--color-obsidian-espresso)] focus:border-[var(--color-signal-terracotta)] focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 rounded-[var(--radius-control)] bg-[var(--color-obsidian-espresso)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta)] transition-colors cursor-pointer"
              >
                Apply
              </button>
            </form>
          ) : null}

          {/* Payment method filter */}
          <div className="relative flex items-center">
            <select
              aria-label="Filter by payment method"
              value={paymentMethodFilter}
              onChange={(e) => pushFilters({ method: e.target.value })}
              className={selectClass}
            >
              <option value="">All payment methods</option>
              {PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-muted-coffee"
              aria-hidden="true"
            />
          </div>

          {/* Employee filter */}
          <div className="relative flex items-center">
            <select
              aria-label="Filter by employee"
              value={employeeFilter}
              onChange={(e) => pushFilters({ employee: e.target.value })}
              className={selectClass}
            >
              <option value="">All team members</option>
              {report.filterOptions.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-muted-coffee"
              aria-hidden="true"
            />
          </div>

          {/* Service category filter */}
          <div className="relative flex items-center">
            <select
              aria-label="Filter by service category"
              value={categoryFilter}
              onChange={(e) => pushFilters({ category: e.target.value })}
              className={selectClass}
            >
              <option value="">All categories</option>
              {report.filterOptions.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-muted-coffee"
              aria-hidden="true"
            />
          </div>

          {hasExtraFilters ? (
            <button
              type="button"
              onClick={() => {
                setPreset("this_month");
                router.push("/reports");
              }}
              className="inline-flex h-10 items-center gap-1.5 px-3 text-[12.5px] font-semibold text-muted-coffee hover:text-[var(--color-obsidian-espresso)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          ) : null}
        </div>

        {/* Export & Print Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-obsidian-espresso)]/8 pt-3.5">
          <p className="text-[12.5px] text-muted-coffee">
            Showing <strong className="text-[var(--color-obsidian-espresso)]">{rangeLabel}</strong>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <select
                aria-label="Select CSV export dataset"
                value={exportDataset}
                onChange={(e) => setExportDataset(e.target.value as ExportDataset)}
                className={selectClass}
              >
                <option value="full">Full report CSV</option>
                <option value="daily">Daily ledger CSV</option>
                <option value="services">Services CSV</option>
                <option value="team">Team performance CSV</option>
                <option value="payments">Payment methods CSV</option>
                <option value="expenses">Expenses CSV</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-muted-coffee"
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              onClick={() => handleExport()}
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--color-obsidian-espresso)]/18 bg-warm-white px-4 text-[13px] font-semibold text-[var(--color-obsidian-espresso)] hover:border-[var(--color-obsidian-espresso)] transition-colors cursor-pointer"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>

      {/* Obsidian Command Hero KPI Band */}
      <section className="rounded-[var(--radius-outer)] bg-[var(--color-obsidian-espresso)] p-6 sm:p-8 text-warm-white shadow-[var(--shadow-elevated)]">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5 space-y-2">
            <p className="text-[13px] font-medium text-soft-oat/65">
              Collected revenue
            </p>
            <p className="font-display text-[clamp(2.5rem,4.8vw,3.8rem)] font-bold leading-[0.95] tracking-[-0.04em] tabular-nums">
              {money(s.collectedRevenue)}
            </p>
            <p className="text-[13px] text-soft-oat/65 tabular-nums">
              Operating margin:{" "}
              <strong className="font-semibold text-[var(--color-signal-terracotta)]">
                {s.profitMarginPct}%
              </strong>
            </p>
          </div>

          <dl className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6 border-t border-warm-white/12 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <div className="space-y-1">
              <dt className="text-[12px] text-soft-oat/60">Operating profit</dt>
              <dd
                className={`font-display text-[25px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${
                  s.operatingProfit < 0 ? "text-[#F5B4A8]" : "text-warm-white"
                }`}
              >
                {money(s.operatingProfit)}
              </dd>
              <dd className="text-[11.5px] text-soft-oat/50">
                Cash operating basis
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[12px] text-soft-oat/60">Outstanding</dt>
              <dd
                className={`font-display text-[25px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${
                  s.outstandingBalances > 0
                    ? "text-[var(--color-signal-terracotta)]"
                    : "text-warm-white"
                }`}
              >
                {money(s.outstandingBalances)}
              </dd>
              <dd className="text-[11.5px] text-soft-oat/50">Unpaid invoices</dd>
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <dt className="text-[12px] text-soft-oat/60">Average ticket</dt>
              <dd className="font-display text-[25px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                {money(s.avgTicket)}
              </dd>
              <dd className="text-[11.5px] text-soft-oat/50 tabular-nums">
                {s.completedAppointments} completed visits
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Secondary Hairline Ledger Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--color-obsidian-espresso)]/12 border-t border-b border-[var(--color-obsidian-espresso)]/12">
        <div className="py-5 pr-4 lg:px-6 lg:first:pl-0 space-y-1">
          <dt className="text-[12px] font-medium text-muted-coffee">Booked value</dt>
          <dd className="font-display text-[23px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
            {money(s.bookedRevenue)}
          </dd>
        </div>
        <div className="py-5 pl-4 lg:px-6 space-y-1 border-l border-[var(--color-obsidian-espresso)]/12 lg:border-l-0">
          <dt className="text-[12px] font-medium text-muted-coffee">Invoiced</dt>
          <dd className="font-display text-[23px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
            {money(s.invoicedRevenue)}
          </dd>
        </div>
        <div className="py-5 pr-4 lg:px-6 space-y-1">
          <dt className="text-[12px] font-medium text-muted-coffee">Expenses</dt>
          <dd className="font-display text-[23px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
            {money(s.expensesTotal)}
          </dd>
        </div>
        <div className="py-5 pl-4 lg:px-6 lg:last:pr-0 space-y-1 border-l border-[var(--color-obsidian-espresso)]/12 lg:border-l-0">
          <dt className="text-[12px] font-medium text-muted-coffee">Refunds</dt>
          <dd className="font-display text-[23px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
            {money(s.refundsTotal)}
          </dd>
        </div>
      </dl>

      {/* Operations KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 -mt-2">
        <div>
          <p className="text-[12px] text-muted-coffee">Total appointments</p>
          <p className="mt-0.5 font-display text-[20px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
            {s.totalAppointments}
          </p>
        </div>
        <div>
          <p className="text-[12px] text-muted-coffee">Cancel / no-show rate</p>
          <p className="mt-0.5 font-display text-[20px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
            {s.cancellationRatePct}%
          </p>
        </div>
        <div>
          <p className="text-[12px] text-muted-coffee">New guests</p>
          <p className="mt-0.5 font-display text-[20px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
            {s.newCustomers}
          </p>
        </div>
        <div>
          <p className="text-[12px] text-muted-coffee">Returning guests</p>
          <p className="mt-0.5 font-display text-[20px] font-semibold text-[var(--color-obsidian-espresso)] tabular-nums">
            {s.returningCustomers}
          </p>
        </div>
      </div>

      {/* Interactive Recharts Visual Analytics */}
      <ReportsCharts report={report} currencyCode={currencyCode} />

      {/* Tabbed Detailed Tables */}
      <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-obsidian-espresso)]/10 px-5 py-4">
          <div className="inline-flex max-w-full overflow-x-auto rounded-[var(--radius-control)] bg-[var(--color-alabaster)] p-1">
            {(
              [
                ["daily", "Daily ledger"],
                ["services", "Services"],
                ["team", "Team"],
                ["payments", "Payments"],
                ["expenses", "Expenses"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDetailTab(key)}
                className={`shrink-0 rounded-[calc(var(--radius-control)-2px)] px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  detailTab === key
                    ? "bg-[var(--color-obsidian-espresso)] text-warm-white"
                    : "text-muted-coffee hover:text-[var(--color-obsidian-espresso)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleExport(detailTab)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--color-signal-terracotta)] hover:underline cursor-pointer print:hidden"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download this table</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          {detailTab === "daily" ? (
            report.dailyRows.length === 0 ? (
              <p className="px-6 py-10 text-center text-[13.5px] text-muted-coffee">
                No financial activity in this date range.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-[var(--color-alabaster)]/70 text-left text-[12px] font-semibold text-muted-coffee">
                  <tr>
                    <th className="px-6 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Booked</th>
                    <th className="px-4 py-3 text-right">Collected</th>
                    <th className="px-4 py-3 text-right">Refunds</th>
                    <th className="px-4 py-3 text-right">Expenses</th>
                    <th className="px-6 py-3 text-right">Operating profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-obsidian-espresso)]/8 tabular-nums">
                  {report.dailyRows.map((r) => (
                    <tr key={r.day}>
                      <th scope="row" className="px-6 py-3 text-left font-semibold text-[var(--color-obsidian-espresso)]">
                        {r.day}
                      </th>
                      <td className="px-4 py-3 text-right text-muted-coffee">{money(r.booked)}</td>
                      <td className="px-4 py-3 text-right font-medium text-[var(--color-obsidian-espresso)]">{money(r.collected)}</td>
                      <td className="px-4 py-3 text-right text-muted-coffee">{money(r.refunds)}</td>
                      <td className="px-4 py-3 text-right text-muted-coffee">{money(r.expenses)}</td>
                      <td className={`px-6 py-3 text-right font-semibold ${r.operatingProfit < 0 ? "text-danger" : "text-[var(--color-obsidian-espresso)]"}`}>
                        {money(r.operatingProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : null}

          {detailTab === "services" ? (
            report.topServices.length === 0 ? (
              <p className="px-6 py-10 text-center text-[13.5px] text-muted-coffee">
                No service bookings in this range.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-[var(--color-alabaster)]/70 text-left text-[12px] font-semibold text-muted-coffee">
                  <tr>
                    <th className="px-6 py-3">Service</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Bookings</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-6 py-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-obsidian-espresso)]/8 tabular-nums">
                  {report.topServices.map((row) => (
                    <tr key={`${row.serviceName}-${row.categoryName}`}>
                      <th scope="row" className="px-6 py-3 text-left font-semibold text-[var(--color-obsidian-espresso)]">
                        {row.serviceName}
                      </th>
                      <td className="px-4 py-3 text-muted-coffee">{row.categoryName}</td>
                      <td className="px-4 py-3 text-right text-muted-coffee">{row.bookingsCount}</td>
                      <td className="px-4 py-3 text-right font-medium text-[var(--color-obsidian-espresso)]">{money(row.revenue)}</td>
                      <td className="px-6 py-3 text-right text-muted-coffee">{row.sharePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : null}

          {detailTab === "team" ? (
            report.employeePerformance.length === 0 ? (
              <p className="px-6 py-10 text-center text-[13.5px] text-muted-coffee">
                No team activity in this range.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-[var(--color-alabaster)]/70 text-left text-[12px] font-semibold text-muted-coffee">
                  <tr>
                    <th className="px-6 py-3">Employee</th>
                    <th className="px-4 py-3 text-right">Completed</th>
                    <th className="px-4 py-3 text-right">Active total</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-4 py-3 text-right">Avg ticket</th>
                    <th className="px-6 py-3 text-right">Commissions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-obsidian-espresso)]/8 tabular-nums">
                  {report.employeePerformance.map((row) => (
                    <tr key={row.employeeId}>
                      <th scope="row" className="px-6 py-3 text-left font-semibold text-[var(--color-obsidian-espresso)]">
                        {row.employeeName}
                      </th>
                      <td className="px-4 py-3 text-right text-muted-coffee">{row.completedCount}</td>
                      <td className="px-4 py-3 text-right text-muted-coffee">{row.totalCount}</td>
                      <td className="px-4 py-3 text-right font-medium text-[var(--color-obsidian-espresso)]">{money(row.revenue)}</td>
                      <td className="px-4 py-3 text-right text-muted-coffee">{money(row.avgTicket)}</td>
                      <td className="px-6 py-3 text-right text-[var(--color-obsidian-espresso)]">{money(row.commissions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : null}

          {detailTab === "payments" ? (
            report.paymentReconciliation.length === 0 ? (
              <p className="px-6 py-10 text-center text-[13.5px] text-muted-coffee">
                No payments recorded in this range.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-[var(--color-alabaster)]/70 text-left text-[12px] font-semibold text-muted-coffee">
                  <tr>
                    <th className="px-6 py-3">Method</th>
                    <th className="px-4 py-3 text-right">Transactions</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-6 py-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-obsidian-espresso)]/8 tabular-nums">
                  {report.paymentReconciliation.map((row) => (
                    <tr key={row.method}>
                      <th scope="row" className="px-6 py-3 text-left font-semibold text-[var(--color-obsidian-espresso)] uppercase">
                        {row.method.replace("_", " ")}
                      </th>
                      <td className="px-4 py-3 text-right text-muted-coffee">{row.txCount}</td>
                      <td className="px-4 py-3 text-right font-medium text-[var(--color-obsidian-espresso)]">{money(row.total)}</td>
                      <td className="px-6 py-3 text-right text-muted-coffee">{row.sharePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : null}

          {detailTab === "expenses" ? (
            report.expenseByCategory.length === 0 ? (
              <p className="px-6 py-10 text-center text-[13.5px] text-muted-coffee">
                No expenses recorded in this range.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-[var(--color-alabaster)]/70 text-left text-[12px] font-semibold text-muted-coffee">
                  <tr>
                    <th className="px-6 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Entries</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-6 py-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-obsidian-espresso)]/8 tabular-nums">
                  {report.expenseByCategory.map((row) => (
                    <tr key={row.category}>
                      <th scope="row" className="px-6 py-3 text-left font-semibold text-[var(--color-obsidian-espresso)]">
                        {row.category}
                      </th>
                      <td className="px-4 py-3 text-right text-muted-coffee">{row.txCount}</td>
                      <td className="px-4 py-3 text-right font-medium text-[var(--color-obsidian-espresso)]">{money(row.total)}</td>
                      <td className="px-6 py-3 text-right text-muted-coffee">{row.sharePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : null}
        </div>
      </section>
    </div>
  );
}
