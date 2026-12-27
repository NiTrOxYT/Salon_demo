import { z } from "zod";

export const PAYMENT_METHODS = [
  "cash",
  "upi",
  "card",
  "bank_transfer",
  "wallet",
  "online",
] as const;

export const invoiceItemInputSchema = z.object({
  item_type: z.enum(["service", "product", "other"]).default("service"),
  reference_id: z.string().uuid().optional().nullable(),
  employee_id: z.string().uuid().optional().nullable(),
  description: z.string().trim().min(1, "Item description is required.").max(180),
  quantity: z.coerce.number().finite().gt(0, "Quantity must be positive.").max(1000),
  unit_price: z.coerce.number().finite().min(0, "Price cannot be negative.").max(1_000_000),
  discount_amount: z.coerce.number().finite().min(0).default(0),
});

export const createInvoiceSchema = z.object({
  customer_id: z.string().uuid().optional().or(z.literal("")),
  appointment_id: z.string().uuid().optional().or(z.literal("")),
  discount_amount: z.coerce.number().finite().min(0).default(0),
  tax_rate: z.coerce.number().finite().min(0).max(100).default(0),
  notes: z.string().trim().max(400).optional().or(z.literal("")),
  items: z.array(invoiceItemInputSchema).min(1, "Add at least one billable item."),
});

export const recordPaymentSchema = z.object({
  invoice_id: z.string().uuid("Invalid invoice."),
  method: z.enum(PAYMENT_METHODS),
  amount: z.coerce.number().finite().gt(0, "Payment amount must be greater than zero."),
  provider_reference: z.string().trim().max(120).optional().or(z.literal("")),
  idempotency_key: z.string().trim().min(8).max(120),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const recordRefundSchema = z.object({
  invoice_id: z.string().uuid("Invalid invoice."),
  payment_id: z.string().uuid().optional().or(z.literal("")),
  amount: z.coerce.number().finite().gt(0, "Refund amount must be greater than zero."),
  reason: z.string().trim().min(3, "Provide a refund reason.").max(300),
  idempotency_key: z.string().trim().min(8).max(120),
});
