import type { Metadata } from "next";
import Link from "next/link";
import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { query } from "@/lib/db/pool";
import {
  AppointmentsClient,
  listAppointmentsInRange,
  listBookableEmployees,
  listSelectableCustomers,
  listSelectableServices,
  type CalendarViewMode,
} from "@/features/appointments";
import {
  PendingRequestsPanel,
  type AdminPendingRequest,
} from "@/features/appointments/components/PendingRequestsPanel";
import {
  RescheduleRequestsPanel,
  type PendingRescheduleRequestItem,
} from "@/features/appointments/components/RescheduleRequestsPanel";

export const metadata: Metadata = {
  title: "Appointments",
};

interface AppointmentsPageProps {
  searchParams: Promise<{ view?: string; date?: string }>;
}

export default async function AppointmentsPage({
  searchParams,
}: AppointmentsPageProps) {
  const session = await requireSession();
  const params = await searchParams;

  const canViewAll = hasPermission(session.role, "appointments:view_all");
  const canManage = hasPermission(session.role, "appointments:manage");

  // Strict employee isolation: non-admin employees may ONLY ever see their own appointments.
  let restrictedEmployeeId: string | undefined;
  if (!canViewAll) {
    const empRes = await query<{ id: string }>(
      `SELECT id FROM public.employees
       WHERE user_id = $1 AND salon_id = $2 AND is_active = true
       LIMIT 1`,
      [session.userId, session.salonId],
    );
    restrictedEmployeeId = empRes.rows[0]?.id;
    if (!restrictedEmployeeId) {
      return (
        <div className="space-y-4">
          <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[var(--color-obsidian-espresso)]">
            Appointments
          </h1>
          <div className="max-w-lg rounded-[var(--radius-outer)] border border-[var(--color-obsidian-espresso)]/12 bg-warm-white p-6 space-y-3">
            <p className="text-[14px] text-muted-coffee">
              Your staff login is not linked to an employee profile yet, so no
              appointments can be shown. Ask the owner to link your account in
              Employees.
            </p>
            <Link
              href="/my-day"
              className="inline-flex h-9 items-center rounded-[var(--radius-control)] bg-[var(--color-obsidian-espresso)] px-4 text-[13px] font-semibold text-warm-white"
            >
              Go to My Day
            </Link>
          </div>
        </div>
      );
    }
  }

  const view: CalendarViewMode =
    params.view === "week" || params.view === "month" ? params.view : "day";
  const parsedDate = params.date ? parseISO(params.date) : null;
  const anchor = parsedDate && isValid(parsedDate) ? parsedDate : new Date();
  const activeDate = format(anchor, "yyyy-MM-dd");

  const start =
    view === "day"
      ? startOfDay(anchor)
      : view === "week"
        ? startOfWeek(anchor, { weekStartsOn: 1 })
        : startOfMonth(anchor);
  const end =
    view === "day"
      ? endOfDay(anchor)
      : view === "week"
        ? endOfWeek(anchor, { weekStartsOn: 1 })
        : endOfMonth(anchor);

  const [appointments, allEmployees, services, customers, pendingRes, rescheduleRes] =
    await Promise.all([
      listAppointmentsInRange(
        session.salonId,
        start.toISOString(),
        end.toISOString(),
        restrictedEmployeeId,
      ),
      listBookableEmployees(session.salonId),
      listSelectableServices(session.salonId),
      listSelectableCustomers(session.salonId),
      canManage
        ? query<{
            id: string;
            starts_at: Date | string;
            customer_name: string;
            booked_total: string;
            employee_id: string | null;
            candidate_employee_ids: string[] | null;
            services_summary: string | null;
          }>(
            `SELECT a.id, a.starts_at, c.full_name AS customer_name, a.booked_total,
                    a.employee_id, a.candidate_employee_ids,
                    string_agg(aps.service_name_snapshot, ', ' ORDER BY aps.created_at) AS services_summary
             FROM public.appointments a
             JOIN public.customers c ON c.id = a.customer_id
             LEFT JOIN public.appointment_services aps ON aps.appointment_id = a.id
             WHERE a.salon_id = $1
               AND a.status = 'booked'
               AND a.ends_at >= now()
             GROUP BY a.id, c.full_name
             ORDER BY a.starts_at ASC
             LIMIT 25`,
            [session.salonId],
          )
        : Promise.resolve({ rows: [] }),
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
           ${
             restrictedEmployeeId
               ? `AND (a.employee_id = $2 OR r.employee_id = $2 OR (a.employee_id IS NULL AND $2 = ANY(a.candidate_employee_ids)))`
               : ""
           }
         GROUP BY r.id, c.full_name, e.full_name, a.starts_at
         ORDER BY r.created_at ASC
         LIMIT 25`,
        restrictedEmployeeId
          ? [session.salonId, restrictedEmployeeId]
          : [session.salonId],
      ),
    ]);

  const employees = restrictedEmployeeId
    ? allEmployees.filter((e) => e.id === restrictedEmployeeId)
    : allEmployees;

  const pendingRequests: AdminPendingRequest[] = pendingRes.rows.map((r) => ({
    id: r.id,
    startsAt: new Date(r.starts_at).toISOString(),
    customerName: r.customer_name,
    servicesSummary: r.services_summary || "Salon service",
    bookedTotal: Number(r.booked_total),
    assignedEmployeeId: r.employee_id,
    candidateEmployeeIds: Array.isArray(r.candidate_employee_ids)
      ? r.candidate_employee_ids
      : [],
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
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[var(--color-obsidian-espresso)] leading-tight">
          {canViewAll ? "Appointments" : "My Appointments"}
          <span className="text-[var(--color-signal-terracotta)]">.</span>
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          {canViewAll
            ? "Manage schedules, review booking requests, and confirm open chairs."
            : "Showing only appointments assigned to you."}
        </p>
      </div>

      {canManage ? (
        <PendingRequestsPanel
          requests={pendingRequests}
          employees={allEmployees.map((e) => ({ id: e.id, full_name: e.full_name }))}
          timezone={session.timezone}
          currencyCode={session.currencyCode}
        />
      ) : null}

      <RescheduleRequestsPanel
        requests={pendingReschedules}
        timezone={session.timezone}
      />

      <AppointmentsClient
        view={view}
        activeDate={activeDate}
        appointments={appointments}
        employees={employees}
        services={services}
        customers={customers}
        currencyCode={session.currencyCode}
        canManage={canManage}
      />
    </div>
  );
}
