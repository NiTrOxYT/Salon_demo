import { format } from "date-fns";
import { query } from "@/lib/db/pool";
import { formatCurrency, roundMoney } from "@/lib/formatting/currency";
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
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

function deltaPct(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${suffix}`;
}

function safeTimezone(tz?: string): string {
  const candidate = (tz || "").trim() || "Asia/Kolkata";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return "Asia/Kolkata";
  }
}

export async function getFinancialReport(
  salonId: string,
  range: ResolvedDateRange,
  filters: ReportFilters = {},
  timezone = "Asia/Kolkata",
): Promise<FinancialReportData> {
  const tz = safeTimezone(timezone);
  const employeeId = filters.employeeId && UUID_RE.test(filters.employeeId)
    ? filters.employeeId
    : undefined;
  const categoryId = filters.categoryId && UUID_RE.test(filters.categoryId)
    ? filters.categoryId
    : undefined;
  const paymentMethod = filters.paymentMethod && VALID_METHODS.has(filters.paymentMethod)
    ? filters.paymentMethod
    : undefined;

  const spanMs = Math.max(86_400_000, range.end.getTime() - range.start.getTime() + 1);
  const prevEnd = new Date(range.start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - spanMs + 1);
  const prevStartIso = prevStart.toISOString();
  const prevEndIso = prevEnd.toISOString();
  const prevStartDateParam = format(prevStart, "yyyy-MM-dd");
  const prevEndDateParam = format(prevEnd, "yyyy-MM-dd");
  const prevLabel = `${format(prevStart, "dd MMM")} – ${format(prevEnd, "dd MMM")}`;

  const apptParams: unknown[] = [salonId, range.startIso, range.endIso];
  let apptEmpClause = "";
  if (employeeId) {
    apptParams.push(employeeId);
    apptEmpClause = ` AND employee_id = $${apptParams.length}`;
  }

  const prevApptParams: unknown[] = [salonId, prevStartIso, prevEndIso];
  let prevApptEmpClause = "";
  if (employeeId) {
    prevApptParams.push(employeeId);
    prevApptEmpClause = ` AND employee_id = $${prevApptParams.length}`;
  }

  const payParams: unknown[] = [salonId, range.startIso, range.endIso];
  let payMethodClause = "";
  if (paymentMethod) {
    payParams.push(paymentMethod);
    payMethodClause = ` AND method::text = $${payParams.length}`;
  }

  const prevPayParams: unknown[] = [salonId, prevStartIso, prevEndIso];
  let prevPayMethodClause = "";
  if (paymentMethod) {
    prevPayParams.push(paymentMethod);
    prevPayMethodClause = ` AND method::text = $${prevPayParams.length}`;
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

  const demandParams: unknown[] = [salonId, range.startIso, range.endIso, tz];
  let demandEmpClause = "";
  if (employeeId) {
    demandParams.push(employeeId);
    demandEmpClause = ` AND employee_id = $${demandParams.length}`;
  }

  const empPerfParams: unknown[] = [salonId, range.startIso, range.endIso];
  let empPerfClause = "";
  if (employeeId) {
    empPerfParams.push(employeeId);
    empPerfClause = ` AND e.id = $${empPerfParams.length}`;
  }

  const topCustParams: unknown[] = [salonId, range.startIso, range.endIso];
  let topCustEmpClause = "";
  if (employeeId) {
    topCustParams.push(employeeId);
    topCustEmpClause = ` AND a.employee_id = $${topCustParams.length}`;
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
    catBreakdownRes,
    empPerfRes,
    custRes,
    topCustRes,
    hourlyRes,
    weekdayRes,
    prevApptRes,
    prevPayRes,
    prevRefRes,
    prevExpRes,
    empListRes,
    catListRes,
    salonCurrRes,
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
      category_name: string;
      bookings_count: string;
      revenue: string;
    }>(
      `SELECT COALESCE(sc.name, 'Other') AS category_name,
              COUNT(*)::text AS bookings_count,
              COALESCE(SUM(aps.price_snapshot), 0)::text AS revenue
       FROM public.appointment_services aps
       JOIN public.appointments a ON a.id = aps.appointment_id
       LEFT JOIN public.services s ON s.id = aps.service_id
       LEFT JOIN public.service_categories sc ON sc.id = s.category_id
       WHERE aps.salon_id = $1
         AND a.starts_at >= $2 AND a.starts_at <= $3
         AND a.status NOT IN ('cancelled', 'no_show')${svcExtraClause}
       GROUP BY COALESCE(sc.name, 'Other')
       ORDER BY SUM(aps.price_snapshot) DESC, COUNT(*) DESC`,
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
    query<{
      customer_id: string;
      customer_name: string;
      phone: string | null;
      visits_count: string;
      total_spent: string;
      last_visit: Date | string;
    }>(
      `SELECT c.id AS customer_id,
              c.full_name AS customer_name,
              c.phone,
              COUNT(a.id)::text AS visits_count,
              COALESCE(SUM(a.booked_total), 0)::text AS total_spent,
              MAX(a.starts_at) AS last_visit
       FROM public.appointments a
       JOIN public.customers c ON c.id = a.customer_id
       WHERE a.salon_id = $1
         AND a.starts_at >= $2 AND a.starts_at <= $3
         AND a.status NOT IN ('cancelled', 'no_show')${topCustEmpClause}
       GROUP BY c.id, c.full_name, c.phone
       ORDER BY SUM(a.booked_total) DESC, COUNT(a.id) DESC
       LIMIT 10`,
      topCustParams,
    ),
    query<{ hour: number; bookings: string; revenue: string }>(
      `SELECT EXTRACT(HOUR FROM (starts_at AT TIME ZONE $4))::int AS hour,
              COUNT(*)::text AS bookings,
              COALESCE(SUM(booked_total), 0)::text AS revenue
       FROM public.appointments
       WHERE salon_id = $1
         AND starts_at >= $2 AND starts_at <= $3
         AND status NOT IN ('cancelled', 'no_show')${demandEmpClause}
       GROUP BY 1
       ORDER BY 1 ASC`,
      demandParams,
    ),
    query<{ dow: number; bookings: string; revenue: string }>(
      `SELECT EXTRACT(DOW FROM (starts_at AT TIME ZONE $4))::int AS dow,
              COUNT(*)::text AS bookings,
              COALESCE(SUM(booked_total), 0)::text AS revenue
       FROM public.appointments
       WHERE salon_id = $1
         AND starts_at >= $2 AND starts_at <= $3
         AND status NOT IN ('cancelled', 'no_show')${demandEmpClause}
       GROUP BY 1
       ORDER BY 1 ASC`,
      demandParams,
    ),
    query<{
      total_count: string;
      completed_count: string;
      booked_total: string;
    }>(
      `SELECT COUNT(*)::text AS total_count,
              COUNT(*) FILTER (WHERE status = 'completed')::text AS completed_count,
              COALESCE(SUM(booked_total) FILTER (WHERE status NOT IN ('cancelled', 'no_show')), 0)::text AS booked_total
       FROM public.appointments
       WHERE salon_id = $1 AND starts_at >= $2 AND starts_at <= $3${prevApptEmpClause}`,
      prevApptParams,
    ),
    query<{ total: string }>(
      `SELECT COALESCE(SUM(amount), 0)::text AS total
       FROM public.payments
       WHERE salon_id = $1 AND status = 'succeeded'
         AND paid_at >= $2 AND paid_at <= $3${prevPayMethodClause}`,
      prevPayParams,
    ),
    query<{ total: string }>(
      `SELECT COALESCE(SUM(amount), 0)::text AS total
       FROM public.refunds
       WHERE salon_id = $1 AND refunded_at >= $2 AND refunded_at <= $3`,
      [salonId, prevStartIso, prevEndIso],
    ),
    query<{ total: string }>(
      `SELECT COALESCE(SUM(amount), 0)::text AS total
       FROM public.expenses
       WHERE salon_id = $1 AND incurred_on >= $2 AND incurred_on <= $3`,
      [salonId, prevStartDateParam, prevEndDateParam],
    ),
    query<{ id: string; full_name: string }>(
      `SELECT id, full_name FROM public.employees WHERE salon_id = $1 ORDER BY full_name ASC`,
      [salonId],
    ),
    query<{ id: string; name: string }>(
      `SELECT id, name FROM public.service_categories WHERE salon_id = $1 ORDER BY sort_order ASC, name ASC`,
      [salonId],
    ),
    query<{ currency_code: string }>(
      `SELECT currency_code FROM public.salons WHERE id = $1 LIMIT 1`,
      [salonId],
    ),
  ]);

  const currencyCode = salonCurrRes.rows[0]?.currency_code ?? "INR";
  const fmtMoney = (v: number) => formatCurrency(v, currencyCode);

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

  // Appointment status breakdown + lost revenue from cancellations/no-shows
  const statusMap = new Map<string, number>();
  let completedAppointments = 0;
  let cancelledAppointments = 0;
  let noShowAppointments = 0;
  let lostRevenueRaw = 0;
  for (const a of apptRes.rows) {
    statusMap.set(a.status, (statusMap.get(a.status) ?? 0) + 1);
    if (a.status === "completed") completedAppointments++;
    if (a.status === "cancelled") {
      cancelledAppointments++;
      lostRevenueRaw += Number(a.booked_total);
    }
    if (a.status === "no_show") {
      noShowAppointments++;
      lostRevenueRaw += Number(a.booked_total);
    }
  }
  const totalAppointments = apptRes.rows.length;
  const lostRevenue = roundMoney(lostRevenueRaw);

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
  const catTotal = catBreakdownRes.rows.reduce((s, r) => s + Number(r.revenue), 0);

  const avgTicket =
    completedAppointments > 0
      ? roundMoney(financial.collectedRevenue / completedAppointments)
      : financial.invoicedRevenue > 0 && invRes.rows.length > 0
        ? roundMoney(financial.invoicedRevenue / invRes.rows.length)
        : 0;

  // Previous period comparison
  const prevCollectedRevenue = roundMoney(Number(prevPayRes.rows[0]?.total ?? 0));
  const prevRefunds = roundMoney(Number(prevRefRes.rows[0]?.total ?? 0));
  const prevExpenses = roundMoney(Number(prevExpRes.rows[0]?.total ?? 0));
  const prevOperatingProfit = roundMoney(prevCollectedRevenue - prevRefunds - prevExpenses);
  const prevBookedRevenue = roundMoney(Number(prevApptRes.rows[0]?.booked_total ?? 0));
  const prevTotalAppointments = Number(prevApptRes.rows[0]?.total_count ?? 0);
  const prevCompleted = Number(prevApptRes.rows[0]?.completed_count ?? 0);
  const prevAvgTicket =
    prevCompleted > 0 ? roundMoney(prevCollectedRevenue / prevCompleted) : 0;

  const comparison = {
    prevLabel,
    prevCollectedRevenue,
    prevBookedRevenue,
    prevOperatingProfit,
    prevAvgTicket,
    prevTotalAppointments,
    collectedDeltaPct: deltaPct(financial.collectedRevenue, prevCollectedRevenue),
    bookedDeltaPct: deltaPct(financial.bookedRevenue, prevBookedRevenue),
    profitDeltaPct: deltaPct(financial.operatingProfit, prevOperatingProfit),
    avgTicketDeltaPct: deltaPct(avgTicket, prevAvgTicket),
    appointmentsDeltaPct: deltaPct(totalAppointments, prevTotalAppointments),
  };

  // Hourly & weekday demand
  const hourlyDemand = hourlyRes.rows.map((r) => ({
    hour: Number(r.hour),
    label: formatHourLabel(Number(r.hour)),
    bookings: Number(r.bookings),
    revenue: roundMoney(Number(r.revenue)),
  }));

  const weekdayMap = new Map<number, { bookings: number; revenue: number }>();
  for (const r of weekdayRes.rows) {
    weekdayMap.set(Number(r.dow), {
      bookings: Number(r.bookings),
      revenue: roundMoney(Number(r.revenue)),
    });
  }
  // Order Mon..Sun for natural salon week reading
  const weekOrder = [1, 2, 3, 4, 5, 6, 0];
  const weekdayDemand = weekOrder.map((dow) => ({
    dow,
    label: WEEKDAY_LABELS[dow] ?? "Sun",
    bookings: weekdayMap.get(dow)?.bookings ?? 0,
    revenue: weekdayMap.get(dow)?.revenue ?? 0,
  }));

  const paymentReconciliation = methodRes.rows.map((r) => {
    const total = roundMoney(Number(r.total));
    return {
      method: r.method,
      txCount: Number(r.tx_count),
      total,
      sharePct: pct(total, payTotal),
    };
  });

  const topServices = svcRes.rows.map((r) => {
    const revenue = roundMoney(Number(r.revenue));
    return {
      serviceName: r.service_name,
      categoryName: r.category_name,
      bookingsCount: Number(r.bookings_count),
      revenue,
      sharePct: pct(revenue, svcTotal),
    };
  });

  const categoryBreakdown = catBreakdownRes.rows.map((r) => {
    const revenue = roundMoney(Number(r.revenue));
    const bookingsCount = Number(r.bookings_count);
    return {
      categoryName: r.category_name,
      bookingsCount,
      revenue,
      avgPrice: bookingsCount > 0 ? roundMoney(revenue / bookingsCount) : 0,
      sharePct: pct(revenue, catTotal),
    };
  });

  const employeePerformance = empPerfRes.rows.map((r) => {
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
  });

  const topCustomers = topCustRes.rows.map((r) => {
    const totalSpent = roundMoney(Number(r.total_spent));
    const visitsCount = Number(r.visits_count);
    return {
      customerId: r.customer_id,
      customerName: r.customer_name,
      phone: r.phone,
      visitsCount,
      totalSpent,
      avgSpend: visitsCount > 0 ? roundMoney(totalSpent / visitsCount) : 0,
      lastVisit: new Date(r.last_visit).toISOString().slice(0, 10),
    };
  });

  const newCustomers = Number(custRes.rows[0]?.new_count ?? 0);
  const returningCustomers = Number(custRes.rows[0]?.returning_count ?? 0);

  // Analytical discovery insights derived strictly from real database rows
  const insights: FinancialReportData["insights"] = [];
  const topService = topServices[0];
  if (topService) {
    insights.push({
      id: "top-service",
      title: `Top service: ${topService.serviceName}`,
      detail: `${fmtMoney(topService.revenue)} across ${topService.bookingsCount} booking${topService.bookingsCount === 1 ? "" : "s"} (${topService.sharePct}% of service revenue).`,
      tone: "accent",
    });
  }

  const peakHour = hourlyDemand.reduce<typeof hourlyDemand[number] | null>(
    (best, row) => (!best || row.bookings > best.bookings ? row : best),
    null,
  );
  const peakDay = weekdayDemand.reduce<typeof weekdayDemand[number] | null>(
    (best, row) => (!best || row.bookings > best.bookings ? row : best),
    null,
  );
  if (peakDay && peakDay.bookings > 0) {
    const hourPart = peakHour && peakHour.bookings > 0 ? ` around ${peakHour.label}` : "";
    insights.push({
      id: "peak-demand",
      title: `Busiest slot: ${peakDay.label}${hourPart}`,
      detail: `${peakDay.bookings} active booking${peakDay.bookings === 1 ? "" : "s"} on ${peakDay.label} (${fmtMoney(peakDay.revenue)} booked value).`,
      tone: "neutral",
    });
  }

  const topStylist = employeePerformance.find((e) => e.revenue > 0);
  if (topStylist) {
    insights.push({
      id: "top-stylist",
      title: `Highest output: ${topStylist.employeeName}`,
      detail: `${fmtMoney(topStylist.revenue)} completed across ${topStylist.completedCount} visit${topStylist.completedCount === 1 ? "" : "s"} (avg ticket ${fmtMoney(topStylist.avgTicket)}).`,
      tone: "neutral",
    });
  }

  const totalGuests = newCustomers + returningCustomers;
  if (totalGuests > 0) {
    const repeatPct = pct(returningCustomers, totalGuests);
    insights.push({
      id: "retention",
      title: `${repeatPct}% returning guests`,
      detail: `${returningCustomers} repeat vs ${newCustomers} new guest${newCustomers === 1 ? "" : "s"} active in this period.`,
      tone: repeatPct >= 40 ? "accent" : "neutral",
    });
  }

  if (lostRevenue > 0) {
    const lostCount = cancelledAppointments + noShowAppointments;
    insights.push({
      id: "lost-revenue",
      title: `${fmtMoney(lostRevenue)} lost to drops`,
      detail: `${lostCount} cancelled or no-show visit${lostCount === 1 ? "" : "s"} (${pct(lostCount, totalAppointments)}% of bookings).`,
      tone: "warning",
    });
  } else if (financial.outstandingBalances > 0) {
    insights.push({
      id: "outstanding",
      title: `${fmtMoney(financial.outstandingBalances)} awaiting collection`,
      detail: "Open issued invoices still carry an unpaid balance.",
      tone: "warning",
    });
  }

  const dominantPayment = paymentReconciliation[0];
  if (dominantPayment && insights.length < 6) {
    insights.push({
      id: "payment-leader",
      title: `${dominantPayment.method.replace("_", " ").toUpperCase()} leads collections`,
      detail: `${dominantPayment.sharePct}% of collected revenue (${dominantPayment.txCount} transaction${dominantPayment.txCount === 1 ? "" : "s"}).`,
      tone: "neutral",
    });
  }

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
      newCustomers,
      returningCustomers,
    },
    paymentReconciliation,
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
    topServices,
    categoryBreakdown,
    employeePerformance,
    topCustomers,
    hourlyDemand,
    weekdayDemand,
    dailyRows,
    comparison,
    lostRevenue,
    insights,
    filterOptions: {
      employees: empListRes.rows.map((e) => ({
        id: e.id,
        fullName: e.full_name,
      })),
      categories: catListRes.rows,
    },
  };
}
