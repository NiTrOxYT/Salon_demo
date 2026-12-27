import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeInventoryValuation,
  resolveQuantityDelta,
} from "../../src/features/inventory/services/inventory-math";

describe("Inventory stock movement ledger & valuation", () => {
  it("maps inbound and outbound movement types to signed deltas", () => {
    assert.equal(resolveQuantityDelta("purchase", 10), 10);
    assert.equal(resolveQuantityDelta("adjustment_in", 3), 3);
    assert.equal(resolveQuantityDelta("return_in", 2), 2);
    assert.equal(resolveQuantityDelta("retail_sale", 4), -4);
    assert.equal(resolveQuantityDelta("service_consumption", 1.5), -1.5);
    assert.equal(resolveQuantityDelta("expired", 2), -2);
    assert.equal(resolveQuantityDelta("adjustment_out", 5), -5);
  });

  it("computes cost valuation, retail potential, and low-stock count", () => {
    const val = computeInventoryValuation([
      { current_stock: 10, cost_price: 200, sale_price: 450, low_stock_threshold: 5, is_active: true },
      { current_stock: 2, cost_price: 500, sale_price: 900, low_stock_threshold: 3, is_active: true },
      { current_stock: 100, cost_price: 999, sale_price: 999, low_stock_threshold: 5, is_active: false },
    ]);
    assert.equal(val.costValue, 3000);
    assert.equal(val.retailValue, 6300);
    assert.equal(val.lowStockCount, 1);
  });
});
