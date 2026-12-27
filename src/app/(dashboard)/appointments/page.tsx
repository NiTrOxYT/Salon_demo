import type { Metadata } from "next";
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

  const canManage = hasPermission(session.role, "appointments:manage");

  const [appointments, employees, schedules, leaves, services, customers] =
    await Promise.all([
      listAppointmentsInRange(
        session.salonId,
        start.toISOString(),
        end.toISOString(),
      ),
      listBookableEmployees(session.salonId),
      listEmployeeSchedules(session.salonId),
      listUpcomingLeaves(session.salonId),
      listSelectableServices(session.salonId),
      listSelectableCustomers(session.salonId),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
          Scheduling &amp; Availability
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso leading-tight">
          Appointments
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Day, week, and month views with server-side slot calculation, buffer
          times, leave tracking, and database-level double-booking protection.
        </p>
      </div>

      <AppointmentsClient
        view={view}
        activeDate={activeDate}
        appointments={appointments}
        employees={employees}
        schedules={schedules}
        leaves={leaves}
        services={services}
        customers={customers}
        currencyCode={session.currencyCode}
        canManage={canManage}
      />
    </div>
  );
}
