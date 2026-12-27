import { roundMoney } from "@/lib/formatting/currency";
import type { InvoiceStatus } from "@/types/database.types";

export interface InvoiceLineInput {
  quantity: number;
  unit_price: number;
  discount_amount?: number;
}

export interface InvoiceTotals {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
  lineTotals: number[];
}

export function calculateInvoiceTotals(
  items: ReadonlyArray<InvoiceLineInput>,
  invoiceDiscount: number,
  taxRatePct: number,
): InvoiceTotals {
  const lineTotals = items.map((item) => {
    const gross = Number(item.quantity) * Number(item.unit_price);
    const lineDisc = Math.min(gross, Math.max(0, Number(item.discount_amount ?? 0)));
    return roundMoney(gross - lineDisc);
  });

  const subtotal = roundMoney(lineTotals.reduce((s, v) => s + v, 0));
  const discount = roundMoney(Math.min(subtotal, Math.max(0, Number(invoiceDiscount || 0))));
  const taxableAmount = roundMoney(Math.max(0, subtotal - discount));
  const clampedTaxRate = Math.min(100, Math.max(0, Number(taxRatePct || 0)));
  const taxAmount = roundMoney((taxableAmount * clampedTaxRate) / 100);
  const totalAmount = roundMoney(taxableAmount + taxAmount);

  return {
    subtotal,
    discount,
    taxableAmount,
    taxAmount,
    totalAmount,
    lineTotals,
  };
}

export function resolveInvoiceStatus(
  totalAmount: number,
  amountPaid: number,
  amountRefunded: number,
): InvoiceStatus {
  if (amountRefunded >= amountPaid && amountPaid > 0) {
    return "refunded";
  }
  if (amountPaid >= totalAmount && totalAmount > 0) {
    return "paid";
  }
  if (amountPaid === 0 && totalAmount === 0) {
    return "paid";
  }
  if (amountPaid > 0 && amountPaid < totalAmount) {
    return "partially_paid";
  }
  return "issued";
}

export function formatInvoiceNumber(prefix: string, nextNumber: number): string {
  const cleanPrefix = prefix.trim().toUpperCase() || "INV";
  return `${cleanPrefix}-${String(nextNumber).padStart(4, "0")}`;
}

export type CompensationModel =
  | "fixed_salary"
  | "percentage_commission"
  | "salary_plus_commission";

export function calculateCommissionAmount(
  baseAmount: number,
  model: CompensationModel,
  employeeDefaultPct: number,
  serviceOverridePct: number | null,
): { pct: number; amount: number } {
  if (model === "fixed_salary" || baseAmount <= 0) {
    return { pct: 0, amount: 0 };
  }
  const pct = Math.min(
    100,
    Math.max(0, Number(serviceOverridePct ?? employeeDefaultPct ?? 0)),
  );
  return {
    pct,
    amount: roundMoney((baseAmount * pct) / 100),
  };
}
