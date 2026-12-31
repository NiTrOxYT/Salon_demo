"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { getPool, query } from "@/lib/db/pool";
import type { ActionResult } from "@/types/common.types";
import {
  createAppointmentSchema,
  employeeLeaveSchema,
  employeeScheduleUpdateSchema,
  quickEmployeeSchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema,
} from "../validations/appointment.schema";
import { wallClockToUtcMs } from "../services/availability.engine";
import { getAvailableSlotsForDate } from "../services/availability.service";
import {
  resolveBookingSourceForCustomer,
  WALK_IN_SENTINEL,
} from "../utils/pipeline";

function isExclusionViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23P01"
  );
}

function dateInTimezone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export async function createAppointmentAction(
  _prevState: ActionResult<{ id: string }>,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  const session = await requirePermission("appointments:manage");

  const serviceIds = formData
    .getAll("service_ids")
    .map((v) => String(v))
    .filter(Boolean);

  const parsed = createAppointmentSchema.safeParse({
    customer_id: formData.get("customer_id"),
    employee_id: formData.get("employee_id"),
    service_ids: serviceIds,
    starts_at: formData.get("starts_at"),
    source: formData.get("source") ?? "staff",
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted booking fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const branchId = session.branchId;
  if (!branchId) {
    return {
      success: false,
      error: "No primary branch configured for this salon.",
    };
  }

  // Server-side availability re-validation to stop stale clients & double bookings
  const dateStr = dateInTimezone(parsed.data.starts_at, session.timezone);
  const avail = await getAvailableSlotsForDate({
    salonId: session.salonId,
    date: dateStr,
    serviceIds: parsed.data.service_ids,
    employeeId: parsed.data.employee_id,
    timezone: session.timezone,
  });

  const targetStartMs = new Date(parsed.data.starts_at).getTime();
  const matchingSlot = avail.slots.find(
    (s) => new Date(s.startsAtIso).getTime() === targetStartMs,
  );

  if (!matchingSlot || matchingSlot.availableEmployeeIds.length === 0) {
    return {
      success: false,
      error:
        "That time slot is no longer available. Please pick another available slot.",
    };
  }

  const assignedEmployeeId =
    parsed.data.employee_id === "any"
      ? matchingSlot.availableEmployeeIds[0]!
      : parsed.data.employee_id;

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    // Verify customer belongs to this tenant, or resolve/create the Walk-in Guest record
    let resolvedCustomerId = parsed.data.customer_id;
    let resolvedCustomerName: string | null = null;
    if (parsed.data.customer_id === WALK_IN_SENTINEL) {
      const existingWalkIn = await client.query<{ id: string; full_name: string }>(
        `SELECT id, full_name FROM public.customers
         WHERE salon_id = $1 AND lower(full_name) ~ 'walk[\\s-]*in'
         ORDER BY created_at ASC
         LIMIT 1`,
        [session.salonId],
      );
      if (existingWalkIn.rows[0]) {
        resolvedCustomerId = existingWalkIn.rows[0].id;
        resolvedCustomerName = existingWalkIn.rows[0].full_name;
      } else {
        const createdWalkIn = await client.query<{ id: string; full_name: string }>(
          `INSERT INTO public.customers (salon_id, full_name, phone)
           VALUES ($1, 'Walk-in Guest', '0000000000')
           RETURNING id, full_name`,
          [session.salonId],
        );
        resolvedCustomerId = createdWalkIn.rows[0]!.id;
        resolvedCustomerName = createdWalkIn.rows[0]!.full_name;
      }
    } else {
      const custRes = await client.query<{ id: string; full_name: string }>(
        "SELECT id, full_name FROM public.customers WHERE id = $1 AND salon_id = $2",
        [parsed.data.customer_id, session.salonId],
      );
      if (!custRes.rowCount || !custRes.rows[0]) {
        await client.query("ROLLBACK");
        return { success: false, error: "Selected customer was not found." };
      }
      resolvedCustomerName = custRes.rows[0].full_name;
    }

    const effectiveSource = resolveBookingSourceForCustomer({
      customerId: parsed.data.customer_id,
      customerName: resolvedCustomerName,
      selectedSource: parsed.data.source,
    });

    const svcRes = await client.query<{
      id: string;
      name: string;
      price: string;
      duration_minutes: number;
      buffer_minutes: number;
    }>(
      `SELECT id, name, price, duration_minutes, buffer_minutes
       FROM public.services
       WHERE salon_id = $1 AND id = ANY($2::uuid[]) AND is_active = true`,
      [session.salonId, parsed.data.service_ids],
    );
    if (!svcRes.rowCount) {
      await client.query("ROLLBACK");
      return { success: false, error: "Selected services are unavailable." };
    }

    const bookedTotal = svcRes.rows.reduce((s, r) => s + Number(r.price), 0);

    const apptInsert = await client.query<{ id: string }>(
      `INSERT INTO public.appointments (
         salon_id, branch_id, customer_id, employee_id, source, status,
         starts_at, ends_at, blocked_until, booked_total, notes, created_by
       ) VALUES ($1,$2,$3,$4,$5,'booked',$6,$7,$8,$9,$10,$11)
       RETURNING id`,
      [
        session.salonId,
        branchId,
        resolvedCustomerId,
        assignedEmployeeId,
        effectiveSource,
        matchingSlot.startsAtIso,
        matchingSlot.endsAtIso,
        matchingSlot.blockedUntilIso,
        bookedTotal,
        parsed.data.notes || null,
        session.userId,
      ],
    );
    const appointmentId = apptInsert.rows[0]!.id;

    for (const svc of svcRes.rows) {
      await client.query(
        `INSERT INTO public.appointment_services (
           salon_id, appointment_id, service_id, employee_id,
           service_name_snapshot, price_snapshot, duration_minutes_snapshot, buffer_minutes_snapshot
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          session.salonId,
          appointmentId,
          svc.id,
          assignedEmployeeId,
          svc.name,
          Number(svc.price),
          Number(svc.duration_minutes),
          Number(svc.buffer_minutes),
        ],
      );
    }

    await client.query("COMMIT");

    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "appointment.created",
      entityType: "appointments",
      entityId: appointmentId,
      afterState: {
        customer_id: resolvedCustomerId,
        employee_id: assignedEmployeeId,
        source: effectiveSource,
        starts_at: matchingSlot.startsAtIso,
        booked_total: bookedTotal,
      },
    });

    revalidatePath("/appointments");
    revalidatePath("/dashboard");
    return { success: true, data: { id: appointmentId } };
  } catch (err) {
    await client.query("ROLLBACK");
    if (isExclusionViolation(err)) {
      return {
        success: false,
        error:
          "Double-booking prevented: this stylist was just booked for an overlapping slot.",
      };
    }
    return { success: false, error: "Could not create appointment." };
  } finally {
    client.release();
  }
}

export async function updateAppointmentStatusAction(
  appointmentId: string,
  status: string,
  cancellationReason?: string,
): Promise<ActionResult> {
  const session = await requirePermission("appointments:manage");

  const parsed = updateAppointmentStatusSchema.safeParse({
    appointment_id: appointmentId,
    status,
    cancellation_reason: cancellationReason ?? "",
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid status update." };
  }

  try {
    const res = await query(
      `UPDATE public.appointments
       SET status = $1::appointment_status,
           cancellation_reason = CASE WHEN $1::appointment_status = 'cancelled'::appointment_status THEN NULLIF($2, '') ELSE cancellation_reason END
       WHERE id = $3 AND salon_id = $4`,
      [
        parsed.data.status,
        parsed.data.cancellation_reason ?? "",
        parsed.data.appointment_id,
        session.salonId,
      ],
    );
    if (!res.rowCount) {
      return { success: false, error: "Appointment not found." };
    }
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: `appointment.status_${parsed.data.status}`,
      entityType: "appointments",
      entityId: parsed.data.appointment_id,
      afterState: { status: parsed.data.status },
    });
  } catch (err) {
    if (isExclusionViolation(err)) {
      return {
        success: false,
        error:
          "Cannot reactivate: the stylist now has an overlapping appointment.",
      };
    }
    return { success: false, error: "Could not update appointment status." };
  }

  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function rescheduleAppointmentAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("appointments:manage");

  const parsed = rescheduleAppointmentSchema.safeParse({
    appointment_id: formData.get("appointment_id"),
    employee_id: formData.get("employee_id"),
    starts_at: formData.get("starts_at"),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please pick a valid stylist and time slot.",
    };
  }

  const svcRes = await query<{ service_id: string }>(
    `SELECT service_id FROM public.appointment_services
     WHERE salon_id = $1 AND appointment_id = $2`,
    [session.salonId, parsed.data.appointment_id],
  );
  const serviceIds = svcRes.rows.map((r) => r.service_id);
  const dateStr = dateInTimezone(parsed.data.starts_at, session.timezone);

  const avail = await getAvailableSlotsForDate({
    salonId: session.salonId,
    date: dateStr,
    serviceIds,
    employeeId: parsed.data.employee_id,
    timezone: session.timezone,
    excludeAppointmentId: parsed.data.appointment_id,
  });

  const targetStartMs = new Date(parsed.data.starts_at).getTime();
  const matchingSlot = avail.slots.find(
    (s) => new Date(s.startsAtIso).getTime() === targetStartMs,
  );
  if (!matchingSlot) {
    return {
      success: false,
      error: "Selected reschedule slot is no longer available.",
    };
  }

  try {
    await query(
      `UPDATE public.appointments
       SET employee_id = $1, starts_at = $2, ends_at = $3, blocked_until = $4,
           notes = COALESCE(NULLIF($5, ''), notes)
       WHERE id = $6 AND salon_id = $7`,
      [
        parsed.data.employee_id,
        matchingSlot.startsAtIso,
        matchingSlot.endsAtIso,
        matchingSlot.blockedUntilIso,
        parsed.data.notes ?? "",
        parsed.data.appointment_id,
        session.salonId,
      ],
    );
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "appointment.rescheduled",
      entityType: "appointments",
      entityId: parsed.data.appointment_id,
      afterState: {
        employee_id: parsed.data.employee_id,
        starts_at: matchingSlot.startsAtIso,
      },
    });
  } catch (err) {
    if (isExclusionViolation(err)) {
      return {
        success: false,
        error: "Double-booking prevented for the requested slot.",
      };
    }
    return { success: false, error: "Could not reschedule appointment." };
  }

  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function addQuickEmployeeAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("appointments:manage");

  const parsed = quickEmployeeSchema.safeParse({
    full_name: formData.get("full_name"),
    title: String(formData.get("title") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    work_start: String(formData.get("work_start") ?? "10:00"),
    work_end: String(formData.get("work_end") ?? "19:00"),
    day_off: formData.get("day_off") ?? 1,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted stylist fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (!session.branchId) {
    return { success: false, error: "No primary branch found." };
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const empRes = await client.query<{ id: string }>(
      `INSERT INTO public.employees (salon_id, branch_id, full_name, title, phone, is_bookable, is_active)
       VALUES ($1, $2, $3, $4, $5, true, true)
       RETURNING id`,
      [
        session.salonId,
        session.branchId,
        parsed.data.full_name,
        parsed.data.title || "Stylist",
        parsed.data.phone || null,
      ],
    );
    const employeeId = empRes.rows[0]!.id;

    for (let day = 0; day <= 6; day++) {
      await client.query(
        `INSERT INTO public.employee_schedules (
           salon_id, branch_id, employee_id, day_of_week, start_time, end_time,
           break_start_time, break_end_time, is_working_day
         ) VALUES ($1,$2,$3,$4,$5,$6,'13:30','14:00',$7)`,
        [
          session.salonId,
          session.branchId,
          employeeId,
          day,
          parsed.data.work_start,
          parsed.data.work_end,
          day !== parsed.data.day_off,
        ],
      );
    }

    await client.query("COMMIT");
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "employee.created",
      entityType: "employees",
      entityId: employeeId,
      afterState: { full_name: parsed.data.full_name },
    });
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not add stylist." };
  } finally {
    client.release();
  }

  revalidatePath("/appointments");
  return { success: true };
}

export async function updateEmployeeScheduleAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("appointments:manage");

  const parsed = employeeScheduleUpdateSchema.safeParse({
    employee_id: formData.get("employee_id"),
    day_of_week: formData.get("day_of_week"),
    is_working_day: formData.get("is_working_day") === "on",
    start_time: String(formData.get("start_time") ?? "10:00"),
    end_time: String(formData.get("end_time") ?? "19:00"),
    break_start_time: String(formData.get("break_start_time") ?? ""),
    break_end_time: String(formData.get("break_end_time") ?? ""),
  });

  if (!parsed.success || !session.branchId) {
    return {
      success: false,
      error: "Please check working hours and ensure end time is after start time.",
    };
  }

  try {
    await query(
      `INSERT INTO public.employee_schedules (
         salon_id, branch_id, employee_id, day_of_week,
         start_time, end_time, break_start_time, break_end_time, is_working_day
       ) VALUES ($1,$2,$3,$4,$5,$6,NULLIF($7,''),NULLIF($8,''),$9)
       ON CONFLICT (employee_id, day_of_week) DO UPDATE SET
         start_time = EXCLUDED.start_time,
         end_time = EXCLUDED.end_time,
         break_start_time = EXCLUDED.break_start_time,
         break_end_time = EXCLUDED.break_end_time,
         is_working_day = EXCLUDED.is_working_day`,
      [
        session.salonId,
        session.branchId,
        parsed.data.employee_id,
        parsed.data.day_of_week,
        parsed.data.start_time,
        parsed.data.end_time,
        parsed.data.break_start_time ?? "",
        parsed.data.break_end_time ?? "",
        parsed.data.is_working_day,
      ],
    );
  } catch {
    return { success: false, error: "Could not save schedule." };
  }

  revalidatePath("/appointments");
  return { success: true };
}

export async function addEmployeeLeaveAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("appointments:manage");

  const parsed = employeeLeaveSchema.safeParse({
    employee_id: formData.get("employee_id"),
    start_date: formData.get("start_date"),
    end_date: formData.get("end_date"),
    reason: String(formData.get("reason") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Select a stylist and valid start/end dates.",
    };
  }

  const startsAtIso = new Date(
    wallClockToUtcMs(parsed.data.start_date, "00:00", session.timezone),
  ).toISOString();
  const endsAtIso = new Date(
    wallClockToUtcMs(parsed.data.end_date, "23:59", session.timezone),
  ).toISOString();

  try {
    await query(
      `INSERT INTO public.employee_leaves (
         salon_id, employee_id, starts_at, ends_at, reason, status, approved_by
       ) VALUES ($1,$2,$3,$4,$5,'approved',$6)`,
      [
        session.salonId,
        parsed.data.employee_id,
        startsAtIso,
        endsAtIso,
        parsed.data.reason || null,
        session.userId,
      ],
    );
  } catch {
    return { success: false, error: "Could not add leave window." };
  }

  revalidatePath("/appointments");
  return { success: true };
}
