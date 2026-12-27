"use client";

import { useActionState, useState } from "react";
import { CalendarOff, CheckCircle2, Plus, UserPlus } from "lucide-react";
import {
  addEmployeeLeaveAction,
  addQuickEmployeeAction,
  updateEmployeeScheduleAction,
} from "../actions/appointment.actions";
import type {
  BookableEmployee,
  EmployeeLeaveWindow,
  EmployeeScheduleRule,
} from "../types/appointment.types";
import { formatShortDate } from "@/lib/formatting/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ActionResult } from "@/types/common.types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const initialResult: ActionResult = { success: false };

interface StaffSchedulesPanelProps {
  employees: BookableEmployee[];
  schedules: EmployeeScheduleRule[];
  leaves: EmployeeLeaveWindow[];
  canManage: boolean;
}

export function StaffSchedulesPanel({
  employees,
  schedules,
  leaves,
  canManage,
}: StaffSchedulesPanelProps) {
  const [selectedEmpId, setSelectedEmpId] = useState(employees[0]?.id ?? "");
  const [empDialogOpen, setEmpDialogOpen] = useState(false);

  const [empState, empAction, isAddingEmp] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await addQuickEmployeeAction(prev, fd);
      if (res.success) setEmpDialogOpen(false);
      return res;
    },
    initialResult,
  );
  const [schedState, schedAction, isSavingSched] = useActionState(
    updateEmployeeScheduleAction,
    initialResult,
  );
  const [leaveState, leaveAction, isSavingLeave] = useActionState(
    addEmployeeLeaveAction,
    initialResult,
  );

  const activeEmpId = selectedEmpId || employees[0]?.id || "";
  const empSchedules = schedules.filter((s) => s.employee_id === activeEmpId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {employees.map((emp) => (
            <button
              key={emp.id}
              type="button"
              onClick={() => setSelectedEmpId(emp.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeEmpId === emp.id
                  ? "border-caramel bg-caramel text-warm-white"
                  : "border-border bg-warm-white text-deep-espresso hover:border-caramel"
              }`}
            >
              {emp.full_name}
            </button>
          ))}
        </div>

        {canManage ? (
          <Button type="button" size="sm" onClick={() => setEmpDialogOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Stylist
          </Button>
        ) : null}
      </div>

      {employees.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={UserPlus}
            title="No stylists added yet"
            description="Add at least one stylist with working hours so the booking calendar can calculate available appointment slots."
            action={
              canManage ? (
                <Button type="button" onClick={() => setEmpDialogOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add First Stylist
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Weekly Schedule Editor */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Weekly Working Hours</CardTitle>
              <CardDescription>
                Working shifts and break windows used by the availability engine.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {schedState.success ? (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-[#CFD8C2] bg-success-soft px-3 py-2 text-xs text-[#435036]"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Schedule updated.
                </div>
              ) : null}
              {schedState.error ? (
                <p role="alert" className="text-xs text-danger">
                  {schedState.error}
                </p>
              ) : null}

              <div className="space-y-2">
                {DAY_NAMES.map((dayName, dayIdx) => {
                  const rule = empSchedules.find((s) => s.day_of_week === dayIdx);
                  return (
                    <form
                      key={`${activeEmpId}-${dayIdx}`}
                      action={schedAction}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-ivory/40 px-3 py-2"
                    >
                      <input type="hidden" name="employee_id" value={activeEmpId} />
                      <input type="hidden" name="day_of_week" value={dayIdx} />
                      <label className="flex w-20 items-center gap-1.5 text-xs font-semibold text-deep-espresso cursor-pointer">
                        <input
                          type="checkbox"
                          name="is_working_day"
                          defaultChecked={rule?.is_working_day ?? dayIdx !== 1}
                          disabled={!canManage}
                          className="h-3.5 w-3.5 accent-caramel"
                        />
                        {dayName}
                      </label>
                      <Input
                        name="start_time"
                        type="time"
                        aria-label={`${dayName} start`}
                        defaultValue={(rule?.start_time ?? "10:00").slice(0, 5)}
                        disabled={!canManage}
                        className="min-h-[34px] w-28 text-xs px-2"
                      />
                      <span className="text-xs text-muted-coffee">to</span>
                      <Input
                        name="end_time"
                        type="time"
                        aria-label={`${dayName} end`}
                        defaultValue={(rule?.end_time ?? "19:00").slice(0, 5)}
                        disabled={!canManage}
                        className="min-h-[34px] w-28 text-xs px-2"
                      />
                      <span className="text-[11px] text-muted-coffee ml-auto hidden sm:inline">
                        Break:
                      </span>
                      <Input
                        name="break_start_time"
                        type="time"
                        aria-label={`${dayName} break start`}
                        defaultValue={(rule?.break_start_time ?? "").slice(0, 5)}
                        disabled={!canManage}
                        className="min-h-[34px] w-24 text-xs px-2"
                      />
                      <Input
                        name="break_end_time"
                        type="time"
                        aria-label={`${dayName} break end`}
                        defaultValue={(rule?.break_end_time ?? "").slice(0, 5)}
                        disabled={!canManage}
                        className="min-h-[34px] w-24 text-xs px-2"
                      />
                      {canManage ? (
                        <Button
                          type="submit"
                          size="sm"
                          variant="outline"
                          disabled={isSavingSched}
                        >
                          Save
                        </Button>
                      ) : null}
                    </form>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Leave Manager */}
          <Card>
            <CardHeader>
              <CardTitle>Approved Leaves</CardTitle>
              <CardDescription>
                Stylists on leave are automatically hidden from booking slots.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {canManage ? (
                <form action={leaveAction} className="space-y-2.5 border-b border-border pb-4">
                  <input type="hidden" name="employee_id" value={activeEmpId} />
                  {leaveState.error ? (
                    <p role="alert" className="text-xs text-danger">
                      {leaveState.error}
                    </p>
                  ) : null}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="lv-start">From</Label>
                      <Input id="lv-start" name="start_date" type="date" required className="min-h-[36px] text-xs" />
                    </div>
                    <div>
                      <Label htmlFor="lv-end">To</Label>
                      <Input id="lv-end" name="end_date" type="date" required className="min-h-[36px] text-xs" />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="lv-reason">Reason</Label>
                    <Input id="lv-reason" name="reason" placeholder="Personal leave / holiday" className="min-h-[36px] text-xs" />
                  </div>
                  <Button type="submit" size="sm" variant="espresso" className="w-full" disabled={isSavingLeave}>
                    <CalendarOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Block Leave Dates
                  </Button>
                </form>
              ) : null}

              {leaves.length === 0 ? (
                <p className="text-xs text-muted-coffee">No upcoming leaves recorded.</p>
              ) : (
                <ul className="space-y-2">
                  {leaves.map((leave) => (
                    <li
                      key={leave.id}
                      className="rounded-lg border border-border bg-ivory/40 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-deep-espresso">
                          {leave.employee_name}
                        </span>
                        <Badge variant="warning">Leave</Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-coffee">
                        {formatShortDate(leave.starts_at)} – {formatShortDate(leave.ends_at)}
                        {leave.reason ? ` · ${leave.reason}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Quick Stylist Dialog */}
      <Dialog open={empDialogOpen} onOpenChange={setEmpDialogOpen}>
        <DialogContent className="w-[min(94vw,28rem)]">
          <DialogHeader>
            <DialogTitle>Add stylist</DialogTitle>
            <DialogDescription>
              Creates a bookable stylist with default weekly hours. Full payroll
              &amp; commissions arrive in Phase 3.
            </DialogDescription>
          </DialogHeader>
          <form action={empAction} className="space-y-4">
            {empState.error ? (
              <p role="alert" className="text-xs text-danger">
                {empState.error}
              </p>
            ) : null}
            <div>
              <Label htmlFor="emp-name">Full name *</Label>
              <Input id="emp-name" name="full_name" placeholder="e.g. Meera Kapoor" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="emp-title">Title</Label>
                <Input id="emp-title" name="title" placeholder="Senior Stylist" />
              </div>
              <div>
                <Label htmlFor="emp-phone">Phone</Label>
                <Input id="emp-phone" name="phone" type="tel" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label htmlFor="emp-start">Start</Label>
                <Input id="emp-start" name="work_start" type="time" defaultValue="10:00" />
              </div>
              <div>
                <Label htmlFor="emp-end">End</Label>
                <Input id="emp-end" name="work_end" type="time" defaultValue="19:00" />
              </div>
              <div>
                <Label htmlFor="emp-off">Day off</Label>
                <Select id="emp-off" name="day_off" defaultValue="1">
                  <option value="-1">None</option>
                  {DAY_NAMES.map((d, idx) => (
                    <option key={d} value={idx}>
                      {d}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setEmpDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isAddingEmp}>
                {isAddingEmp ? "Adding…" : "Add Stylist"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
