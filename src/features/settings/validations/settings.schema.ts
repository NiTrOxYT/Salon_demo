import { z } from "zod";

export const salonSettingsSchema = z.object({
  salon_name: z.string().trim().min(2, "Salon name must be at least 2 characters.").max(100),
  legal_name: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  website: z.string().trim().url("Enter a valid URL (including https://).").optional().or(z.literal("")),
  gstin: z.string().trim().max(25).optional().or(z.literal("")),
  logo_url: z.string().trim().url("Enter a valid image URL.").optional().or(z.literal("")),
  currency_code: z.string().trim().length(3, "Use a 3-letter currency code (e.g. INR)."),
  timezone: z.string().trim().min(3).max(60),
  branch_name: z.string().trim().min(2, "Branch name is required.").max(100),
  address_line1: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  state: z.string().trim().max(80).optional().or(z.literal("")),
  postal_code: z.string().trim().max(20).optional().or(z.literal("")),
  tax_enabled: z.boolean().default(true),
  default_tax_rate: z.coerce.number().min(0).max(100),
  tax_label: z.string().trim().min(1).max(20).default("GST"),
  invoice_prefix: z.string().trim().min(1).max(12).default("INV"),
  invoice_footer_note: z.string().trim().max(240).optional().or(z.literal("")),
  booking_slot_interval_minutes: z.coerce.number().int().min(5).max(60),
  default_buffer_minutes: z.coerce.number().int().min(0).max(120),
});

export type SalonSettingsInput = z.infer<typeof salonSettingsSchema>;
