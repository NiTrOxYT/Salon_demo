import { z } from "zod";

export const STOCK_MOVEMENT_TYPES = [
  "purchase",
  "retail_sale",
  "service_consumption",
  "adjustment_in",
  "adjustment_out",
  "expired",
  "return_in",
  "return_out",
] as const;

export const productCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name required.").max(60),
  description: z.string().trim().max(240).optional().or(z.literal("")),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name required.").max(100),
  contact_name: z.string().trim().max(80).optional().or(z.literal("")),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email.").optional().or(z.literal("")),
  address: z.string().trim().max(240).optional().or(z.literal("")),
});

export const productSchema = z.object({
  id: z.string().uuid().optional(),
  category_id: z.string().uuid().optional().or(z.literal("")),
  supplier_id: z.string().uuid().optional().or(z.literal("")),
  sku: z.string().trim().max(40).optional().or(z.literal("")),
  name: z.string().trim().min(2, "Product name required.").max(120),
  unit: z.string().trim().min(1).max(24).default("unit"),
  cost_price: z.coerce.number().finite().min(0).default(0),
  sale_price: z.coerce.number().finite().min(0).default(0),
  low_stock_threshold: z.coerce.number().finite().min(0).default(5),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  is_retail: z.boolean().default(true),
  is_consumable: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

export const stockMovementSchema = z.object({
  product_id: z.string().uuid("Select a product."),
  movement_type: z.enum(STOCK_MOVEMENT_TYPES),
  quantity: z.coerce.number().finite().gt(0, "Quantity must be greater than zero."),
  unit_cost: z
    .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().min(0)])
    .transform((v) => (v === "" || v === undefined ? null : v)),
  reason: z.string().trim().min(3, "Provide a clear reason for this stock movement.").max(300),
});
