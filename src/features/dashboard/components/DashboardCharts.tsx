"use client";

import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpRight } from "lucide-react";
import { formatCurrency } from "@/lib/formatting/currency";
import type {
  AppointmentStatusPoint,
  RevenueSeriesPoint,
} from "../types/dashboard.types";

interface DashboardChartsProps {
  revenueSeries: RevenueSeriesPoint[];
  appointmentBreakdown: AppointmentStatusPoint[];
  currencyCode: string;
}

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

export function DashboardCharts({
  revenueSeries,
  appointmentBreakdown,
  currencyCode,
}: DashboardChartsProps) {
  const formattedAppointments = appointmentBreakdown.map((item) => ({
    label: STATUS_LABELS[item.status] ?? item.status,
    count: item.count,
  }));

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="lg:col-span-8 rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
              Revenue and expenses
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted-coffee">
              Collected payments compared with booked value and operating spend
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

        {revenueSeries.length === 0 ? (
          <div className="flex min-h-[210px] flex-col items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 pt-6 text-center">
            <p className="font-display text-[16px] font-semibold text-[var(--color-obsidian-espresso)]">
              No revenue activity yet
            </p>
            <p className="mt-1 max-w-[36ch] text-[13px] text-muted-coffee">
              Record a bill or appointment in this period and trends will plot
              here automatically.
            </p>
            <Link
              href="/billing"
              className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--color-signal-terracotta)] hover:underline"
            >
              <span>Open POS and billing</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={revenueSeries}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#E8E0D2"
                  vertical={false}
                />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: "#766A5F", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#766A5F", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  formatter={(value) =>
                    formatCurrency(Number(value ?? 0), currencyCode)
                  }
                />
                <Area
                  type="monotone"
                  dataKey="collected"
                  name="Collected"
                  stroke="#D65A31"
                  fill="#D65A31"
                  fillOpacity={0.14}
                  strokeWidth={2.25}
                />
                <Area
                  type="monotone"
                  dataKey="booked"
                  name="Booked"
                  stroke="#14100E"
                  fill="#14100E"
                  fillOpacity={0.06}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#89947B"
                  fill="#89947B"
                  fillOpacity={0.08}
                  strokeWidth={1.75}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="lg:col-span-4 rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/10 bg-warm-white p-6">
        <div className="mb-5">
          <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--color-obsidian-espresso)]">
            Appointment status
          </h2>
          <p className="mt-0.5 text-[12.5px] text-muted-coffee">
            Live breakdown for selected range
          </p>
        </div>

        {formattedAppointments.length === 0 ? (
          <div className="flex min-h-[210px] flex-col items-center justify-center border-t border-[var(--color-obsidian-espresso)]/8 pt-6 text-center">
            <p className="font-display text-[16px] font-semibold text-[var(--color-obsidian-espresso)]">
              No appointments in range
            </p>
            <p className="mt-1 max-w-[26ch] text-[13px] text-muted-coffee">
              Create your first booking to track chair status here.
            </p>
            <Link
              href="/appointments"
              className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--color-signal-terracotta)] hover:underline"
            >
              <span>Open calendar</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={formattedAppointments}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#E8E0D2"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#766A5F", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#766A5F", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                />
                <Bar
                  dataKey="count"
                  name="Appointments"
                  fill="#D65A31"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
