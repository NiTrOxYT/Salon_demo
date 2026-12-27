import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateCommissionAmount,
  calculateInvoiceTotals,
  formatInvoiceNumber,
  resolveInvoiceStatus,
} from "../../src/features/billing/services/billing-math";

describe("Billing math & commissions", () => {
  it("calculates line totals, discounts, GST, and grand total accurately", () => {
    const totals = calculateInvoiceTotals(
      [
        { quantity: 1, unit_price: 1800, discount_amount: 0 },
        { quantity: 2, unit_price: 500, discount_amount: 100 },
      ],
      200,
      18,
    );
    assert.deepEqual(totals.lineTotals, [1800, 900]);
    assert.equal(totals.subtotal, 2700);
    assert.equal(totals.discount, 200);
    assert.equal(totals.taxableAmount, 2500);
    assert.equal(totals.taxAmount, 450);
    assert.equal(totals.totalAmount, 2950);
  });

  it("clamps discount so taxable amount never goes negative", () => {
    const totals = calculateInvoiceTotals(
      [{ quantity: 1, unit_price: 500 }],
      999,
      18,
    );
    assert.equal(totals.taxableAmount, 0);
    assert.equal(totals.taxAmount, 0);
    assert.equal(totals.totalAmount, 0);
  });

  it("resolves invoice payment and refund statuses cleanly", () => {
    assert.equal(resolveInvoiceStatus(1000, 0, 0), "issued");
    assert.equal(resolveInvoiceStatus(1000, 400, 0), "partially_paid");
    assert.equal(resolveInvoiceStatus(1000, 1000, 0), "paid");
    assert.equal(resolveInvoiceStatus(1000, 1000, 1000), "refunded");
  });

  it("formats padded invoice numbers", () => {
    assert.equal(formatInvoiceNumber("aa-inv", 1001), "AA-INV-1001");
    assert.equal(formatInvoiceNumber("INV", 7), "INV-0007");
  });

  it("computes commissions separately from fixed salaries", () => {
    assert.deepEqual(
      calculateCommissionAmount(2000, "fixed_salary", 20, null),
      { pct: 0, amount: 0 },
    );
    assert.deepEqual(
      calculateCommissionAmount(2000, "percentage_commission", 15, null),
      { pct: 15, amount: 300 },
    );
    assert.deepEqual(
      calculateCommissionAmount(2000, "salary_plus_commission", 10, 25),
      { pct: 25, amount: 500 },
    );
  });
});
