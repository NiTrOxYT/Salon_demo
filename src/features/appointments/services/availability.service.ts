import { query } from "@/lib/db/pool";
import type { AvailabilitySlot } from "../types/appointment.types";
import {
  computeAvailableSlots,
  wallClockToUtcMs,
  type EmployeeAvailabilityInput,
  type TimeRange,
} from "./availability.engine";

export interface GetAvailableSlotsInput {
  salonId: string;
  date: string; // YYYY-MM-DD
  serviceIds: string[];
  employeeId?: string | "any";
  timezone?: string;
  excludeAppointmentId?: string;
  earliestStartMs?: number;
}

/**
 * Loads real employee schedules, breaks, approved leaves, existing bookings,
 * and salon slot-interval settings from PostgreSQL and computes valid slots.
 */
export async function getAvailableSlotsForDate(
  input: GetAvailableSlotsInput,
): Promise<{
  slots: AvailabilitySlot[];
  totalDurationMinutes: number;
  bufferMinutes: number;
  bookedTotal: number;
}> {
  const timezone = input.timezone || "Asia/Kolkata";
  if (input.serviceIds.length === 0) {
    return {
      slots: [],
      totalDurationMinutes: 0,
      bufferMinutes: 0,
      bookedTotal: 0,
    };
  }

  const [servicesRes, settingsRes] = await Promise.all([
    query<{
      id: string;
      price: string;
      duration_minutes: number;
      buffer_minutes: number;
    }>(
      `SELECT id, price, duration_minutes, buffer_minutes
       FROM public.services
       WHERE salon_id = $1 AND id = ANY($2::uuid[]) AND is_active = true`,
      [input.salonId, input.serviceIds],
    ),
    query<{
      booking_slot_interval_minutes: number;
      default_buffer_minutes: number;
    }>(
      `SELECT booking_slot_interval_minutes, default_buffer_minutes
       FROM public.business_settings
       WHERE salon_id = $1
       LIMIT 1`,
      [input.salonId],
    ),
  ]);

  if (servicesRes.rows.length === 0) {
    return {
      slots: [],
      totalDurationMinutes: 0,
      bufferMinutes: 0,
      bookedTotal: 0,
    };
  }

  const totalDurationMinutes = servicesRes.rows.reduce(
    (sum, s) => sum + Number(s.duration_minutes),
    0,
  );
  const serviceMaxBuffer = Math.max(
    ...servicesRes.rows.map((s) => Number(s.buffer_minutes)),
  );
  const bufferMinutes =
    serviceMaxBuffer > 0
      ? serviceMaxBuffer
      : Number(settingsRes.rows[0]?.default_buffer_minutes ?? 10);
  const bookedTotal = servicesRes.rows.reduce(
    (sum, s) => sum + Number(s.price),
    0,
  );
  const slotIntervalMinutes = Number(
    settingsRes.rows[0]?.booking_slot_interval_minutes ?? 15,
  );

  // Day boundaries in salon timezone
  const dayStartMs = wallClockToUtcMs(input.date, "00:00", timezone);
  const dayEndMs = wallClockToUtcMs(input.date, "23:59", timezone);
  const dayOfWeek = new Date(
    wallClockToUtcMs(input.date, "12:00", timezone),
  ).getUTCDay();

  const empParams: unknown[] = [input.salonId];
  let empFilter = "";
  if (input.employeeId && input.employeeId !== "any") {
    empParams.push(input.employeeId);
    empFilter = `AND id = $${empParams.length}`;
  }

  const employeesRes = await query<{ id: string }>(
    `SELECT id FROM public.employees
     WHERE salon_id = $1 AND is_active = true AND is_bookable = true ${empFilter}`,
    empParams,
  );
  const employeeIds = employeesRes.rows.map((r) => r.id);
  if (employeeIds.length === 0) {
    return { slots: [], totalDurationMinutes, bufferMinutes, bookedTotal };
  }

  const excludeParams: unknown[] = [
    input.salonId,
    employeeIds,
    new Date(dayStartMs).toISOString(),
    new Date(dayEndMs).toISOString(),
  ];
  let excludeClause = "";
  if (input.excludeAppointmentId) {
    excludeParams.push(input.excludeAppointmentId);
    excludeClause = `AND id <> $${excludeParams.length}`;
  }

  const [schedulesRes, leavesRes, bookingsRes] = await Promise.all([
    query<{
      employee_id: string;
      start_time: string;
      end_time: string;
      break_start_time: string | null;
      break_end_time: string | null;
      is_working_day: boolean;
    }>(
      `SELECT employee_id, start_time::text, end_time::text,
              break_start_time::text, break_end_time::text, is_working_day
       FROM public.employee_schedules
       WHERE salon_id = $1 AND employee_id = ANY($2::uuid[]) AND day_of_week = $3`,
      [input.salonId, employeeIds, dayOfWeek],
    ),
    query<{
      employee_id: string;
      starts_at: Date | string;
      ends_at: Date | string;
    }>(
      `SELECT employee_id, starts_at, ends_at
       FROM public.employee_leaves
       WHERE salon_id = $1
         AND employee_id = ANY($2::uuid[])
         AND status = 'approved'
         AND starts_at < $4
         AND ends_at > $3`,
      [
        input.salonId,
        employeeIds,
        new Date(dayStartMs).toISOString(),
        new Date(dayEndMs).toISOString(),
      ],
    ),
    query<{
      employee_id: string;
      starts_at: Date | string;
      blocked_until: Date | string;
    }>(
      `SELECT employee_id, starts_at, blocked_until
       FROM public.appointments
       WHERE salon_id = $1
         AND employee_id = ANY($2::uuid[])
         AND status NOT IN ('cancelled', 'no_show')
         AND starts_at < $4
         AND blocked_until > $3
         ${excludeClause}`,
      excludeParams,
    ),
  ]);

  const scheduleByEmp = new Map(schedulesRes.rows.map((r) => [r.employee_id, r]));
  const leavesByEmp = new Map<string, TimeRange[]>();
  for (const l of leavesRes.rows) {
    const arr = leavesByEmp.get(l.employee_id) ?? [];
    arr.push({
      startMs: new Date(l.starts_at).getTime(),
      endMs: new Date(l.ends_at).getTime(),
    });
    leavesByEmp.set(l.employee_id, arr);
  }
  const bookedByEmp = new Map<string, TimeRange[]>();
  for (const b of bookingsRes.rows) {
    const arr = bookedByEmp.get(b.employee_id) ?? [];
    arr.push({
      startMs: new Date(b.starts_at).getTime(),
      endMs: new Date(b.blocked_until).getTime(),
    });
    bookedByEmp.set(b.employee_id, arr);
  }

  const inputs: EmployeeAvailabilityInput[] = employeeIds.map((empId) => {
    const sched = scheduleByEmp.get(empId);
    const workingWindow: TimeRange | null =
      sched && sched.is_working_day
        ? {
            startMs: wallClockToUtcMs(input.date, sched.start_time, timezone),
            endMs: wallClockToUtcMs(input.date, sched.end_time, timezone),
          }
        : null;

    const breakWindow: TimeRange | null =
      sched && sched.break_start_time && sched.break_end_time
        ? {
            startMs: wallClockToUtcMs(
              input.date,
              sched.break_start_time,
              timezone,
            ),
            endMs: wallClockToUtcMs(input.date, sched.break_end_time, timezone),
          }
        : null;

    return {
      employeeId: empId,
      workingWindow,
      breakWindow,
      leaveWindows: leavesByEmp.get(empId) ?? [],
      bookedWindows: bookedByEmp.get(empId) ?? [],
    };
  });

  const slots = computeAvailableSlots({
    durationMinutes: totalDurationMinutes,
    bufferMinutes,
    slotIntervalMinutes,
    employees: inputs,
    earliestStartMs: input.earliestStartMs,
    timezone,
  });

  return {
    slots,
    totalDurationMinutes,
    bufferMinutes,
    bookedTotal,
  };
}
