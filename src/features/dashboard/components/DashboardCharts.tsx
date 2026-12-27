"use client";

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
import { BarChart3, TrendingUp } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";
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
  checked_in: "Checked In",
  in_service: "In Service",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No Show",
};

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
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Revenue &amp; Expenses</CardTitle>
            <CardDescription>
              Booked value compared against collected payments and expenses
            </CardDescription>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-muted-coffee">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-caramel" />
              Collected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-terracotta" />
              Booked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sage" />
              Expenses
            </span>
          </div>
        </CardHeader>
        <CardContent>
          {revenueSeries.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No revenue activity in this range"
              description="Once appointments, invoices, payments, or expenses are recorded for this period, your chart will appear here automatically."
              className="min-h-[240px]"
            />
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={revenueSeries}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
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
                    contentStyle={{
                      backgroundColor: "#FFFDF8",
                      borderColor: "#E2D9C9",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "#332A24",
                    }}
                    formatter={(value) =>
                      formatCurrency(Number(value ?? 0), currencyCode)
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="collected"
                    name="Collected"
                    stroke="#9A6548"
                    fill="#9A6548"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="booked"
                    name="Booked"
                    stroke="#C98F6B"
                    fill="#C98F6B"
                    fillOpacity={0.08}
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appointments</CardTitle>
          <CardDescription>Distribution by booking status</CardDescription>
        </CardHeader>
        <CardContent>
          {formattedAppointments.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No appointments yet"
              description="Appointment scheduling launches in Phase 2. Booked status totals will populate here automatically."
              className="min-h-[240px]"
            />
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={formattedAppointments}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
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
                    contentStyle={{
                      backgroundColor: "#FFFDF8",
                      borderColor: "#E2D9C9",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    name="Appointments"
                    fill="#9A6548"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
