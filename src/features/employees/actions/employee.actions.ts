"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { getPool, query } from "@/lib/db/pool";
import type { ActionResult } from "@/types/common.types";
import {
  attendanceSchema,
  employeeProfileSchema,
} from "../validations/employee.schema";

export async function saveEmployeeProfileAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("employees:manage");
  const rawId = formData.get("id");

  const parsed = employeeProfileSchema.safeParse({
    id: rawId && String(rawId).length > 0 ? String(rawId) : undefined,
    full_name: formData.get("full_name"),
    employee_code: String(formData.get("employee_code") ?? ""),
    title: String(formData.get("title") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    avatar_url: String(formData.get("avatar_url") ?? ""),
    compensation_model: formData.get("compensation_model") ?? "fixed_salary",
    base_salary: formData.get("base_salary") ?? 0,
    default_commission_pct: formData.get("default_commission_pct") ?? 0,
    joined_on: String(formData.get("joined_on") ?? ""),
    is_bookable: formData.get("is_bookable") === "on",
    is_active: formData.get("is_active") === "on",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check employee fields.",
    };
  }

  const values = [
    parsed.data.full_name,
    parsed.data.employee_code || null,
    parsed.data.title || null,
    parsed.data.phone || null,
    parsed.data.email || null,
    parsed.data.bio || null,
    parsed.data.avatar_url || null,
    parsed.data.compensation_model,
    parsed.data.base_salary,
    parsed.data.default_commission_pct,
    parsed.data.joined_on || null,
    parsed.data.is_bookable,
    parsed.data.is_active,
  ];

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    if (parsed.data.id) {
      await client.query(
        `UPDATE public.employees
         SET full_name=$1, employee_code=$2, title=$3, phone=$4, email=$5, bio=$6,
             avatar_url=$7, compensation_model=$8, base_salary=$9, default_commission_pct=$10,
             joined_on=$11, is_bookable=$12, is_active=$13
         WHERE id=$14 AND salon_id=$15`,
        [...values, parsed.data.id, session.salonId],
      );
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "employee.updated",
        entityType: "employees",
        entityId: parsed.data.id,
        afterState: { full_name: parsed.data.full_name, compensation_model: parsed.data.compensation_model },
      });
    } else {
      const empRes = await client.query<{ id: string }>(
        `INSERT INTO public.employees (
           salon_id, branch_id, full_name, employee_code, title, phone, email, bio,
           avatar_url, compensation_model, base_salary, default_commission_pct, joined_on, is_bookable, is_active
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING id`,
        [session.salonId, session.branchId, ...values],
      );
      const empId = empRes.rows[0]!.id;
      if (session.branchId) {
        for (let day = 0; day <= 6; day++) {
          await client.query(
            `INSERT INTO public.employee_schedules (
               salon_id, branch_id, employee_id, day_of_week, start_time, end_time,
               break_start_time, break_end_time, is_working_day
             ) VALUES ($1,$2,$3,$4,'10:00','19:30','13:30','14:00',$5)
             ON CONFLICT (employee_id, day_of_week) DO NOTHING`,
            [session.salonId, session.branchId, empId, day, day !== 1],
          );
        }
      }
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "employee.created",
        entityType: "employees",
        entityId: empId,
        afterState: { full_name: parsed.data.full_name },
      });
    }
    await client.query("COMMIT");
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not save employee profile." };
  } finally {
    client.release();
  }

  revalidatePath("/employees");
  revalidatePath("/appointments");
  revalidatePath("/stylists");
  revalidatePath("/");
  return { success: true };
}

export async function recordAttendanceAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("employees:manage");

  const parsed = attendanceSchema.safeParse({
    employee_id: formData.get("employee_id"),
    work_date: formData.get("work_date"),
    status: formData.get("status"),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.success || !session.branchId) {
    return { success: false, error: "Check attendance details." };
  }

  try {
    await query(
      `INSERT INTO public.attendance (salon_id, branch_id, employee_id, work_date, status, notes)
       VALUES ($1,$2,$3,$4,$5,NULLIF($6,''))
       ON CONFLICT (employee_id, work_date) DO UPDATE SET
         status = EXCLUDED.status,
         notes = EXCLUDED.notes`,
      [
        session.salonId,
        session.branchId,
        parsed.data.employee_id,
        parsed.data.work_date,
        parsed.data.status,
        parsed.data.notes ?? "",
      ],
    );
  } catch {
    return { success: false, error: "Could not record attendance." };
  }

  revalidatePath("/employees");
  return { success: true };
}

export async function updateCommissionStatusAction(
  commissionId: string,
  nextStatus: "approved" | "paid",
): Promise<ActionResult> {
  const session = await requirePermission("employees:manage");
  try {
    await query(
      `UPDATE public.commissions
       SET status = $1,
           paid_at = CASE WHEN $1 = 'paid' THEN COALESCE(paid_at, now()) ELSE paid_at END
       WHERE id = $2 AND salon_id = $3`,
      [nextStatus, commissionId, session.salonId],
    );
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: `commission.${nextStatus}`,
      entityType: "commissions",
      entityId: commissionId,
      afterState: { status: nextStatus },
    });
  } catch {
    return { success: false, error: "Could not update commission status." };
  }

  revalidatePath("/employees");
  return { success: true };
}
