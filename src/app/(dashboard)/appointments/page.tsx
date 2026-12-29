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
  listEmployeeSchedules,
  listSelectableCustomers,
  listSelectableServices,
  listUpcomingLeaves,
  type CalendarViewMode,
} from "@/features/appointments";
import {
  PendingRequestsPanel,
  type AdminPendingRequest,
} from "@/features/appointments/components/PendingRequestsPanel";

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

  const [appointments, allEmployees, schedules, leaves, services, customers, pendingRes] =
    await Promise.all([
      listAppointmentsInRange(
        session.salonId,
        start.toISOString(),
        end.toISOString(),
        restrictedEmployeeId,
      ),
      listBookableEmployees(session.salonId),
      listEmployeeSchedules(session.salonId),
      listUpcomingLeaves(session.salonId),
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

      <AppointmentsClient
        view={view}
        activeDate={activeDate}
        appointments={appointments}
        employees={employees}
        schedules={restrictedEmployeeId ? schedules.filter((s) => s.employee_id === restrictedEmployeeId) : schedules}
        leaves={restrictedEmployeeId ? leaves.filter((l) => l.employee_id === restrictedEmployeeId) : leaves}
        services={services}
        customers={customers}
        currencyCode={session.currencyCode}
        canManage={canManage}
      />
    </div>
  );
}
