"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { getPool, query } from "@/lib/db/pool";
import { notifyBookingRecipients } from "@/features/notifications/services/notification.service";
import type { ActionResult } from "@/types/common.types";

const ALLOWED_SELF_STATUSES = [
  "confirmed",
  "checked_in",
  "in_service",
  "completed",
] as const;

export type SelfAppointmentStatus = (typeof ALLOWED_SELF_STATUSES)[number];

async function resolveLinkedEmployee(userId: string, salonId: string) {
  const { rows } = await query<{ id: string; branch_id: string | null }>(
    `SELECT id, branch_id FROM public.employees
     WHERE user_id = $1 AND salon_id = $2 AND is_active = true
     LIMIT 1`,
    [userId, salonId],
  );
  return rows[0] ?? null;
}

function getTodayInTimezone(timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function selfCheckInOutAction(
  mode: "in" | "out",
  notes = "",
): Promise<ActionResult> {
  const session = await requireSession();
  const emp = await resolveLinkedEmployee(session.userId, session.salonId);
  if (!emp) {
    return {
      success: false,
      error: "Your login is not linked to an employee profile yet.",
    };
  }

  const branchId = emp.branch_id ?? session.branchId;
  if (!branchId) {
    return { success: false, error: "No active branch assigned." };
  }

  const workDate = getTodayInTimezone(session.timezone);
  const trimmedNote = notes.trim().slice(0, 200);

  try {
    if (mode === "in") {
      await query(
        `INSERT INTO public.attendance (
           salon_id, branch_id, employee_id, work_date, check_in_at, status, notes
         ) VALUES ($1, $2, $3, $4, now(), 'present', NULLIF($5, ''))
         ON CONFLICT (employee_id, work_date) DO UPDATE SET
           status = 'present',
           check_in_at = COALESCE(public.attendance.check_in_at, now()),
           notes = COALESCE(NULLIF(EXCLUDED.notes, ''), public.attendance.notes)`,
        [session.salonId, branchId, emp.id, workDate, trimmedNote],
      );
    } else {
      const updated = await query(
        `UPDATE public.attendance
         SET check_out_at = now(),
             notes = COALESCE(NULLIF($3, ''), notes)
         WHERE salon_id = $1 AND employee_id = $2 AND work_date = $4`,
        [session.salonId, emp.id, trimmedNote, workDate],
      );
      if (!updated.rowCount) {
        return { success: false, error: "Check in first before checking out." };
      }
    }
  } catch {
    return { success: false, error: "Could not update attendance." };
  }

  revalidatePath("/my-day");
  revalidatePath("/employees");
  return { success: true };
}

export async function updateMyAppointmentStatusAction(
  appointmentId: string,
  nextStatus: SelfAppointmentStatus,
): Promise<ActionResult> {
  const session = await requireSession();
  if (!ALLOWED_SELF_STATUSES.includes(nextStatus)) {
    return { success: false, error: "Invalid appointment status." };
  }

  const emp = await resolveLinkedEmployee(session.userId, session.salonId);
  if (!emp) {
    return { success: false, error: "Employee profile not linked." };
  }

  try {
    const res = await query(
      `UPDATE public.appointments
       SET status = $1::public.appointment_status
       WHERE id = $2 AND salon_id = $3 AND employee_id = $4`,
      [nextStatus, appointmentId, session.salonId, emp.id],
    );
    if (!res.rowCount) {
      return { success: false, error: "Appointment not found for your account." };
    }
  } catch {
    return { success: false, error: "Could not update appointment status." };
  }

  revalidatePath("/my-day");
  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function respondToBookingRequestAction(
  appointmentId: string,
  decision: "accept" | "decline",
): Promise<ActionResult> {
  const session = await requireSession();
  const empRes = await query<{ id: string; full_name: string }>(
    `SELECT id, full_name FROM public.employees
     WHERE user_id = $1 AND salon_id = $2 AND is_active = true
     LIMIT 1`,
    [session.userId, session.salonId],
  );
  const emp = empRes.rows[0];
  if (!emp) {
    return { success: false, error: "Employee profile not linked." };
  }

  const client = await getPool().connect();
  let notifyTitle = "";
  let notifyBody = "";
  try {
    await client.query("BEGIN");

    const apptRes = await client.query<{
      id: string;
      status: string;
      employee_id: string | null;
      candidate_employee_ids: string[];
      customer_name: string;
    }>(
      `SELECT a.id, a.status::text AS status, a.employee_id,
              a.candidate_employee_ids, c.full_name AS customer_name
       FROM public.appointments a
       JOIN public.customers c ON c.id = a.customer_id
       WHERE a.id = $1 AND a.salon_id = $2
       FOR UPDATE OF a`,
      [appointmentId, session.salonId],
    );
    const appt = apptRes.rows[0];
    if (!appt) {
      await client.query("ROLLBACK");
      return { success: false, error: "Booking request not found." };
    }
    if (appt.status !== "booked") {
      await client.query("ROLLBACK");
      return {
        success: false,
        error: "This booking request has already been handled.",
      };
    }

    const isDirect = appt.employee_id === emp.id;
    const isCandidate =
      appt.employee_id === null &&
      Array.isArray(appt.candidate_employee_ids) &&
      appt.candidate_employee_ids.includes(emp.id);

    if (!isDirect && !isCandidate) {
      await client.query("ROLLBACK");
      return {
        success: false,
        error: "You are not assigned to this booking request.",
      };
    }

    if (decision === "accept") {
      await client.query(
        `UPDATE public.appointments
         SET employee_id = $1,
             status = 'confirmed'::public.appointment_status
         WHERE id = $2 AND salon_id = $3`,
        [emp.id, appt.id, session.salonId],
      );
      await client.query(
        `UPDATE public.appointment_services
         SET employee_id = $1
         WHERE appointment_id = $2 AND salon_id = $3`,
        [emp.id, appt.id, session.salonId],
      );
      notifyTitle = `Booking accepted by ${emp.full_name}`;
      notifyBody = `${emp.full_name} accepted ${appt.customer_name}'s booking request.`;
    } else if (isDirect) {
      await client.query(
        `UPDATE public.appointments
         SET status = 'cancelled'::public.appointment_status,
             cancellation_reason = $1
         WHERE id = $2 AND salon_id = $3`,
        [`Declined by ${emp.full_name}`, appt.id, session.salonId],
      );
      notifyTitle = `Booking declined by ${emp.full_name}`;
      notifyBody = `${emp.full_name} declined ${appt.customer_name}'s booking request.`;
    } else {
      const updated = await client.query<{ remaining: string[] }>(
        `UPDATE public.appointments
         SET candidate_employee_ids = array_remove(candidate_employee_ids, $1::uuid)
         WHERE id = $2 AND salon_id = $3
         RETURNING candidate_employee_ids AS remaining`,
        [emp.id, appt.id, session.salonId],
      );
      const remaining = updated.rows[0]?.remaining ?? [];
      if (remaining.length === 0) {
        notifyTitle = `Open booking needs assignment: ${appt.customer_name}`;
        notifyBody = `All available stylists declined ${appt.customer_name}'s request. Please assign manually.`;
      }
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "23P01"
    ) {
      return {
        success: false,
        error: "You already have an appointment overlapping this time slot.",
      };
    }
    return { success: false, error: "Could not update booking request." };
  } finally {
    client.release();
  }

  if (notifyTitle) {
    await notifyBookingRecipients({
      salonId: session.salonId,
      includeAdmins: true,
      title: notifyTitle,
      body: notifyBody,
      adminLinkPath: "/appointments",
    });
  }

  revalidatePath("/my-day");
  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  return { success: true };
}
