import type { Metadata } from "next";
import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { query } from "@/lib/db/pool";
import { MyDayClient, type MyDayPendingRequest } from "./MyDayClient";
import {
  RescheduleRequestsPanel,
  type PendingRescheduleRequestItem,
} from "@/features/appointments/components/RescheduleRequestsPanel";

export const metadata: Metadata = {
  title: "My Day",
};

export default async function MyDayPage() {
  const session = await requireSession();

  const empRes = await query<{
    id: string;
    full_name: string;
    title: string | null;
  }>(
    `SELECT id, full_name, title
     FROM public.employees
     WHERE user_id = $1 AND salon_id = $2 AND is_active = true
     LIMIT 1`,
    [session.userId, session.salonId],
  );
  const employee = empRes.rows[0] ?? null;

  const todayDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: session.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  if (!employee) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-[var(--color-obsidian-espresso)]">
            My day
            <span className="text-[var(--color-signal-terracotta)]">.</span>
          </h1>
          <p className="text-[14px] text-muted-coffee">
            Personal attendance and assigned chairs.
          </p>
        </div>

        <div className="max-w-lg rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/12 bg-warm-white p-7 space-y-3">
          <p className="font-display text-[18px] font-semibold text-[var(--color-obsidian-espresso)]">
            No employee profile linked
          </p>
          <p className="text-[13.5px] leading-relaxed text-muted-coffee">
            Link a staff login to an employee profile in Employees so team
            members can check in, accept booking requests, and manage their own
            appointments here.
          </p>
          <Link
            href="/employees"
            className="inline-flex h-10 items-center rounded-[var(--radius-control)] bg-[var(--color-signal-terracotta)] px-4 text-[13px] font-semibold text-warm-white hover:bg-[var(--color-signal-terracotta-hover)] transition-colors"
          >
            Go to Employees
          </Link>
        </div>
      </div>
    );
  }

  const [attRes, pendingRes, apptRes, rescheduleRes] = await Promise.all([
    query<{
      work_date: Date | string;
      status: string;
      check_in_at: Date | string | null;
      check_out_at: Date | string | null;
      notes: string | null;
    }>(
      `SELECT work_date, status::text AS status, check_in_at, check_out_at, notes
       FROM public.attendance
       WHERE salon_id = $1 AND employee_id = $2
       ORDER BY work_date DESC
       LIMIT 14`,
      [session.salonId, employee.id],
    ),
    query<{
      id: string;
      starts_at: Date | string;
      booked_total: string;
      customer_name: string;
      customer_phone: string;
      employee_id: string | null;
      services_summary: string | null;
      total_minutes: string;
    }>(
      `SELECT
         a.id,
         a.starts_at,
         a.booked_total,
         c.full_name AS customer_name,
         c.phone AS customer_phone,
         a.employee_id,
         string_agg(aps.service_name_snapshot, ', ' ORDER BY aps.created_at) AS services_summary,
         COALESCE(SUM(aps.duration_minutes_snapshot), 0)::text AS total_minutes
       FROM public.appointments a
       JOIN public.customers c ON c.id = a.customer_id
       LEFT JOIN public.appointment_services aps ON aps.appointment_id = a.id
       WHERE a.salon_id = $1
         AND a.status = 'booked'
         AND a.ends_at >= now()
         AND (
           a.employee_id = $2
           OR (a.employee_id IS NULL AND $2 = ANY(a.candidate_employee_ids))
         )
       GROUP BY a.id, c.full_name, c.phone
       ORDER BY a.starts_at ASC
       LIMIT 25`,
      [session.salonId, employee.id],
    ),
    query<{
      id: string;
      starts_at: Date | string;
      status: string;
      booked_total: string;
      customer_name: string;
      customer_phone: string;
      services_summary: string | null;
      total_minutes: string;
      local_date: string;
    }>(
      `SELECT
         a.id,
         a.starts_at,
         a.status::text AS status,
         a.booked_total,
         c.full_name AS customer_name,
         c.phone AS customer_phone,
         string_agg(aps.service_name_snapshot, ', ' ORDER BY aps.created_at) AS services_summary,
         COALESCE(SUM(aps.duration_minutes_snapshot), 0)::text AS total_minutes,
         to_char(a.starts_at AT TIME ZONE $3, 'YYYY-MM-DD') AS local_date
       FROM public.appointments a
       JOIN public.customers c ON c.id = a.customer_id
       LEFT JOIN public.appointment_services aps ON aps.appointment_id = a.id
       WHERE a.salon_id = $1
         AND a.employee_id = $2
         AND a.status NOT IN ('cancelled', 'no_show')
         AND to_char(a.starts_at AT TIME ZONE $3, 'YYYY-MM-DD') >= $4
         AND a.starts_at <= now() + interval '8 days'
       GROUP BY a.id, c.full_name, c.phone
       ORDER BY a.starts_at ASC
       LIMIT 40`,
      [session.salonId, employee.id, session.timezone, todayDate],
    ),
    query<{
      id: string;
      appointment_id: string;
      customer_name: string;
      stylist_name: string | null;
      services_summary: string | null;
      current_starts_at: Date | string;
      requested_starts_at: Date | string;
      reason: string | null;
    }>(
      `SELECT r.id,
              r.appointment_id,
              c.full_name AS customer_name,
              e.full_name AS stylist_name,
              string_agg(aps.service_name_snapshot, ', ' ORDER BY aps.created_at) AS services_summary,
              a.starts_at AS current_starts_at,
              r.requested_starts_at,
              r.reason
       FROM public.appointment_reschedule_requests r
       JOIN public.appointments a ON a.id = r.appointment_id
       JOIN public.customers c ON c.id = r.customer_id
       LEFT JOIN public.employees e ON e.id = COALESCE(a.employee_id, r.employee_id)
       LEFT JOIN public.appointment_services aps ON aps.appointment_id = a.id
       WHERE r.salon_id = $1
         AND r.status = 'pending'
         AND (
           a.employee_id = $2
           OR r.employee_id = $2
           OR (a.employee_id IS NULL AND $2 = ANY(a.candidate_employee_ids))
         )
       GROUP BY r.id, c.full_name, e.full_name, a.starts_at
       ORDER BY r.created_at ASC
       LIMIT 25`,
      [session.salonId, employee.id],
    ),
  ]);

  const recentAttendance = attRes.rows.map((r) => ({
    workDate:
      r.work_date instanceof Date
        ? r.work_date.toISOString().slice(0, 10)
        : String(r.work_date).slice(0, 10),
    status: r.status,
    checkInAt: r.check_in_at ? new Date(r.check_in_at).toISOString() : null,
    checkOutAt: r.check_out_at ? new Date(r.check_out_at).toISOString() : null,
    notes: r.notes,
  }));

  const todayAttendance =
    recentAttendance.find((r) => r.workDate === todayDate) ?? null;

  const pendingRequests: MyDayPendingRequest[] = pendingRes.rows.map((r) => ({
    id: r.id,
    startsAt: new Date(r.starts_at).toISOString(),
    bookedTotal: Number(r.booked_total),
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    servicesSummary: r.services_summary || "Salon service",
    totalMinutes: Number(r.total_minutes),
    isOpenPool: r.employee_id === null,
  }));

  const appointments = apptRes.rows.map((a) => ({
    id: a.id,
    startsAt: new Date(a.starts_at).toISOString(),
    status: a.status,
    bookedTotal: Number(a.booked_total),
    customerName: a.customer_name,
    customerPhone: a.customer_phone,
    servicesSummary: a.services_summary || "Salon service",
    totalMinutes: Number(a.total_minutes),
    isToday: a.local_date === todayDate,
  }));

  const pendingReschedules: PendingRescheduleRequestItem[] =
    rescheduleRes.rows.map((r) => ({
      id: r.id,
      appointmentId: r.appointment_id,
      customerName: r.customer_name,
      stylistName: r.stylist_name,
      servicesSummary: r.services_summary || "Salon service",
      currentStartsAt: new Date(r.current_starts_at).toISOString(),
      requestedStartsAt: new Date(r.requested_starts_at).toISOString(),
      reason: r.reason,
    }));

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-[var(--color-obsidian-espresso)]">
          Hello, {employee.full_name.trim().split(/\s+/)[0] || employee.full_name}
          <span className="text-[var(--color-signal-terracotta)]">.</span>
        </h1>
        <p className="text-[13.5px] text-muted-coffee">
          {employee.title ? `${employee.title}, ` : ""}
          Mark attendance, accept booking requests, and manage your chairs.
        </p>
      </div>

      <RescheduleRequestsPanel
        requests={pendingReschedules}
        timezone={session.timezone}
      />

      <MyDayClient
        timezone={session.timezone}
        currencyCode={session.currencyCode}
        todayDate={todayDate}
        todayAttendance={todayAttendance}
        recentAttendance={recentAttendance}
        pendingRequests={pendingRequests}
        appointments={appointments}
      />
    </div>
  );
}
