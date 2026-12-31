"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { getPool, query } from "@/lib/db/pool";
import { recordAuditLog } from "@/lib/db/audit";
import type { ActionResult } from "@/types/common.types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Allows an admin (appointments:manage) OR the assigned/candidate stylist
 * to accept or decline a customer's reschedule request.
 */
export async function respondToRescheduleRequestAction(
  requestId: string,
  decision: "accept" | "decline",
): Promise<ActionResult> {
  const session = await requireSession();
  if (!UUID_RE.test(requestId)) {
    return { success: false, error: "Invalid reschedule request." };
  }

  const canManageAll = hasPermission(session.role, "appointments:manage");

  let myEmployeeId: string | null = null;
  if (!canManageAll) {
    const empRes = await query<{ id: string }>(
      `SELECT id FROM public.employees
       WHERE user_id = $1 AND salon_id = $2 AND is_active = true
       LIMIT 1`,
      [session.userId, session.salonId],
    );
    myEmployeeId = empRes.rows[0]?.id ?? null;
    if (!myEmployeeId) {
      return { success: false, error: "Not authorized to manage this request." };
    }
  }

  let auditMeta: {
    appointmentId: string;
    newStartsAt?: string;
    decision: string;
  } | null = null;

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const reqRes = await client.query<{
      id: string;
      appointment_id: string;
      employee_id: string | null;
      requested_starts_at: Date | string;
      requested_ends_at: Date | string;
      requested_blocked_until: Date | string;
      status: string;
      appt_employee_id: string | null;
      candidate_employee_ids: string[] | null;
    }>(
      `SELECT r.id,
              r.appointment_id,
              r.employee_id,
              r.requested_starts_at,
              r.requested_ends_at,
              r.requested_blocked_until,
              r.status,
              a.employee_id AS appt_employee_id,
              a.candidate_employee_ids
       FROM public.appointment_reschedule_requests r
       JOIN public.appointments a ON a.id = r.appointment_id
       WHERE r.id = $1 AND r.salon_id = $2
       FOR UPDATE OF r, a`,
      [requestId, session.salonId],
    );

    const reqRow = reqRes.rows[0];
    if (!reqRow || reqRow.status !== "pending") {
      await client.query("ROLLBACK");
      return { success: false, error: "Reschedule request is no longer pending." };
    }

    // Strict stylist isolation if non-admin
    if (!canManageAll && myEmployeeId) {
      const assignedMatches = reqRow.appt_employee_id === myEmployeeId;
      const requestedMatches = reqRow.employee_id === myEmployeeId;
      const candidateMatches =
        !reqRow.appt_employee_id &&
        Array.isArray(reqRow.candidate_employee_ids) &&
        reqRow.candidate_employee_ids.includes(myEmployeeId);
      if (!assignedMatches && !requestedMatches && !candidateMatches) {
        await client.query("ROLLBACK");
        return { success: false, error: "You can only respond to your own appointments." };
      }
    }

    if (decision === "decline") {
      await client.query(
        `UPDATE public.appointment_reschedule_requests
         SET status = 'declined',
             decided_by_user_id = $1,
             decided_at = now()
         WHERE id = $2 AND salon_id = $3`,
        [session.userId, requestId, session.salonId],
      );
      await client.query("COMMIT");
      auditMeta = { appointmentId: reqRow.appointment_id, decision: "declined" };
    } else {
      const assignedEmployeeId =
        reqRow.appt_employee_id ?? myEmployeeId ?? reqRow.employee_id;

      await client.query(
        `UPDATE public.appointments
         SET starts_at = $1,
             ends_at = $2,
             blocked_until = $3,
             employee_id = COALESCE($4, employee_id),
             status = 'confirmed'::public.appointment_status
         WHERE id = $5 AND salon_id = $6`,
        [
          new Date(reqRow.requested_starts_at).toISOString(),
          new Date(reqRow.requested_ends_at).toISOString(),
          new Date(reqRow.requested_blocked_until).toISOString(),
          assignedEmployeeId,
          reqRow.appointment_id,
          session.salonId,
        ],
      );

      if (assignedEmployeeId) {
        await client.query(
          `UPDATE public.appointment_services
           SET employee_id = $1
           WHERE appointment_id = $2 AND salon_id = $3`,
          [assignedEmployeeId, reqRow.appointment_id, session.salonId],
        );
      }

      await client.query(
        `UPDATE public.appointment_reschedule_requests
         SET status = 'approved',
             decided_by_user_id = $1,
             decided_at = now()
         WHERE id = $2 AND salon_id = $3`,
        [session.userId, requestId, session.salonId],
      );

      await client.query("COMMIT");
      auditMeta = {
        appointmentId: reqRow.appointment_id,
        newStartsAt: new Date(reqRow.requested_starts_at).toISOString(),
        decision: "approved",
      };
    }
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
        error: "That slot now conflicts with another appointment.",
      };
    }
    return { success: false, error: "Could not process reschedule request." };
  } finally {
    client.release();
  }

  if (auditMeta) {
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action:
        auditMeta.decision === "approved"
          ? "appointment.reschedule_approved"
          : "appointment.reschedule_declined",
      entityType: "appointments",
      entityId: auditMeta.appointmentId,
      afterState: auditMeta.newStartsAt
        ? { starts_at: auditMeta.newStartsAt }
        : undefined,
    });
  }

  revalidatePath("/account");
  revalidatePath("/appointments");
  revalidatePath("/my-day");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  return { success: true };
}
