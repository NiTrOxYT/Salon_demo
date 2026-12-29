import type { Metadata } from "next";
import { format } from "date-fns";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import {
  EmployeesClient,
  listCommissions,
  listEmployeeProfiles,
  listRecentAttendance,
} from "@/features/employees";

export const metadata: Metadata = {
  title: "Employees",
};

export default async function EmployeesPage() {
  const session = await requireSession();
  const canManage = hasPermission(session.role, "employees:manage");

  const [employees, commissions, attendance] = await Promise.all([
    listEmployeeProfiles(session.salonId),
    listCommissions(session.salonId),
    listRecentAttendance(session.salonId),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-deep-espresso leading-tight">
          Employees
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Manage team profiles, fixed salaries, commission models, daily
          attendance, and commission payouts tracked separately from payroll.
        </p>
      </div>

      <EmployeesClient
        employees={employees}
        commissions={commissions}
        attendance={attendance}
        todayDate={format(new Date(), "yyyy-MM-dd")}
        currencyCode={session.currencyCode}
        timezone={session.timezone}
        currentUserId={session.userId}
        roleNavOverrides={session.roleNavOverrides}
        canManage={canManage}
      />
    </div>
  );
}
