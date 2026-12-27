import { z } from "zod";

export const customerSchema = z.object({
  id: z.string().uuid().optional(),
  full_name: z.string().trim().min(2, "Customer name must be at least 2 characters.").max(100),
  phone: z.string().trim().min(6, "Enter a valid phone number.").max(25),
  email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  preferences: z.string().trim().max(400).optional().or(z.literal("")),
  preferred_employee_id: z.string().uuid().optional().or(z.literal("")),
  tags: z.string().trim().max(250).optional().or(z.literal("")),
  marketing_consent: z.boolean().default(false),
  photo_consent: z.boolean().default(false),
});

export const customerNoteSchema = z.object({
  customer_id: z.string().uuid("Invalid customer."),
  note_type: z
    .enum(["general", "consultation", "allergy_preference", "photo"])
    .default("consultation"),
  content: z.string().trim().min(2, "Note cannot be empty.").max(1000),
  consent_verified: z.boolean().default(false),
});
