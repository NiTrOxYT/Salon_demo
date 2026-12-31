import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeAvailableSlots,
  isEmployeeFreeForRange,
  wallClockToUtcMs,
} from "../../src/features/appointments/services/availability.engine";

describe("Availability engine", () => {
  const date = "2026-12-28";
  const tz = "Asia/Kolkata";
  const workStart = wallClockToUtcMs(date, "10:00", tz);
  const workEnd = wallClockToUtcMs(date, "13:00", tz);
  const breakStart = wallClockToUtcMs(date, "11:30", tz);
  const breakEnd = wallClockToUtcMs(date, "12:00", tz);

  it("excludes existing appointments, buffer time, and breaks", () => {
    const slots = computeAvailableSlots({
      durationMinutes: 60,
      bufferMinutes: 15,
      slotIntervalMinutes: 30,
      timezone: tz,
      employees: [
        {
          employeeId: "emp-1",
          workingWindow: { startMs: workStart, endMs: workEnd },
          breakWindow: { startMs: breakStart, endMs: breakEnd },
          leaveWindows: [],
          bookedWindows: [
            {
              startMs: wallClockToUtcMs(date, "10:00", tz),
              endMs: wallClockToUtcMs(date, "11:00", tz),
            },
          ],
        },
      ],
    });

    // Only 12:00 -> 13:00 should fit cleanly after 10-11 booking & 11:30-12 break
    assert.equal(slots.length, 1);
    assert.equal(
      slots[0]?.startsAtIso,
      new Date(wallClockToUtcMs(date, "12:00", tz)).toISOString(),
    );
  });

  it("blocks entire day when stylist has approved leave", () => {
    const slots = computeAvailableSlots({
      durationMinutes: 30,
      bufferMinutes: 0,
      slotIntervalMinutes: 30,
      timezone: tz,
      employees: [
        {
          employeeId: "emp-1",
          workingWindow: { startMs: workStart, endMs: workEnd },
          breakWindow: null,
          leaveWindows: [{ startMs: workStart, endMs: workEnd }],
          bookedWindows: [],
        },
      ],
    });
    assert.equal(slots.length, 0);
  });

  it("supports 'any available stylist' pooling across employees", () => {
    const slots = computeAvailableSlots({
      durationMinutes: 60,
      bufferMinutes: 0,
      slotIntervalMinutes: 60,
      timezone: tz,
      employees: [
        {
          employeeId: "emp-1",
          workingWindow: { startMs: workStart, endMs: workEnd },
          breakWindow: null,
          leaveWindows: [],
          bookedWindows: [
            {
              startMs: wallClockToUtcMs(date, "10:00", tz),
              endMs: wallClockToUtcMs(date, "11:00", tz),
            },
          ],
        },
        {
          employeeId: "emp-2",
          workingWindow: { startMs: workStart, endMs: workEnd },
          breakWindow: null,
          leaveWindows: [],
          bookedWindows: [],
        },
      ],
    });

    assert.equal(slots.length, 3);
    assert.deepEqual(slots[0]?.availableEmployeeIds, ["emp-2"]);
    assert.deepEqual(slots[1]?.availableEmployeeIds, ["emp-1", "emp-2"]);
  });

  it("detects overlap with existing buffer window", () => {
    const isFree = isEmployeeFreeForRange(
      {
        employeeId: "emp-1",
        workingWindow: { startMs: workStart, endMs: workEnd },
        breakWindow: null,
        leaveWindows: [],
        bookedWindows: [
          // 10:00 service + 15 min buffer until 10:45
          {
            startMs: wallClockToUtcMs(date, "10:00", tz),
            endMs: wallClockToUtcMs(date, "10:45", tz),
          },
        ],
      },
      {
        startMs: wallClockToUtcMs(date, "10:30", tz),
        endMs: wallClockToUtcMs(date, "11:00", tz),
      },
      {
        startMs: wallClockToUtcMs(date, "10:30", tz),
        endMs: wallClockToUtcMs(date, "11:00", tz),
      },
    );
    assert.equal(isFree, false);
  });

  it("excludes slots starting before earliestStartMs cutoff", () => {
    const cutoff = wallClockToUtcMs(date, "11:00", tz);
    const slots = computeAvailableSlots({
      durationMinutes: 30,
      bufferMinutes: 0,
      slotIntervalMinutes: 30,
      earliestStartMs: cutoff,
      timezone: tz,
      employees: [
        {
          employeeId: "emp-1",
          workingWindow: { startMs: workStart, endMs: workEnd },
          breakWindow: null,
          leaveWindows: [],
          bookedWindows: [],
        },
      ],
    });
    assert.ok(slots.length > 0);
    assert.equal(
      slots[0]?.startsAtIso,
      new Date(cutoff).toISOString(),
    );
    assert.ok(slots.every((s) => new Date(s.startsAtIso).getTime() >= cutoff));
  });
});
