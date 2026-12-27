import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeFinancialMetrics } from "../../src/features/dashboard/services/dashboard-math";
import {
  calculateTaxAmount,
  formatDuration,
  roundMoney,
} from "../../src/lib/formatting/currency";
import { resolveDateRange } from "../../src/lib/formatting/dates";

describe("Financial aggregation & formatting", () => {
  it("separates booked, invoiced, collected, refunds, outstanding, and operating profit", () => {
    const result = computeFinancialMetrics({
      appointments: [
        { status: "completed", booked_total: 2000 },
        { status: "booked", booked_total: 1500 },
        { status: "cancelled", booked_total: 900 },
        { status: "no_show", booked_total: 500 },
      ],
      invoices: [
        { status: "paid", total_amount: 2360, amount_paid: 2360, amount_refunded: 0 },
        { status: "partially_paid", total_amount: 1000, amount_paid: 400, amount_refunded: 0 },
        { status: "draft", total_amount: 5000, amount_paid: 0, amount_refunded: 0 },
        { status: "void", total_amount: 800, amount_paid: 0, amount_refunded: 0 },
      ],
      payments: [
        { status: "succeeded", amount: 2360 },
        { status: "succeeded", amount: 400 },
        { status: "failed", amount: 999 },
      ],
      refunds: [{ amount: 200 }],
      expenses: [{ amount: 500 }, { amount: 260 }],
    });

    assert.equal(result.bookedRevenue, 3500);
    assert.equal(result.invoicedRevenue, 3360);
    assert.equal(result.collectedRevenue, 2760);
    assert.equal(result.refundsTotal, 200);
    assert.equal(result.outstandingBalances, 600);
    assert.equal(result.expensesTotal, 760);
    // 2760 - 200 - 760 = 1800
    assert.equal(result.operatingProfit, 1800);
  });

  it("rounds money and calculates GST accurately", () => {
    assert.equal(roundMoney(100.1 + 200.2), 300.3);
    assert.equal(calculateTaxAmount(1000, 18), 180);
    assert.equal(calculateTaxAmount(0, 18), 0);
  });

  it("formats durations clearly", () => {
    assert.equal(formatDuration(30), "30 min");
    assert.equal(formatDuration(60), "1 hr");
    assert.equal(formatDuration(90), "1 hr 30 min");
    assert.equal(formatDuration(120), "2 hrs");
  });

  it("resolves custom date ranges even when reversed", () => {
    const range = resolveDateRange("custom", "2026-12-20", "2026-12-10");
    assert.equal(range.preset, "custom");
    assert.equal(range.startDateParam, "2026-12-10");
    assert.equal(range.endDateParam, "2026-12-20");
  });
});
