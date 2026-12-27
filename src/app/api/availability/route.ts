import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { getAvailableSlotsForDate } from "@/features/appointments/services/availability.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") ?? "";
  const serviceIdsParam = searchParams.get("serviceIds") ?? "";
  const employeeId = searchParams.get("employeeId") ?? "any";
  const excludeAppointmentId =
    searchParams.get("excludeAppointmentId") ?? undefined;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid date." }, { status: 400 });
  }

  const serviceIds = serviceIdsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (serviceIds.length === 0) {
    return NextResponse.json({
      slots: [],
      totalDurationMinutes: 0,
      bufferMinutes: 0,
      bookedTotal: 0,
    });
  }

  const result = await getAvailableSlotsForDate({
    salonId: session.salonId,
    date,
    serviceIds,
    employeeId,
    timezone: session.timezone,
    excludeAppointmentId,
  });

  return NextResponse.json(result);
}
