import { query } from "@/lib/db/pool";
import { roundMoney } from "@/lib/formatting/currency";
import type { ResolvedDateRange } from "@/lib/formatting/dates";
import { computeFinancialMetrics } from "@/features/dashboard/services/dashboard-math";
import {
  PAYMENT_METHOD_OPTIONS,
  type FinancialReportData,
  type ReportFilters,
} from "../types/report.types";

export {
  PAYMENT_METHOD_OPTIONS,
  type FinancialReportData,
  type ReportFilters,
} from "../types/report.types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_METHODS = new Set<string>(PAYMENT_METHOD_OPTIONS.map((m) => m.value));

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

export async function getFinancialReport(
  salonId: string,
  range: ResolvedDateRange,
  filters: ReportFilters = {},
): Promise<FinancialReportData> {
  const employeeId = filters.employeeId && UUID_RE.test(filters.employeeId)
    ? filters.employeeId
    : undefined;
  const categoryId = filters.categoryId && UUID_RE.test(filters.categoryId)
    ? filters.categoryId
    : undefined;
  const paymentMethod = filters.paymentMethod && VALID_METHODS.has(filters.paymentMethod)
    ? filters.paymentMethod
    : undefined;

  const apptParams: unknown[] = [salonId, range.startIso, range.endIso];
  let apptEmpClause = "";
  if (employeeId) {
    apptParams.push(employeeId);
    apptEmpClause = ` AND employee_id = $${apptParams.length}`;
  }

  const payParams: unknown[] = [salonId, range.startIso, range.endIso];
  let payMethodClause = "";
  if (paymentMethod) {
    payParams.push(paymentMethod);
    payMethodClause = ` AND method::text = $${payParams.length}`;
  }

  const svcParams: unknown[] = [salonId, range.startIso, range.endIso];
  let svcExtraClause = "";
  if (employeeId) {
    svcParams.push(employeeId);
    svcExtraClause += ` AND a.employee_id = $${svcParams.length}`;
  }
  if (categoryId) {
    svcParams.push(categoryId);
    svcExtraClause += ` AND s.category_id = $${svcParams.length}`;
  }

  const empPerfParams: unknown[] = [salonId, range.startIso, range.endIso];
  let empPerfClause = "";
  if (employeeId) {
    empPerfParams.push(employeeId);
    empPerfClause = ` AND e.id = $${empPerfParams.length}`;
  }

  const [
    apptRes,
    invRes,
    payRes,
    refRes,
    expRes,
    methodRes,
    expCatRes,
    svcRes,
    empPerfRes,
    custRes,
    empListRes,
    catListRes,
  ] = await Promise.all([
    query<{ status: string; booked_total: string; starts_at: Date | string }>(
      `SELECT status::text AS status, booked_total, starts_at
       FROM public.appointments
       WHERE salon_id = $1 AND starts_at >= $2 AND starts_at <= $3${apptEmpClause}`,
      apptParams,
    ),
    query<{
      status: string;
      total_amount: string;
      amount_paid: string;
      amount_refunded: string;
    }>(
      `SELECT status::text AS status, total_amount, amount_paid, amount_refunded
       FROM public.invoices
       WHERE salon_id = $1 AND created_at >= $2 AND created_at <= $3`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{ status: string; amount: string; paid_at: Date | string }>(
      `SELECT status::text AS status, amount, paid_at
       FROM public.payments
       WHERE salon_id = $1 AND paid_at >= $2 AND paid_at <= $3${payMethodClause}`,
      payParams,
    ),
    query<{ amount: string; refunded_at: Date | string }>(
      `SELECT amount, refunded_at FROM public.refunds
       WHERE salon_id = $1 AND refunded_at >= $2 AND refunded_at <= $3`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{ amount: string; incurred_on: Date | string }>(
      `SELECT amount, incurred_on FROM public.expenses
       WHERE salon_id = $1 AND incurred_on >= $2 AND incurred_on <= $3`,
      [salonId, range.startDateParam, range.endDateParam],
    ),
    query<{ method: string; tx_count: string; total: string }>(
      `SELECT method::text AS method, COUNT(*)::text AS tx_count, COALESCE(SUM(amount),0)::text AS total
       FROM public.payments
       WHERE salon_id = $1 AND status = 'succeeded'
         AND paid_at >= $2 AND paid_at <= $3${payMethodClause}
       GROUP BY method
       ORDER BY SUM(amount) DESC`,
      payParams,
    ),
    query<{ category: string; tx_count: string; total: string }>(
      `SELECT COALESCE(c.name, 'Other') AS category,
              COUNT(*)::text AS tx_count,
              COALESCE(SUM(e.amount),0)::text AS total
       FROM public.expenses e
       LEFT JOIN public.expense_categories c ON c.id = e.category_id
       WHERE e.salon_id = $1 AND e.incurred_on >= $2 AND e.incurred_on <= $3
       GROUP BY COALESCE(c.name, 'Other')
       ORDER BY SUM(e.amount) DESC`,
      [salonId, range.startDateParam, range.endDateParam],
    ),
    query<{
      service_name: string;
      category_name: string;
      bookings_count: string;
      revenue: string;
    }>(
      `SELECT aps.service_name_snapshot AS service_name,
              COALESCE(sc.name, 'Other') AS category_name,
              COUNT(*)::text AS bookings_count,
              COALESCE(SUM(aps.price_snapshot), 0)::text AS revenue
       FROM public.appointment_services aps
       JOIN public.appointments a ON a.id = aps.appointment_id
       LEFT JOIN public.services s ON s.id = aps.service_id
       LEFT JOIN public.service_categories sc ON sc.id = s.category_id
       WHERE aps.salon_id = $1
         AND a.starts_at >= $2 AND a.starts_at <= $3
         AND a.status NOT IN ('cancelled', 'no_show')${svcExtraClause}
       GROUP BY aps.service_name_snapshot, COALESCE(sc.name, 'Other')
       ORDER BY SUM(aps.price_snapshot) DESC, COUNT(*) DESC
       LIMIT 15`,
      svcParams,
    ),
    query<{
      employee_id: string;
      employee_name: string;
      completed_count: string;
      total_count: string;
      revenue: string;
      commissions: string;
    }>(
      `SELECT e.id AS employee_id,
              e.full_name AS employee_name,
              COUNT(a.id) FILTER (WHERE a.status = 'completed')::text AS completed_count,
              COUNT(a.id) FILTER (WHERE a.status NOT IN ('cancelled', 'no_show'))::text AS total_count,
              COALESCE(SUM(a.booked_total) FILTER (WHERE a.status = 'completed'), 0)::text AS revenue,
              COALESCE(cm.comm_total, 0)::text AS commissions
       FROM public.employees e
       LEFT JOIN public.appointments a
         ON a.employee_id = e.id AND a.salon_id = e.salon_id
        AND a.starts_at >= $2 AND a.starts_at <= $3
       LEFT JOIN (
         SELECT employee_id, COALESCE(SUM(commission_amount), 0) AS comm_total
         FROM public.commissions
         WHERE salon_id = $1 AND created_at >= $2 AND created_at <= $3
         GROUP BY employee_id
       ) cm ON cm.employee_id = e.id
       WHERE e.salon_id = $1${empPerfClause}
       GROUP BY e.id, e.full_name, cm.comm_total
       ORDER BY revenue DESC, completed_count DESC, e.full_name ASC`,
      empPerfParams,
    ),
    query<{ new_count: string; returning_count: string }>(
      `WITH visits AS (
         SELECT c.id,
                c.created_at,
                EXISTS (
                  SELECT 1 FROM public.appointments prev
                  WHERE prev.customer_id = c.id AND prev.starts_at < $2
                    AND prev.status NOT IN ('cancelled', 'no_show')
                ) AS had_prior
         FROM public.customers c
         WHERE c.salon_id = $1
           AND (
             (c.created_at >= $2 AND c.created_at <= $3)
             OR EXISTS (
               SELECT 1 FROM public.appointments cur
               WHERE cur.customer_id = c.id AND cur.starts_at >= $2 AND cur.starts_at <= $3
             )
           )
       )
       SELECT COUNT(*) FILTER (WHERE NOT had_prior)::text AS new_count,
              COUNT(*) FILTER (WHERE had_prior)::text AS returning_count
       FROM visits`,
      [salonId, range.startIso, range.endIso],
    ),
    query<{ id: string; full_name: string }>(
      `SELECT id, full_name FROM public.employees WHERE salon_id = $1 ORDER BY full_name ASC`,
      [salonId],
    ),
    query<{ id: string; name: string }>(
      `SELECT id, name FROM public.service_categories WHERE salon_id = $1 ORDER BY sort_order ASC, name ASC`,
      [salonId],
    ),
  ]);

  const financial = computeFinancialMetrics({
    appointments: apptRes.rows.map((a) => ({
      status: a.status,
      booked_total: Number(a.booked_total),
    })),
    invoices: invRes.rows.map((i) => ({
      status: i.status,
      total_amount: Number(i.total_amount),
      amount_paid: Number(i.amount_paid),
      amount_refunded: Number(i.amount_refunded),
    })),
    payments: payRes.rows.map((p) => ({
      status: p.status,
      amount: Number(p.amount),
    })),
    refunds: refRes.rows.map((r) => ({ amount: Number(r.amount) })),
    expenses: expRes.rows.map((e) => ({ amount: Number(e.amount) })),
  });

  // Appointment status breakdown
  const statusMap = new Map<string, number>();
  let completedAppointments = 0;
  let cancelledAppointments = 0;
  let noShowAppointments = 0;
  for (const a of apptRes.rows) {
    statusMap.set(a.status, (statusMap.get(a.status) ?? 0) + 1);
    if (a.status === "completed") completedAppointments++;
    if (a.status === "cancelled") cancelledAppointments++;
    if (a.status === "no_show") noShowAppointments++;
  }
  const totalAppointments = apptRes.rows.length;

  // Daily trend map
  const dayMap = new Map<
    string,
    { booked: number; collected: number; refunds: number; expenses: number }
  >();
  const touch = (day: string) => {
    const existing = dayMap.get(day);
    if (existing) return existing;
    const next = { booked: 0, collected: 0, refunds: 0, expenses: 0 };
    dayMap.set(day, next);
    return next;
  };
  for (const a of apptRes.rows) {
    if (a.status === "cancelled" || a.status === "no_show") continue;
    touch(new Date(a.starts_at).toISOString().slice(0, 10)).booked += Number(
      a.booked_total,
    );
  }
  for (const p of payRes.rows) {
    if (p.status !== "succeeded") continue;
    touch(new Date(p.paid_at).toISOString().slice(0, 10)).collected += Number(
      p.amount,
    );
  }
  for (const r of refRes.rows) {
    touch(new Date(r.refunded_at).toISOString().slice(0, 10)).refunds += Number(
      r.amount,
    );
  }
  for (const e of expRes.rows) {
    touch(new Date(e.incurred_on).toISOString().slice(0, 10)).expenses += Number(
      e.amount,
    );
  }

  const dailyRows = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, val]) => ({
      day,
      booked: roundMoney(val.booked),
      collected: roundMoney(val.collected),
      refunds: roundMoney(val.refunds),
      expenses: roundMoney(val.expenses),
      operatingProfit: roundMoney(val.collected - val.refunds - val.expenses),
    }));

  const payTotal = methodRes.rows.reduce((s, r) => s + Number(r.total), 0);
  const expTotal = expCatRes.rows.reduce((s, r) => s + Number(r.total), 0);
  const svcTotal = svcRes.rows.reduce((s, r) => s + Number(r.revenue), 0);

  const avgTicket =
    completedAppointments > 0
      ? roundMoney(financial.collectedRevenue / completedAppointments)
      : financial.invoicedRevenue > 0 && invRes.rows.length > 0
        ? roundMoney(financial.invoicedRevenue / invRes.rows.length)
        : 0;

  return {
    summary: {
      ...financial,
      profitMarginPct: pct(financial.operatingProfit, financial.collectedRevenue),
      avgTicket,
      totalAppointments,
      completedAppointments,
      cancelledAppointments,
      noShowAppointments,
      cancellationRatePct: pct(
        cancelledAppointments + noShowAppointments,
        totalAppointments,
      ),
      newCustomers: Number(custRes.rows[0]?.new_count ?? 0),
      returningCustomers: Number(custRes.rows[0]?.returning_count ?? 0),
    },
    paymentReconciliation: methodRes.rows.map((r) => {
      const total = roundMoney(Number(r.total));
      return {
        method: r.method,
        txCount: Number(r.tx_count),
        total,
        sharePct: pct(total, payTotal),
      };
    }),
    expenseByCategory: expCatRes.rows.map((r) => {
      const total = roundMoney(Number(r.total));
      return {
        category: r.category,
        txCount: Number(r.tx_count),
        total,
        sharePct: pct(total, expTotal),
      };
    }),
    appointmentBreakdown: Array.from(statusMap.entries()).map(
      ([status, count]) => ({ status, count }),
    ),
    topServices: svcRes.rows.map((r) => {
      const revenue = roundMoney(Number(r.revenue));
      return {
        serviceName: r.service_name,
        categoryName: r.category_name,
        bookingsCount: Number(r.bookings_count),
        revenue,
        sharePct: pct(revenue, svcTotal),
      };
    }),
    employeePerformance: empPerfRes.rows.map((r) => {
      const completedCount = Number(r.completed_count);
      const revenue = roundMoney(Number(r.revenue));
      return {
        employeeId: r.employee_id,
        employeeName: r.employee_name,
        completedCount,
        totalCount: Number(r.total_count),
        revenue,
        avgTicket: completedCount > 0 ? roundMoney(revenue / completedCount) : 0,
        commissions: roundMoney(Number(r.commissions)),
      };
    }),
    dailyRows,
    filterOptions: {
      employees: empListRes.rows.map((e) => ({
        id: e.id,
        fullName: e.full_name,
      })),
      categories: catListRes.rows,
    },
  };
}
