import { query } from "@/lib/db/pool";
import type {
  AppointmentRecord,
  AppointmentServiceItem,
  BookableEmployee,
  EmployeeLeaveWindow,
  EmployeeScheduleRule,
  SelectableCustomer,
  SelectableService,
} from "../types/appointment.types";

export async function listAppointmentsInRange(
  salonId: string,
  startIso: string,
  endIso: string,
  employeeId?: string,
): Promise<AppointmentRecord[]> {
  const params: unknown[] = [salonId, startIso, endIso];
  let employeeClause = "";
  if (employeeId) {
    params.push(employeeId);
    employeeClause = `AND (a.employee_id = $${params.length} OR (a.status = 'booked' AND a.employee_id IS NULL AND $${params.length} = ANY(a.candidate_employee_ids)))`;
  }

  const [apptRes, svcRes] = await Promise.all([
    query<{
      id: string;
      salon_id: string;
      branch_id: string;
      customer_id: string;
      customer_name: string;
      customer_phone: string;
      employee_id: string | null;
      employee_name: string | null;
      candidate_employee_ids: string[] | null;
      source: AppointmentRecord["source"];
      status: AppointmentRecord["status"];
      starts_at: Date | string;
      ends_at: Date | string;
      blocked_until: Date | string;
      booked_total: string;
      notes: string | null;
      cancellation_reason: string | null;
    }>(
      `SELECT a.id, a.salon_id, a.branch_id, a.customer_id,
              c.full_name AS customer_name, c.phone AS customer_phone,
              a.employee_id, e.full_name AS employee_name,
              a.candidate_employee_ids,
              a.source, a.status, a.starts_at, a.ends_at, a.blocked_until,
              a.booked_total, a.notes, a.cancellation_reason
       FROM public.appointments a
       JOIN public.customers c ON c.id = a.customer_id
       LEFT JOIN public.employees e ON e.id = a.employee_id
       WHERE a.salon_id = $1
         AND a.starts_at >= $2
         AND a.starts_at <= $3
         ${employeeClause}
       ORDER BY a.starts_at ASC`,
      params,
    ),
    query<
      AppointmentServiceItem & {
        appointment_id: string;
        price_snapshot: string;
      }
    >(
      `SELECT aps.id, aps.appointment_id, aps.service_id, aps.variant_id,
              aps.service_name_snapshot, aps.price_snapshot,
              aps.duration_minutes_snapshot, aps.buffer_minutes_snapshot
       FROM public.appointment_services aps
       JOIN public.appointments a ON a.id = aps.appointment_id
       WHERE a.salon_id = $1
         AND a.starts_at >= $2
         AND a.starts_at <= $3
         ${employeeClause}`,
      params,
    ),
  ]);

  const servicesByAppt = new Map<string, AppointmentServiceItem[]>();
  for (const row of svcRes.rows) {
    const list = servicesByAppt.get(row.appointment_id) ?? [];
    list.push({
      id: row.id,
      service_id: row.service_id,
      variant_id: row.variant_id,
      service_name_snapshot: row.service_name_snapshot,
      price_snapshot: Number(row.price_snapshot),
      duration_minutes_snapshot: Number(row.duration_minutes_snapshot),
      buffer_minutes_snapshot: Number(row.buffer_minutes_snapshot),
    });
    servicesByAppt.set(row.appointment_id, list);
  }

  return apptRes.rows.map((row) => ({
    id: row.id,
    salon_id: row.salon_id,
    branch_id: row.branch_id,
    customer_id: row.customer_id,
    customer_name: row.customer_name,
    customer_phone: row.customer_phone,
    employee_id: row.employee_id,
    employee_name: row.employee_name,
    candidate_employee_ids: Array.isArray(row.candidate_employee_ids)
      ? row.candidate_employee_ids
      : [],
    source: row.source,
    status: row.status,
    starts_at: new Date(row.starts_at).toISOString(),
    ends_at: new Date(row.ends_at).toISOString(),
    blocked_until: new Date(row.blocked_until).toISOString(),
    booked_total: Number(row.booked_total),
    notes: row.notes,
    cancellation_reason: row.cancellation_reason,
    services: servicesByAppt.get(row.id) ?? [],
  }));
}

export async function listBookableEmployees(
  salonId: string,
): Promise<BookableEmployee[]> {
  const { rows } = await query<BookableEmployee>(
    `SELECT id, full_name, title, phone, is_bookable, is_active
     FROM public.employees
     WHERE salon_id = $1 AND is_active = true
     ORDER BY full_name ASC`,
    [salonId],
  );
  return rows;
}

export async function listEmployeeSchedules(
  salonId: string,
): Promise<EmployeeScheduleRule[]> {
  const { rows } = await query<EmployeeScheduleRule>(
    `SELECT id, employee_id, day_of_week,
            start_time::text, end_time::text,
            break_start_time::text, break_end_time::text,
            is_working_day
     FROM public.employee_schedules
     WHERE salon_id = $1
     ORDER BY employee_id, day_of_week ASC`,
    [salonId],
  );
  return rows;
}

export async function listUpcomingLeaves(
  salonId: string,
): Promise<EmployeeLeaveWindow[]> {
  const { rows } = await query<{
    id: string;
    employee_id: string;
    employee_name: string;
    starts_at: Date | string;
    ends_at: Date | string;
    reason: string | null;
    status: string;
  }>(
    `SELECT l.id, l.employee_id, e.full_name AS employee_name,
            l.starts_at, l.ends_at, l.reason, l.status
     FROM public.employee_leaves l
     JOIN public.employees e ON e.id = l.employee_id
     WHERE l.salon_id = $1
       AND l.status = 'approved'
       AND l.ends_at >= now() - interval '7 days'
     ORDER BY l.starts_at ASC
     LIMIT 30`,
    [salonId],
  );

  return rows.map((row) => ({
    ...row,
    starts_at: new Date(row.starts_at).toISOString(),
    ends_at: new Date(row.ends_at).toISOString(),
  }));
}

export async function listSelectableServices(
  salonId: string,
): Promise<SelectableService[]> {
  const { rows } = await query<{
    id: string;
    name: string;
    price: string;
    duration_minutes: number;
    buffer_minutes: number;
    category_name: string | null;
  }>(
    `SELECT s.id, s.name, s.price, s.duration_minutes, s.buffer_minutes,
            c.name AS category_name
     FROM public.services s
     LEFT JOIN public.service_categories c ON c.id = s.category_id
     WHERE s.salon_id = $1 AND s.is_active = true
     ORDER BY c.sort_order ASC NULLS LAST, s.name ASC`,
    [salonId],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    price: Number(r.price),
    duration_minutes: Number(r.duration_minutes),
    buffer_minutes: Number(r.buffer_minutes),
    category_name: r.category_name,
  }));
}

export async function listSelectableCustomers(
  salonId: string,
): Promise<SelectableCustomer[]> {
  const { rows } = await query<SelectableCustomer>(
    `SELECT id, full_name, phone
     FROM public.customers
     WHERE salon_id = $1
     ORDER BY full_name ASC
     LIMIT 500`,
    [salonId],
  );
  return rows;
}
