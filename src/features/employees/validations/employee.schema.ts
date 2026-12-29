import { z } from "zod";

const SAFE_AVATAR_URL =
  /^(data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s]+|\/[^\s]+)$/;

export const employeeProfileSchema = z.object({
  id: z.string().uuid().optional(),
  full_name: z.string().trim().min(2, "Full name is required.").max(100),
  employee_code: z.string().trim().max(30).optional().or(z.literal("")),
  title: z.string().trim().max(80).optional().or(z.literal("")),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")),
  bio: z.string().trim().max(400).optional().or(z.literal("")),
  avatar_url: z
    .string()
    .trim()
    .max(200_000, "Profile photo is too large. Try a smaller image.")
    .refine(
      (val) => val === "" || SAFE_AVATAR_URL.test(val),
      "Profile photo must be a WebP/JPEG image or HTTPS URL.",
    )
    .optional()
    .or(z.literal("")),
  compensation_model: z.enum([
    "fixed_salary",
    "percentage_commission",
    "salary_plus_commission",
  ]),
  base_salary: z.coerce.number().finite().min(0).default(0),
  default_commission_pct: z.coerce.number().finite().min(0).max(100).default(0),
  joined_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  is_bookable: z.boolean().default(true),
  is_active: z.boolean().default(true),
});

export const attendanceSchema = z.object({
  employee_id: z.string().uuid("Select an employee."),
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["present", "absent", "half_day", "leave", "holiday"]),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});
