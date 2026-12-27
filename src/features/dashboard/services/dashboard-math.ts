import { roundMoney } from "@/lib/formatting/currency";

export interface FinancialAggregateInput {
  appointments: ReadonlyArray<{
    status: string;
    booked_total: number;
  }>;
  invoices: ReadonlyArray<{
    status: string;
    total_amount: number;
    amount_paid: number;
    amount_refunded: number;
  }>;
  payments: ReadonlyArray<{
    status: string;
    amount: number;
  }>;
  refunds: ReadonlyArray<{
    amount: number;
  }>;
  expenses: ReadonlyArray<{
    amount: number;
  }>;
}

export interface FinancialAggregateOutput {
  bookedRevenue: number;
  invoicedRevenue: number;
  collectedRevenue: number;
  refundsTotal: number;
  outstandingBalances: number;
  expensesTotal: number;
  operatingProfit: number;
}

/**
 * Pure financial aggregation enforcing strict separation of:
 * booked revenue, invoiced revenue, collected revenue, refunds,
 * outstanding balances, expenses, and operating profit.
 */
export function computeFinancialMetrics(
  input: FinancialAggregateInput,
): FinancialAggregateOutput {
  const bookedRevenue = roundMoney(
    input.appointments
      .filter((a) => a.status !== "cancelled" && a.status !== "no_show")
      .reduce((sum, a) => sum + Number(a.booked_total || 0), 0),
  );

  const activeInvoices = input.invoices.filter((i) => i.status !== "void" && i.status !== "draft");

  const invoicedRevenue = roundMoney(
    activeInvoices.reduce((sum, i) => sum + Number(i.total_amount || 0), 0),
  );

  const collectedRevenue = roundMoney(
    input.payments
      .filter((p) => p.status === "succeeded")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0),
  );

  const refundsTotal = roundMoney(
    input.refunds.reduce((sum, r) => sum + Number(r.amount || 0), 0),
  );

  const outstandingBalances = roundMoney(
    activeInvoices.reduce((sum, i) => {
      const balance =
        Number(i.total_amount || 0) -
        Number(i.amount_paid || 0);
      return sum + (balance > 0 ? balance : 0);
    }, 0),
  );

  const expensesTotal = roundMoney(
    input.expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
  );

  // Operating profit = net collected revenue (collected minus refunds) minus recorded expenses
  const operatingProfit = roundMoney(
    collectedRevenue - refundsTotal - expensesTotal,
  );

  return {
    bookedRevenue,
    invoicedRevenue,
    collectedRevenue,
    refundsTotal,
    outstandingBalances,
    expensesTotal,
    operatingProfit,
  };
}
