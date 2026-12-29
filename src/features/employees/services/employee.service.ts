import { query } from "@/lib/db/pool";
import type {
  AttendanceRecord,
  CommissionLedgerItem,
  EmployeeProfileRecord,
} from "../types/employee.types";

export async function listEmployeeProfiles(
  salonId: string,
): Promise<EmployeeProfileRecord[]> {
  const { rows } = await query<{
    id: string;
    user_id: string | null;
    login_email: string | null;
    login_role: string | null;
    login_is_active: boolean;
    last_login_at: Date | string | null;
    employee_code: string | null;
    full_name: string;
    title: string | null;
    phone: string | null;
    email: string | null;
    bio: string | null;
    avatar_url: string | null;
    compensation_model: EmployeeProfileRecord["compensation_model"];
    base_salary: string;
    default_commission_pct: string;
    joined_on: Date | string | null;
    is_bookable: boolean;
    is_active: boolean;
    completed_appointments: string;
    booked_revenue: string;
    accrued_commission: string;
    paid_commission: string;
  }>(
    `SELECT e.id, e.user_id, u.email AS login_email, sm.role::text AS login_role,
            (COALESCE(sm.is_active, false) AND COALESCE(u.is_active, false)) AS login_is_active,
            u.last_login_at,
            e.employee_code, e.full_name, e.title, e.phone, e.email, e.bio,
            e.avatar_url, e.compensation_model, e.base_salary, e.default_commission_pct,
            e.joined_on, e.is_bookable, e.is_active,
            COALESCE(ap.completed_count, 0)::text AS completed_appointments,
            COALESCE(ap.booked_revenue, 0)::text AS booked_revenue,
            COALESCE(cm.accrued_amount, 0)::text AS accrued_commission,
            COALESCE(cm.paid_amount, 0)::text AS paid_commission
     FROM public.employees e
     LEFT JOIN public.users u ON u.id = e.user_id
     LEFT JOIN public.salon_members sm ON sm.user_id = e.user_id AND sm.salon_id = e.salon_id
     LEFT JOIN (
       SELECT employee_id,
              COUNT(*) FILTER (WHERE status = 'completed') AS completed_count,
              COALESCE(SUM(booked_total) FILTER (WHERE status = 'completed'), 0) AS booked_revenue
       FROM public.appointments WHERE salon_id = $1 GROUP BY employee_id
     ) ap ON ap.employee_id = e.id
     LEFT JOIN (
       SELECT employee_id,
              COALESCE(SUM(commission_amount) FILTER (WHERE status IN ('accrued','approved')), 0) AS accrued_amount,
              COALESCE(SUM(commission_amount) FILTER (WHERE status = 'paid'), 0) AS paid_amount
       FROM public.commissions WHERE salon_id = $1 GROUP BY employee_id
     ) cm ON cm.employee_id = e.id
     WHERE e.salon_id = $1
     ORDER BY e.is_active DESC, e.full_name ASC`,
    [salonId],
  );

  return rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    login_email: r.login_email,
    login_role: r.login_role,
    login_is_active: Boolean(r.login_is_active),
    last_login_at: r.last_login_at ? new Date(r.last_login_at).toISOString() : null,
    employee_code: r.employee_code,
    full_name: r.full_name,
    title: r.title,
    phone: r.phone,
    email: r.email,
    bio: r.bio,
    avatar_url: r.avatar_url,
    compensation_model: r.compensation_model,
    base_salary: Number(r.base_salary),
    default_commission_pct: Number(r.default_commission_pct),
    joined_on: r.joined_on ? new Date(r.joined_on).toISOString().slice(0, 10) : null,
    is_bookable: Boolean(r.is_bookable),
    is_active: Boolean(r.is_active),
    completed_appointments: Number(r.completed_appointments),
    booked_revenue: Number(r.booked_revenue),
    accrued_commission: Number(r.accrued_commission),
    paid_commission: Number(r.paid_commission),
  }));
}

export async function listCommissions(
  salonId: string,
): Promise<CommissionLedgerItem[]> {
  const { rows } = await query<{
    id: string;
    employee_id: string;
    employee_name: string;
    invoice_id: string;
    invoice_number: string;
    base_amount: string;
    commission_pct: string;
    commission_amount: string;
    status: CommissionLedgerItem["status"];
    paid_at: Date | string | null;
    created_at: Date | string;
  }>(
    `SELECT c.id, c.employee_id, e.full_name AS employee_name,
            c.invoice_id, i.invoice_number, c.base_amount,
            c.commission_pct, c.commission_amount, c.status,
            c.paid_at, c.created_at
     FROM public.commissions c
     JOIN public.employees e ON e.id = c.employee_id
     JOIN public.invoices i ON i.id = c.invoice_id
     WHERE c.salon_id = $1
     ORDER BY c.created_at DESC
     LIMIT 100`,
    [salonId],
  );

  return rows.map((r) => ({
    ...r,
    base_amount: Number(r.base_amount),
    commission_pct: Number(r.commission_pct),
    commission_amount: Number(r.commission_amount),
    paid_at: r.paid_at ? new Date(r.paid_at).toISOString() : null,
    created_at: new Date(r.created_at).toISOString(),
  }));
}

export async function listRecentAttendance(
  salonId: string,
): Promise<AttendanceRecord[]> {
  const { rows } = await query<{
    id: string;
    employee_id: string;
    employee_name: string;
    work_date: Date | string;
    check_in_at: Date | string | null;
    check_out_at: Date | string | null;
    status: AttendanceRecord["status"];
    notes: string | null;
  }>(
    `SELECT a.id, a.employee_id, e.full_name AS employee_name,
            a.work_date, a.check_in_at, a.check_out_at, a.status, a.notes
     FROM public.attendance a
     JOIN public.employees e ON e.id = a.employee_id
     WHERE a.salon_id = $1
     ORDER BY a.work_date DESC, e.full_name ASC
     LIMIT 50`,
    [salonId],
  );

  return rows.map((r) => ({
    ...r,
    work_date: new Date(r.work_date).toISOString().slice(0, 10),
    check_in_at: r.check_in_at ? new Date(r.check_in_at).toISOString() : null,
    check_out_at: r.check_out_at ? new Date(r.check_out_at).toISOString() : null,
  }));
}
