"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { recordAuditLog } from "@/lib/db/audit";
import { getPool, query } from "@/lib/db/pool";
import {
  ACTIVE_NAV_ITEMS,
  CONFIGURABLE_NAV_ROLES,
  type RoleNavOverrides,
} from "@/config/navigation.config";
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

  let auditEntry: {
    action: string;
    entityId: string;
    afterState: Record<string, unknown>;
  } | null = null;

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
      auditEntry = {
        action: "employee.updated",
        entityId: parsed.data.id,
        afterState: {
          full_name: parsed.data.full_name,
          compensation_model: parsed.data.compensation_model,
        },
      };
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
      auditEntry = {
        action: "employee.created",
        entityId: empId,
        afterState: { full_name: parsed.data.full_name },
      };
    }
    await client.query("COMMIT");
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not save employee profile." };
  } finally {
    client.release();
  }

  if (auditEntry) {
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: auditEntry.action,
      entityType: "employees",
      entityId: auditEntry.entityId,
      afterState: auditEntry.afterState,
    });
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

const staffLoginSchema = z.object({
  employee_id: z.string().uuid("Select a valid employee."),
  email: z.string().trim().email("Enter a valid login email.").max(120),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128)
    .optional()
    .or(z.literal("")),
  role: z.enum(["stylist", "receptionist", "admin", "accountant", "inventory_manager"]),
});

export async function setEmployeeLoginAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("employees:manage");

  const parsed = staffLoginSchema.safeParse({
    employee_id: formData.get("employee_id"),
    email: formData.get("email"),
    password: String(formData.get("password") ?? ""),
    role: formData.get("role") ?? "stylist",
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check login details.",
    };
  }

  let loginAudit: { action: string; entityId: string; email: string } | null = null;
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const empRes = await client.query<{
      id: string;
      full_name: string;
      branch_id: string | null;
      user_id: string | null;
    }>(
      `SELECT id, full_name, branch_id, user_id
       FROM public.employees
       WHERE id = $1 AND salon_id = $2
       LIMIT 1`,
      [parsed.data.employee_id, session.salonId],
    );
    const emp = empRes.rows[0];
    if (!emp) {
      await client.query("ROLLBACK");
      return { success: false, error: "Employee not found." };
    }

    const emailLower = parsed.data.email.toLowerCase();

    if (emp.user_id) {
      // Check email uniqueness against other users
      const conflict = await client.query<{ id: string }>(
        `SELECT id FROM public.users WHERE lower(email) = $1 AND id <> $2 LIMIT 1`,
        [emailLower, emp.user_id],
      );
      if (conflict.rows[0]) {
        await client.query("ROLLBACK");
        return { success: false, error: "That email is already used by another account." };
      }

      if (parsed.data.password && parsed.data.password.length >= 8) {
        await client.query(
          `UPDATE public.users SET email = $1, password_hash = $2, is_active = true WHERE id = $3`,
          [emailLower, hashPassword(parsed.data.password), emp.user_id],
        );
      } else {
        await client.query(
          `UPDATE public.users SET email = $1, is_active = true WHERE id = $2`,
          [emailLower, emp.user_id],
        );
      }

      await client.query(
        `INSERT INTO public.salon_members (salon_id, user_id, default_branch_id, role, is_active, accepted_at)
         VALUES ($1, $2, $3, $4::public.salon_role, true, now())
         ON CONFLICT (salon_id, user_id) DO UPDATE SET
           role = CASE WHEN public.salon_members.role = 'owner' THEN public.salon_members.role ELSE EXCLUDED.role END,
           is_active = true`,
        [session.salonId, emp.user_id, emp.branch_id ?? session.branchId, parsed.data.role],
      );
    } else {
      if (!parsed.data.password || parsed.data.password.length < 8) {
        await client.query("ROLLBACK");
        return {
          success: false,
          error: "Enter a password (at least 8 characters) to create this login.",
        };
      }

      const existing = await client.query<{ id: string }>(
        `SELECT id FROM public.users WHERE lower(email) = $1 LIMIT 1`,
        [emailLower],
      );
      if (existing.rows[0]) {
        await client.query("ROLLBACK");
        return {
          success: false,
          error: "That email is already registered. Choose a different email.",
        };
      }

      const userRes = await client.query<{ id: string }>(
        `INSERT INTO public.users (email, password_hash, full_name, is_active)
         VALUES ($1, $2, $3, true)
         RETURNING id`,
        [emailLower, hashPassword(parsed.data.password), emp.full_name],
      );
      const userId = userRes.rows[0]!.id;

      await client.query(
        `INSERT INTO public.salon_members (salon_id, user_id, default_branch_id, role, is_active, accepted_at)
         VALUES ($1, $2, $3, $4::public.salon_role, true, now())`,
        [session.salonId, userId, emp.branch_id ?? session.branchId, parsed.data.role],
      );

      await client.query(
        `UPDATE public.employees SET user_id = $1 WHERE id = $2 AND salon_id = $3`,
        [userId, emp.id, session.salonId],
      );
    }

    await client.query("COMMIT");
    loginAudit = {
      action: emp.user_id ? "employee.login_updated" : "employee.login_created",
      entityId: emp.id,
      email: emailLower,
    };
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not save employee login." };
  } finally {
    client.release();
  }

  if (loginAudit) {
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: loginAudit.action,
      entityType: "employees",
      entityId: loginAudit.entityId,
      afterState: { email: loginAudit.email, role: parsed.data.role },
    });
  }

  revalidatePath("/employees");
  revalidatePath("/my-day");
  return { success: true };
}

export async function setEmployeeLoginActiveAction(
  employeeId: string,
  nextActive: boolean,
): Promise<ActionResult> {
  const session = await requirePermission("employees:manage");

  let toggleAuditId: string | null = null;
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const empRes = await client.query<{
      id: string;
      user_id: string | null;
      role: string | null;
    }>(
      `SELECT e.id, e.user_id, sm.role::text AS role
       FROM public.employees e
       LEFT JOIN public.salon_members sm ON sm.user_id = e.user_id AND sm.salon_id = e.salon_id
       WHERE e.id = $1 AND e.salon_id = $2
       LIMIT 1`,
      [employeeId, session.salonId],
    );
    const emp = empRes.rows[0];
    if (!emp || !emp.user_id) {
      await client.query("ROLLBACK");
      return { success: false, error: "Employee does not have a login account." };
    }
    if (!nextActive && emp.user_id === session.userId) {
      await client.query("ROLLBACK");
      return { success: false, error: "You cannot disable your own login." };
    }
    if (!nextActive && emp.role === "owner") {
      await client.query("ROLLBACK");
      return { success: false, error: "Owner login cannot be disabled here." };
    }

    await client.query(
      `UPDATE public.salon_members SET is_active = $1 WHERE salon_id = $2 AND user_id = $3`,
      [nextActive, session.salonId, emp.user_id],
    );
    if (!nextActive) {
      await client.query(
        `UPDATE public.user_sessions SET revoked_at = now()
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [emp.user_id],
      );
    }

    await client.query("COMMIT");
    toggleAuditId = emp.id;
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not update login status." };
  } finally {
    client.release();
  }

  if (toggleAuditId) {
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: nextActive ? "employee.login_enabled" : "employee.login_disabled",
      entityType: "employees",
      entityId: toggleAuditId,
      afterState: { is_active: nextActive },
    });
  }

  revalidatePath("/employees");
  revalidatePath("/my-day");
  return { success: true };
}

export async function saveRoleNavOverridesAction(
  overrides: RoleNavOverrides,
): Promise<ActionResult> {
  const session = await requirePermission("employees:manage");

  const validHrefs = new Set(ACTIVE_NAV_ITEMS.map((item) => item.href));
  const sanitized: RoleNavOverrides = {};

  for (const role of CONFIGURABLE_NAV_ROLES) {
    const rawList = overrides[role];
    if (!Array.isArray(rawList)) continue;
    sanitized[role] = Array.from(
      new Set(rawList.filter((href): href is string => typeof href === "string" && validHrefs.has(href))),
    );
  }

  try {
    await query(
      `INSERT INTO public.business_settings (salon_id, role_nav_overrides)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (salon_id) DO UPDATE SET
         role_nav_overrides = EXCLUDED.role_nav_overrides`,
      [session.salonId, JSON.stringify(sanitized)],
    );

    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "roles.nav_overrides_updated",
      entityType: "business_settings",
      entityId: session.salonId,
      afterState: sanitized,
    });
  } catch {
    return { success: false, error: "Could not save tab permissions." };
  }

  revalidatePath("/", "layout");
  revalidatePath("/employees");
  return { success: true };
}
