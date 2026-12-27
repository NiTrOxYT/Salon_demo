import { query } from "@/lib/db/pool";
import { roundMoney } from "@/lib/formatting/currency";
import type { ResolvedDateRange } from "@/lib/formatting/dates";
import { computeFinancialMetrics } from "@/features/dashboard/services/dashboard-math";

export interface FinancialReportData {
  summary: {
    bookedRevenue: number;
    invoicedRevenue: number;
    collectedRevenue: number;
    refundsTotal: number;
    outstandingBalances: number;
    expensesTotal: number;
    operatingProfit: number;
  };
  paymentReconciliation: Array<{
    method: string;
    txCount: number;
    total: number;
  }>;
  expenseByCategory: Array<{
    category: string;
    total: number;
  }>;
  dailyRows: Array<{
    day: string;
    collected: number;
    refunds: number;
    expenses: number;
    operatingProfit: number;
  }>;
}

export async function getFinancialReport(
  salonId: string,
  range: ResolvedDateRange,
): Promise<FinancialReportData> {
  const [apptRes, invRes, payRes, refRes, expRes, methodRes, expCatRes] =
    await Promise.all([
      query<{ status: string; booked_total: string }>(
        `SELECT status, booked_total FROM public.appointments
         WHERE salon_id = $1 AND starts_at >= $2 AND starts_at <= $3`,
        [salonId, range.startIso, range.endIso],
      ),
      query<{ status: string; total_amount: string; amount_paid: string; amount_refunded: string }>(
        `SELECT status, total_amount, amount_paid, amount_refunded
         FROM public.invoices
         WHERE salon_id = $1 AND created_at >= $2 AND created_at <= $3`,
        [salonId, range.startIso, range.endIso],
      ),
      query<{ status: string; amount: string; paid_at: Date | string }>(
        `SELECT status, amount, paid_at FROM public.payments
         WHERE salon_id = $1 AND paid_at >= $2 AND paid_at <= $3`,
        [salonId, range.startIso, range.endIso],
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
        `SELECT method, COUNT(*)::text AS tx_count, COALESCE(SUM(amount),0)::text AS total
         FROM public.payments
         WHERE salon_id = $1 AND status = 'succeeded'
           AND paid_at >= $2 AND paid_at <= $3
         GROUP BY method
         ORDER BY SUM(amount) DESC`,
        [salonId, range.startIso, range.endIso],
      ),
      query<{ category: string; total: string }>(
        `SELECT COALESCE(c.name, 'Other') AS category, COALESCE(SUM(e.amount),0)::text AS total
         FROM public.expenses e
         LEFT JOIN public.expense_categories c ON c.id = e.category_id
         WHERE e.salon_id = $1 AND e.incurred_on >= $2 AND e.incurred_on <= $3
         GROUP BY COALESCE(c.name, 'Other')
         ORDER BY SUM(e.amount) DESC`,
        [salonId, range.startDateParam, range.endDateParam],
      ),
    ]);

  const summary = computeFinancialMetrics({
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

  const dayMap = new Map<string, { collected: number; refunds: number; expenses: number }>();
  const touch = (day: string) => {
    const existing = dayMap.get(day);
    if (existing) return existing;
    const next = { collected: 0, refunds: 0, expenses: 0 };
    dayMap.set(day, next);
    return next;
  };

  for (const p of payRes.rows) {
    if (p.status !== "succeeded") continue;
    touch(new Date(p.paid_at).toISOString().slice(0, 10)).collected += Number(p.amount);
  }
  for (const r of refRes.rows) {
    touch(new Date(r.refunded_at).toISOString().slice(0, 10)).refunds += Number(r.amount);
  }
  for (const e of expRes.rows) {
    touch(new Date(e.incurred_on).toISOString().slice(0, 10)).expenses += Number(e.amount);
  }

  const dailyRows = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, val]) => ({
      day,
      collected: roundMoney(val.collected),
      refunds: roundMoney(val.refunds),
      expenses: roundMoney(val.expenses),
      operatingProfit: roundMoney(val.collected - val.refunds - val.expenses),
    }));

  return {
    summary,
    paymentReconciliation: methodRes.rows.map((r) => ({
      method: r.method,
      txCount: Number(r.tx_count),
      total: roundMoney(Number(r.total)),
    })),
    expenseByCategory: expCatRes.rows.map((r) => ({
      category: r.category,
      total: roundMoney(Number(r.total)),
    })),
    dailyRows,
  };
}
