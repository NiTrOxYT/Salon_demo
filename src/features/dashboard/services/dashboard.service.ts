import { endOfDay, format, startOfDay, startOfMonth } from "date-fns";
import type { ResolvedDateRange } from "@/lib/formatting/dates";
import { roundMoney } from "@/lib/formatting/currency";
import { query } from "@/lib/db/pool";
import { computeFinancialMetrics } from "./dashboard-math";
import type {
  AppointmentStatusPoint,
  DashboardData,
  RevenueSeriesPoint,
} from "../types/dashboard.types";

/**
 * Loads live dashboard analytics strictly scoped to the authenticated salon tenant.
 * No production analytics are hardcoded.
 */
export async function getDashboardData(
  salonId: string,
  range: ResolvedDateRange,
): Promise<DashboardData> {
  const now = new Date();
  const todayStartIso = startOfDay(now).toISOString();
  const todayEndIso = endOfDay(now).toISOString();
  const monthStartIso = startOfMonth(now).toISOString();

  const [
    appointmentsRes,
    todayAppointmentsRes,
    invoicesRes,
    paymentsRes,
    refundsRes,
    expensesRes,
    todayPaymentsRes,
    monthPaymentsRes,
    newCustomersRes,
    returningCustomersRes,
    lowStockRes,
    topServicesRes,
  ] = await Promise.all([
    query<{
      id: string;
      status: string;
      booked_total: string;
      starts_at: Date | string;
      customer_id: string;
      employee_name: string | null;
      customer_name: string | null;
    }>(
      `SELECT a.id, a.status, a.booked_total, a.starts_at, a.customer_id,
              e.full_name AS employee_name, c.full_name AS customer_name
       FROM public.appointments a
       LEFT JOIN public.employees e ON e.id = a.employee_id
       LEFT JOIN public.customers c ON c.id = a.customer_id
       WHERE a.salon_id = $1 AND a.starts_at >= $2 AND a.starts_at <= $3
       ORDER BY a.starts_at ASC`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{
      id: string;
      status: string;
      booked_total: string;
      starts_at: Date | string;
      employee_name: string | null;
      customer_name: string | null;
    }>(
      `SELECT a.id, a.status, a.booked_total, a.starts_at,
              e.full_name AS employee_name, c.full_name AS customer_name
       FROM public.appointments a
       LEFT JOIN public.employees e ON e.id = a.employee_id
       LEFT JOIN public.customers c ON c.id = a.customer_id
       WHERE a.salon_id = $1 AND a.starts_at >= $2 AND a.starts_at <= $3
       ORDER BY a.starts_at ASC`,
      [salonId, todayStartIso, todayEndIso],
    ),
    query<{
      id: string;
      status: string;
      total_amount: string;
      amount_paid: string;
      amount_refunded: string;
    }>(
      `SELECT id, status, total_amount, amount_paid, amount_refunded
       FROM public.invoices
       WHERE salon_id = $1 AND created_at >= $2 AND created_at <= $3`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{
      id: string;
      status: string;
      amount: string;
      method: string;
      paid_at: Date | string;
      invoice_number: string | null;
      customer_name: string | null;
    }>(
      `SELECT p.id, p.status, p.amount, p.method, p.paid_at,
              i.invoice_number, c.full_name AS customer_name
       FROM public.payments p
       LEFT JOIN public.invoices i ON i.id = p.invoice_id
       LEFT JOIN public.customers c ON c.id = i.customer_id
       WHERE p.salon_id = $1 AND p.paid_at >= $2 AND p.paid_at <= $3
       ORDER BY p.paid_at DESC`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{ amount: string }>(
      `SELECT amount FROM public.refunds
       WHERE salon_id = $1 AND refunded_at >= $2 AND refunded_at <= $3`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{ amount: string; incurred_on: Date | string }>(
      `SELECT amount, incurred_on FROM public.expenses
       WHERE salon_id = $1 AND incurred_on >= $2 AND incurred_on <= $3`,
      [salonId, range.startDateParam, range.endDateParam],
    ),
    query<{ total: string | null }>(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM public.payments
       WHERE salon_id = $1 AND status = 'succeeded'
         AND paid_at >= $2 AND paid_at <= $3`,
      [salonId, todayStartIso, todayEndIso],
    ),
    query<{ total: string | null }>(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM public.payments
       WHERE salon_id = $1 AND status = 'succeeded'
         AND paid_at >= $2 AND paid_at <= $3`,
      [salonId, monthStartIso, todayEndIso],
    ),
    query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM public.customers
       WHERE salon_id = $1 AND created_at >= $2 AND created_at <= $3`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{ cnt: string }>(
      `SELECT COUNT(DISTINCT a.customer_id)::text AS cnt
       FROM public.appointments a
       WHERE a.salon_id = $1
         AND a.starts_at >= $2 AND a.starts_at <= $3
         AND EXISTS (
           SELECT 1 FROM public.appointments prior
           WHERE prior.salon_id = $1
             AND prior.customer_id = a.customer_id
             AND prior.starts_at < $2
         )`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{
      id: string;
      name: string;
      sku: string | null;
      current_stock: string;
      low_stock_threshold: string;
      unit: string;
    }>(
      `SELECT id, name, sku, current_stock, low_stock_threshold, unit
       FROM public.products
       WHERE salon_id = $1 AND is_active = true
         AND current_stock <= low_stock_threshold
       ORDER BY current_stock ASC
       LIMIT 5`,
      [salonId],
    ),
    query<{
      service_name: string;
      bookings_count: string;
      revenue: string;
    }>(
      `SELECT service_name_snapshot AS service_name,
              COUNT(*)::text AS bookings_count,
              COALESCE(SUM(price_snapshot), 0)::text AS revenue
       FROM public.appointment_services
       WHERE salon_id = $1 AND created_at >= $2 AND created_at <= $3
       GROUP BY service_name_snapshot
       ORDER BY SUM(price_snapshot) DESC
       LIMIT 5`,
      [salonId, range.startIso, range.endIso],
    ),
  ]);

  const appointments = appointmentsRes.rows;
  const todayAppointments = todayAppointmentsRes.rows;
  const invoices = invoicesRes.rows;
  const payments = paymentsRes.rows;
  const refunds = refundsRes.rows;
  const expenses = expensesRes.rows;

  const financial = computeFinancialMetrics({
    appointments: appointments.map((a) => ({
      status: a.status,
      booked_total: Number(a.booked_total),
    })),
    invoices: invoices.map((i) => ({
      status: i.status,
      total_amount: Number(i.total_amount),
      amount_paid: Number(i.amount_paid),
      amount_refunded: Number(i.amount_refunded),
    })),
    payments: payments.map((p) => ({
      status: p.status,
      amount: Number(p.amount),
    })),
    refunds: refunds.map((r) => ({ amount: Number(r.amount) })),
    expenses: expenses.map((e) => ({ amount: Number(e.amount) })),
  });

  const todayRevenue = roundMoney(Number(todayPaymentsRes.rows[0]?.total ?? 0));
  const monthlyRevenue = roundMoney(Number(monthPaymentsRes.rows[0]?.total ?? 0));

  const dailyMap = new Map<string, RevenueSeriesPoint>();
  const ensureDay = (key: string) => {
    const existing = dailyMap.get(key);
    if (existing) return existing;
    const created: RevenueSeriesPoint = {
      dateLabel: key,
      booked: 0,
      collected: 0,
      expenses: 0,
    };
    dailyMap.set(key, created);
    return created;
  };

  for (const appt of appointments) {
    if (appt.status === "cancelled" || appt.status === "no_show") continue;
    const key = format(new Date(appt.starts_at), "dd MMM");
    ensureDay(key).booked += Number(appt.booked_total);
  }
  for (const pay of payments) {
    if (pay.status !== "succeeded") continue;
    const key = format(new Date(pay.paid_at), "dd MMM");
    ensureDay(key).collected += Number(pay.amount);
  }
  for (const exp of expenses) {
    const key = format(new Date(exp.incurred_on), "dd MMM");
    ensureDay(key).expenses += Number(exp.amount);
  }

  const revenueSeries = Array.from(dailyMap.values()).map((point) => ({
    ...point,
    booked: roundMoney(point.booked),
    collected: roundMoney(point.collected),
    expenses: roundMoney(point.expenses),
  }));

  const statusCounts = new Map<string, number>();
  for (const appt of appointments) {
    statusCounts.set(appt.status, (statusCounts.get(appt.status) ?? 0) + 1);
  }
  const appointmentBreakdown: AppointmentStatusPoint[] = Array.from(
    statusCounts.entries(),
  ).map(([status, count]) => ({ status, count }));

  const empMap = new Map<string, { completedCount: number; revenue: number }>();
  const uniqueCustomers = new Set<string>();
  for (const appt of appointments) {
    uniqueCustomers.add(appt.customer_id);
    if (appt.status !== "completed") continue;
    const name = appt.employee_name ?? "Unassigned";
    const existing = empMap.get(name) ?? { completedCount: 0, revenue: 0 };
    existing.completedCount += 1;
    existing.revenue += Number(appt.booked_total);
    empMap.set(name, existing);
  }

  const employeePerformance = Array.from(empMap.entries())
    .map(([employeeName, val]) => ({
      employeeName,
      completedCount: val.completedCount,
      revenue: roundMoney(val.revenue),
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const upcomingAppointments = appointments.filter(
    (a) =>
      (a.status === "booked" || a.status === "confirmed") &&
      new Date(a.starts_at) >= now,
  ).length;

  return {
    metrics: {
      ...financial,
      todayRevenue,
      monthlyRevenue,
      todayAppointments: todayAppointments.length,
      upcomingAppointments,
      completedAppointments: statusCounts.get("completed") ?? 0,
      cancelledAppointments: statusCounts.get("cancelled") ?? 0,
      noShowAppointments: statusCounts.get("no_show") ?? 0,
      newCustomers: Number(newCustomersRes.rows[0]?.cnt ?? 0),
      returningCustomers: Number(returningCustomersRes.rows[0]?.cnt ?? 0),
    },
    revenueSeries,
    appointmentBreakdown,
    todaySchedule: todayAppointments.slice(0, 6).map((a) => ({
      id: a.id,
      startsAt: new Date(a.starts_at).toISOString(),
      customerName: a.customer_name ?? "Guest",
      employeeName: a.employee_name ?? "Unassigned",
      status: a.status,
      bookedTotal: Number(a.booked_total),
    })),
    recentTransactions: payments.slice(0, 6).map((p) => ({
      id: p.id,
      invoiceNumber: p.invoice_number ?? "—",
      customerName: p.customer_name ?? "Walk-in guest",
      amount: Number(p.amount),
      method: p.method,
      paidAt: new Date(p.paid_at).toISOString(),
    })),
    topServices: topServicesRes.rows.map((row) => ({
      serviceName: row.service_name,
      bookingsCount: Number(row.bookings_count),
      revenue: roundMoney(Number(row.revenue)),
    })),
    employeePerformance,
    lowStockAlerts: lowStockRes.rows.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      currentStock: Number(p.current_stock),
      lowStockThreshold: Number(p.low_stock_threshold),
      unit: p.unit,
    })),
    customerActivityCount: uniqueCustomers.size,
  };
}
