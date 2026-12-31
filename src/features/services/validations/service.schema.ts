import { z } from "zod";

export const serviceCategorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters.")
    .max(60, "Category name is too long."),
  description: z.string().trim().max(240).optional().or(z.literal("")),
});

export const serviceSchema = z.object({
  id: z.string().uuid().optional(),
  category_id: z.string().uuid().optional().or(z.literal("")),
  name: z
    .string()
    .trim()
    .min(2, "Service name must be at least 2 characters.")
    .max(100, "Service name is too long."),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  price: z.coerce
    .number()
    .finite("Enter a valid price.")
    .min(0, "Price cannot be negative.")
    .max(1000000, "Price exceeds supported limit."),
  duration_minutes: z.coerce
    .number()
    .int("Duration must be a whole number of minutes.")
    .min(5, "Minimum duration is 5 minutes.")
    .max(600, "Maximum duration is 600 minutes."),
  buffer_minutes: z.coerce
    .number()
    .int("Buffer time must be a whole number.")
    .min(0, "Buffer cannot be negative.")
    .max(120, "Maximum buffer is 120 minutes.")
    .default(0),
  commission_pct_override: z
    .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().min(0).max(100)])
    .transform((v) => (v === "" || v === undefined ? null : v)),
  is_bookable_online: z.boolean().default(true),
  is_active: z.boolean().default(true),
});

export const serviceVariantSchema = z.object({
  service_id: z.string().uuid("Invalid service identifier."),
  name: z.string().trim().min(1, "Variant name is required.").max(80),
  price: z.coerce.number().finite().min(0, "Price cannot be negative."),
  duration_minutes: z.coerce
    .number()
    .int()
    .min(5, "Minimum duration is 5 minutes.")
    .max(600, "Maximum duration is 600 minutes."),
});

export type ServiceInput = z.infer<typeof serviceSchema>;
export type ServiceCategoryInput = z.infer<typeof serviceCategorySchema>;
export type ServiceVariantInput = z.infer<typeof serviceVariantSchema>;
