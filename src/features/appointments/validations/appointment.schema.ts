import { z } from "zod";

export const APPOINTMENT_STATUSES = [
  "booked",
  "confirmed",
  "checked_in",
  "in_service",
  "completed",
  "cancelled",
  "no_show",
] as const;

export const BOOKING_SOURCES = [
  "walk_in",
  "phone",
  "online",
  "staff",
  "other",
] as const;

export const createAppointmentSchema = z.object({
  customer_id: z.union([
    z.string().uuid("Select a customer."),
    z.literal("__walk_in__"),
  ]),
  employee_id: z.union([z.string().uuid(), z.literal("any")]),
  service_ids: z
    .array(z.string().uuid())
    .min(1, "Select at least one service."),
  starts_at: z.string().datetime({ offset: true, message: "Select a valid time slot." }),
  source: z.enum(BOOKING_SOURCES).default("staff"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const rescheduleAppointmentSchema = z.object({
  appointment_id: z.string().uuid("Invalid appointment."),
  employee_id: z.string().uuid("Select a stylist."),
  starts_at: z.string().datetime({ offset: true, message: "Select a valid time slot." }),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const updateAppointmentStatusSchema = z.object({
  appointment_id: z.string().uuid("Invalid appointment."),
  status: z.enum(APPOINTMENT_STATUSES),
  cancellation_reason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const quickEmployeeSchema = z.object({
  full_name: z.string().trim().min(2, "Stylist name is required.").max(100),
  title: z.string().trim().max(80).optional().or(z.literal("")),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  work_start: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format.").default("10:00"),
  work_end: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format.").default("19:00"),
  day_off: z.coerce.number().int().min(-1).max(6).default(1), // Monday default off, -1 = none
});

export const employeeScheduleUpdateSchema = z
  .object({
    employee_id: z.string().uuid("Select an employee."),
    day_of_week: z.coerce.number().int().min(0).max(6),
    is_working_day: z.boolean(),
    start_time: z.string().regex(/^\d{2}:\d{2}/, "Invalid start time."),
    end_time: z.string().regex(/^\d{2}:\d{2}/, "Invalid end time."),
    break_start_time: z
      .string()
      .regex(/^\d{2}:\d{2}/)
      .optional()
      .or(z.literal("")),
    break_end_time: z
      .string()
      .regex(/^\d{2}:\d{2}/)
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => !data.is_working_day || data.end_time.slice(0, 5) > data.start_time.slice(0, 5),
    { message: "End time must be after start time.", path: ["end_time"] },
  );

export const employeeLeaveSchema = z
  .object({
    employee_id: z.string().uuid("Select an employee."),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select start date."),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select end date."),
    reason: z.string().trim().max(240).optional().or(z.literal("")),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after start date.",
    path: ["end_date"],
  });
