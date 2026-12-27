import type { AvailabilitySlot } from "../types/appointment.types";

export interface TimeRange {
  startMs: number;
  endMs: number;
}

export interface EmployeeAvailabilityInput {
  employeeId: string;
  /** Working window on the requested date (null = not working). */
  workingWindow: TimeRange | null;
  /** Optional break inside the working window. */
  breakWindow: TimeRange | null;
  /** Approved leaves overlapping the date. */
  leaveWindows: TimeRange[];
  /** Existing non-cancelled, non-no-show appointments (start -> blocked_until). */
  bookedWindows: TimeRange[];
}

export interface ComputeSlotsParams {
  /** Requested service duration in minutes (excluding buffer). */
  durationMinutes: number;
  /** Buffer minutes blocked after the service ends. */
  bufferMinutes: number;
  /** Grid step size in minutes (e.g. 15 or 30). */
  slotIntervalMinutes: number;
  /** Employees eligible to fulfill the appointment. */
  employees: EmployeeAvailabilityInput[];
  /** Optional cutoff timestamp; slots starting before this ms value are excluded. */
  earliestStartMs?: number;
  /** Timezone for human-readable slot labels. */
  timezone?: string;
}

export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.startMs < b.endMs && a.endMs > b.startMs;
}

/**
 * Parses a "HH:MM" or "HH:MM:SS" wall-clock time on a YYYY-MM-DD date in an IANA
 * timezone (defaults to Asia/Kolkata) into UTC epoch milliseconds.
 */
export function wallClockToUtcMs(
  dateStr: string,
  timeStr: string,
  timeZone = "Asia/Kolkata",
): number {
  const [yStr, mStr, dStr] = dateStr.split("-");
  const [hhStr, mmStr] = timeStr.split(":");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hhStr ?? 0);
  const minute = Number(mmStr ?? 0);

  // Initial UTC guess matching wall clock numbers
  const guessMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  // Determine timezone offset at that instant via Intl.DateTimeFormat
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const parts = formatter.formatToParts(new Date(guessMs));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const tzHour = get("hour") === 24 ? 0 : get("hour");
  const tzAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    tzHour,
    get("minute"),
    0,
    0,
  );
  const offsetMs = tzAsUtc - guessMs;
  return guessMs - offsetMs;
}

export function formatSlotLabel(ms: number, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(ms))
    .toUpperCase();
}

export function isEmployeeFreeForRange(
  employee: EmployeeAvailabilityInput,
  serviceWindow: TimeRange,
  blockedWindow: TimeRange,
): boolean {
  if (!employee.workingWindow) return false;
  // Service must start and finish inside the working window
  if (
    serviceWindow.startMs < employee.workingWindow.startMs ||
    serviceWindow.endMs > employee.workingWindow.endMs
  ) {
    return false;
  }
  // Must not collide with break window
  if (employee.breakWindow && rangesOverlap(blockedWindow, employee.breakWindow)) {
    return false;
  }
  // Must not collide with any approved leave
  if (employee.leaveWindows.some((leave) => rangesOverlap(blockedWindow, leave))) {
    return false;
  }
  // Must not collide with any existing active appointment (including its buffer)
  if (employee.bookedWindows.some((booked) => rangesOverlap(blockedWindow, booked))) {
    return false;
  }
  return true;
}

/**
 * Pure slot generator supporting single-stylist and "any available stylist" booking.
 */
export function computeAvailableSlots(
  params: ComputeSlotsParams,
): AvailabilitySlot[] {
  const {
    durationMinutes,
    bufferMinutes,
    slotIntervalMinutes,
    employees,
    earliestStartMs,
    timezone = "Asia/Kolkata",
  } = params;

  if (durationMinutes <= 0 || slotIntervalMinutes <= 0 || employees.length === 0) {
    return [];
  }

  const workingEmployees = employees.filter((e) => e.workingWindow !== null);
  if (workingEmployees.length === 0) {
    return [];
  }

  const minStart = Math.min(
    ...workingEmployees.map((e) => e.workingWindow!.startMs),
  );
  const maxEnd = Math.max(
    ...workingEmployees.map((e) => e.workingWindow!.endMs),
  );

  const stepMs = slotIntervalMinutes * 60_000;
  const durationMs = durationMinutes * 60_000;
  const bufferMs = Math.max(0, bufferMinutes) * 60_000;

  const slots: AvailabilitySlot[] = [];

  for (let startMs = minStart; startMs + durationMs <= maxEnd; startMs += stepMs) {
    if (earliestStartMs !== undefined && startMs < earliestStartMs) {
      continue;
    }
    const endMs = startMs + durationMs;
    const blockedEndMs = endMs + bufferMs;

    const serviceWindow: TimeRange = { startMs, endMs };
    const blockedWindow: TimeRange = { startMs, endMs: blockedEndMs };

    const availableEmployeeIds = workingEmployees
      .filter((emp) => isEmployeeFreeForRange(emp, serviceWindow, blockedWindow))
      .map((emp) => emp.employeeId);

    if (availableEmployeeIds.length > 0) {
      slots.push({
        startsAtIso: new Date(startMs).toISOString(),
        endsAtIso: new Date(endMs).toISOString(),
        blockedUntilIso: new Date(blockedEndMs).toISOString(),
        label: formatSlotLabel(startMs, timezone),
        availableEmployeeIds,
      });
    }
  }

  return slots;
}
