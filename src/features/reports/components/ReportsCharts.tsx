"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/formatting/currency";
import type { FinancialReportData } from "../types/report.types";

interface ReportsChartsProps {
  report: FinancialReportData;
  currencyCode: string;
}

const PIE_COLORS = [
  "#D65A31", // Signal terracotta
  "#14100E", // Obsidian espresso
  "#89947B", // Sage
  "#C98F6B", // Warm terracotta
  "#6E5F54", // Muted coffee
  "#B9A99A", // Warm oat
];

const STATUS_LABELS: Record<string, string> = {
  booked: "Booked",
  confirmed: "Confirmed",
  checked_in: "Checked in",
  in_service: "In service",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No show",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#14100E",
  borderColor: "#2C241E",
  borderRadius: "10px",
  fontSize: "12px",
  color: "#FFFDF8",
};

const TOOLTIP_ITEM_STYLE = { color: "#FFFDF8" };
const TOOLTIP_LABEL_STYLE = { color: "#E8DDD0", fontWeight: 600 };

export function ReportsCharts({ report, currencyCode }: ReportsChartsProps) {
  const money = (v: number) => formatCurrency(v, currencyCode);

  const trendData = report.dailyRows.map((r) => ({
    ...r,
    dayShort: r.day.slice(5),
  }));

  const paymentData = report.paymentReconciliation.map((p) => ({
    name: p.method.replace("_", " ").toUpperCase(),
    value: p.total,
    sharePct: p.sharePct,
    txCount: p.txCount,
  }));

  const statusData = report.appointmentBreakdown.map((a) => ({
    name: STATUS_LABELS[a.status] ?? a.status,
    count: a.count,
  }));

  const serviceData = report.topServices.slice(0, 7).map((s) => ({
    name: s.serviceName.length > 22 ? `${s.serviceName.slice(0, 20)}…` : s.serviceName,
    revenue: s.revenue,
    bookings: s.bookingsCount,
  }));

  const expenseData = report.expenseByCategory.slice(0, 7).map((e) => ({
    name: e.category.length > 20 ? `${e.category.slice(0, 18)}…` : e.category,
    total: e.total,
    sharePct: e.sharePct,
  }));

  return (
    <div className="space-y-5">
      {/* Row 1: Cash flow trend + Payment mix donut */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-8 rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
                Revenue, expenses and profit trend
              </h2>
              <p className="mt-0.5 text-[12.5px] text-muted-coffee">
                Daily cash flow across the selected date range
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[12px] text-muted-coffee">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-signal-terracotta)]" />
                Collected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-obsidian-espresso)]" />
                Booked
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sage" />
                Expenses
              </span>
            </div>
          </div>

          {trendData.length === 0 ? (
            <p className="flex min-h-[230px] items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 text-[13px] text-muted-coffee">
              No daily financial activity in this range yet.
            </p>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
                  <XAxis dataKey="dayShort" tick={{ fill: "#766A5F", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#766A5F", fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(value) => money(Number(value ?? 0))} />
                  <Area type="monotone" dataKey="collected" name="Collected" stroke="#D65A31" fill="#D65A31" fillOpacity={0.14} strokeWidth={2.25} />
                  <Area type="monotone" dataKey="booked" name="Booked" stroke="#14100E" fill="#14100E" fillOpacity={0.05} strokeWidth={2} />
                  <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#89947B" fill="#89947B" fillOpacity={0.08} strokeWidth={1.75} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-4 rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Payment method mix
          </h2>
          <p className="mt-0.5 text-[12.5px] text-muted-coffee mb-4">
            Share of collected revenue by tender type
          </p>

          {paymentData.length === 0 ? (
            <p className="flex min-h-[230px] items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 text-[13px] text-muted-coffee">
              No succeeded payments in this range.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {paymentData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(value) => money(Number(value ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-1.5 text-[12.5px]">
                {paymentData.map((p, idx) => (
                  <li key={p.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="truncate font-medium text-[var(--color-obsidian-espresso)]">
                        {p.name}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-coffee">
                      {p.sharePct}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Top services + Appointment status + Expenses by category */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Top services by revenue
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-coffee mb-4">
            Excluding cancelled and no-show visits
          </p>

          {serviceData.length === 0 ? (
            <p className="flex min-h-[190px] items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 text-[13px] text-muted-coffee">
              No service bookings in this range.
            </p>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={serviceData} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#766A5F", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={104} tick={{ fill: "#332A24", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(value) => money(Number(value ?? 0))} />
                  <Bar dataKey="revenue" name="Revenue" fill="#D65A31" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Appointment statuses
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-coffee mb-4">
            Conversion across all booking states
          </p>

          {statusData.length === 0 ? (
            <p className="flex min-h-[190px] items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 text-[13px] text-muted-coffee">
              No appointments in this range.
            </p>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#766A5F", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#766A5F", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey="count" name="Appointments" fill="#14100E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Expenses by category
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-coffee mb-4">
            Operating costs logged in period
          </p>

          {expenseData.length === 0 ? (
            <p className="flex min-h-[190px] items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 text-[13px] text-muted-coffee">
              No expenses recorded in this range.
            </p>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expenseData} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#766A5F", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={96} tick={{ fill: "#332A24", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(value) => money(Number(value ?? 0))} />
                  <Bar dataKey="total" name="Expenses" fill="#89947B" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Row 3: Peak hours + Busiest days of week */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Peak booking hours
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-coffee mb-4">
            Active appointments grouped by hour of day (salon local time)
          </p>

          {report.hourlyDemand.length === 0 ? (
            <p className="flex min-h-[190px] items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 text-[13px] text-muted-coffee">
              No active bookings in this range.
            </p>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.hourlyDemand} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "#766A5F", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#766A5F", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey="bookings" name="Bookings" fill="#D65A31" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
          <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Busiest days of week
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-coffee mb-4">
            Demand spread across Monday to Sunday
          </p>

          {report.weekdayDemand.every((d) => d.bookings === 0) ? (
            <p className="flex min-h-[190px] items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 text-[13px] text-muted-coffee">
              No active bookings in this range.
            </p>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.weekdayDemand} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "#766A5F", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#766A5F", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey="bookings" name="Bookings" fill="#14100E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
