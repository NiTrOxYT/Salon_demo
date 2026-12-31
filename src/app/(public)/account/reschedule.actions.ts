"use server";

import { revalidatePath } from "next/cache";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { query } from "@/lib/db/pool";
import { getAvailableSlotsForDate } from "@/features/appointments/services/availability.service";
import { notifyBookingRecipients } from "@/features/notifications/services/notification.service";
import type { ActionResult } from "@/types/common.types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function dateInTimezone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export async function requestRescheduleAction(
  appointmentId: string,
  startsAtIso: string,
  reason = "",
): Promise<ActionResult> {
  const customer = await getCustomerSession();
  if (!customer) {
    return { success: false, error: "Please sign in to reschedule." };
  }
  if (!UUID_RE.test(appointmentId) || !startsAtIso) {
    return { success: false, error: "Select a valid time slot." };
  }

  const apptRes = await query<{
    id: string;
    employee_id: string | null;
    candidate_employee_ids: string[] | null;
    status: string;
  }>(
    `SELECT id, employee_id, candidate_employee_ids, status::text AS status
     FROM public.appointments
     WHERE id = $1 AND salon_id = $2 AND customer_id = $3
     LIMIT 1`,
    [appointmentId, customer.salonId, customer.id],
  );
  const appt = apptRes.rows[0];
  if (!appt || (appt.status !== "booked" && appt.status !== "confirmed")) {
    return {
      success: false,
      error: "Only upcoming booked or confirmed appointments can be rescheduled.",
    };
  }

  const svcRes = await query<{ service_id: string }>(
    `SELECT service_id FROM public.appointment_services
     WHERE salon_id = $1 AND appointment_id = $2`,
    [customer.salonId, appointmentId],
  );
  const serviceIds = svcRes.rows.map((r) => r.service_id);
  if (serviceIds.length === 0) {
    return { success: false, error: "No services found on this appointment." };
  }

  const dateStr = dateInTimezone(startsAtIso, customer.timezone);
  const avail = await getAvailableSlotsForDate({
    salonId: customer.salonId,
    date: dateStr,
    serviceIds,
    employeeId: appt.employee_id ?? "any",
    timezone: customer.timezone,
    excludeAppointmentId: appointmentId,
    earliestStartMs: Date.now(),
  });

  const targetMs = new Date(startsAtIso).getTime();
  const slot = avail.slots.find((s) => new Date(s.startsAtIso).getTime() === targetMs);
  if (!slot) {
    return {
      success: false,
      error: "That slot is no longer available. Please pick another time.",
    };
  }

  const cleanedReason = reason.trim().slice(0, 300) || null;
  const preferredEmpId = appt.employee_id ?? slot.availableEmployeeIds[0] ?? null;

  try {
    // Cancel any existing pending request for this appointment first, then insert fresh
    await query(
      `UPDATE public.appointment_reschedule_requests
       SET status = 'cancelled', decided_at = now()
       WHERE appointment_id = $1 AND customer_id = $2 AND status = 'pending'`,
      [appointmentId, customer.id],
    );

    await query(
      `INSERT INTO public.appointment_reschedule_requests (
         salon_id, appointment_id, customer_id, employee_id,
         requested_starts_at, requested_ends_at, requested_blocked_until,
         reason, status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending')`,
      [
        customer.salonId,
        appointmentId,
        customer.id,
        preferredEmpId,
        slot.startsAtIso,
        slot.endsAtIso,
        slot.blockedUntilIso,
        cleanedReason,
      ],
    );
  } catch {
    return { success: false, error: "Could not submit reschedule request." };
  }

  const formattedWhen = new Intl.DateTimeFormat("en-IN", {
    timeZone: customer.timezone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(slot.startsAtIso));

  const targetEmployeeIds = appt.employee_id
    ? [appt.employee_id]
    : Array.isArray(appt.candidate_employee_ids) && appt.candidate_employee_ids.length > 0
      ? appt.candidate_employee_ids
      : preferredEmpId
        ? [preferredEmpId]
        : [];

  await notifyBookingRecipients({
    salonId: customer.salonId,
    employeeIds: targetEmployeeIds,
    includeAdmins: true,
    title: `Reschedule request: ${customer.fullName}`,
    body: `${customer.fullName} requested moving to ${formattedWhen}.${cleanedReason ? ` Note: ${cleanedReason}` : ""}`,
    linkPath: appt.employee_id ? "/my-day" : "/appointments",
  });

  revalidatePath("/account");
  revalidatePath("/appointments");
  revalidatePath("/my-day");
  revalidatePath("/notifications");
  return { success: true };
}

export async function cancelRescheduleRequestAction(
  requestId: string,
): Promise<ActionResult> {
  const customer = await getCustomerSession();
  if (!customer) {
    return { success: false, error: "Unauthorized" };
  }
  if (!UUID_RE.test(requestId)) {
    return { success: false, error: "Invalid request." };
  }

  await query(
    `UPDATE public.appointment_reschedule_requests
     SET status = 'cancelled', decided_at = now()
     WHERE id = $1 AND salon_id = $2 AND customer_id = $3 AND status = 'pending'`,
    [requestId, customer.salonId, customer.id],
  );

  revalidatePath("/account");
  revalidatePath("/appointments");
  revalidatePath("/my-day");
  return { success: true };
}
