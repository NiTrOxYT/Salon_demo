"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { getPool } from "@/lib/db/pool";
import { notifyBookingRecipients } from "@/features/notifications/services/notification.service";
import type { ActionResult } from "@/types/common.types";

/**
 * Allows an admin/owner/receptionist to accept a pending online booking request
 * and assign it to a chosen stylist (required when customer picked "Any available").
 */
export async function acceptBookingRequestAsAdminAction(
  appointmentId: string,
  employeeId: string,
): Promise<ActionResult> {
  const session = await requirePermission("appointments:manage");

  const client = await getPool().connect();
  let customerName = "";
  let stylistName = "";
  try {
    await client.query("BEGIN");

    const empRes = await client.query<{ id: string; full_name: string }>(
      `SELECT id, full_name FROM public.employees
       WHERE id = $1 AND salon_id = $2 AND is_active = true
       LIMIT 1`,
      [employeeId, session.salonId],
    );
    if (!empRes.rows[0]) {
      await client.query("ROLLBACK");
      return { success: false, error: "Selected stylist not found." };
    }
    stylistName = empRes.rows[0].full_name;

    const apptRes = await client.query<{ id: string; status: string; customer_name: string }>(
      `SELECT a.id, a.status::text AS status, c.full_name AS customer_name
       FROM public.appointments a
       JOIN public.customers c ON c.id = a.customer_id
       WHERE a.id = $1 AND a.salon_id = $2
       FOR UPDATE OF a`,
      [appointmentId, session.salonId],
    );
    const appt = apptRes.rows[0];
    if (!appt || appt.status !== "booked") {
      await client.query("ROLLBACK");
      return { success: false, error: "Booking request is no longer pending." };
    }
    customerName = appt.customer_name;

    await client.query(
      `UPDATE public.appointments
       SET employee_id = $1,
           status = 'confirmed'::public.appointment_status
       WHERE id = $2 AND salon_id = $3`,
      [employeeId, appointmentId, session.salonId],
    );
    await client.query(
      `UPDATE public.appointment_services
       SET employee_id = $1
       WHERE appointment_id = $2 AND salon_id = $3`,
      [employeeId, appointmentId, session.salonId],
    );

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
        error: `${stylistName} already has an overlapping booking at this time.`,
      };
    }
    return { success: false, error: "Could not confirm booking request." };
  } finally {
    client.release();
  }

  await notifyBookingRecipients({
    salonId: session.salonId,
    employeeIds: [employeeId],
    includeAdmins: false,
    title: `Booking assigned: ${customerName}`,
    body: `An admin confirmed ${customerName}'s appointment and assigned it to you.`,
    linkPath: "/my-day",
  });

  revalidatePath("/appointments");
  revalidatePath("/my-day");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  return { success: true };
}
