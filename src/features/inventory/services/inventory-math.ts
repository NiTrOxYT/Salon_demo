import { roundMoney } from "@/lib/formatting/currency";
import type { ProductRecord, StockMovementType } from "../types/inventory.types";

const INBOUND_TYPES = new Set<StockMovementType>([
  "purchase",
  "adjustment_in",
  "return_in",
]);

/**
 * Converts a positive quantity + movement type into a signed ledger delta.
 */
export function resolveQuantityDelta(
  movementType: StockMovementType,
  quantity: number,
): number {
  const absQty = Math.abs(Number(quantity));
  return INBOUND_TYPES.has(movementType) ? absQty : -absQty;
}

export function computeInventoryValuation(
  products: ReadonlyArray<Pick<ProductRecord, "current_stock" | "cost_price" | "sale_price" | "low_stock_threshold" | "is_active">>,
): {
  costValue: number;
  retailValue: number;
  lowStockCount: number;
} {
  let costValue = 0;
  let retailValue = 0;
  let lowStockCount = 0;

  for (const p of products) {
    if (!p.is_active) continue;
    const qty = Math.max(0, Number(p.current_stock));
    costValue += qty * Number(p.cost_price);
    retailValue += qty * Number(p.sale_price);
    if (Number(p.current_stock) <= Number(p.low_stock_threshold)) {
      lowStockCount += 1;
    }
  }

  return {
    costValue: roundMoney(costValue),
    retailValue: roundMoney(retailValue),
    lowStockCount,
  };
}
