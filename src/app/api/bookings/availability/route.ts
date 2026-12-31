import { NextResponse } from "next/server";
import { getPublicSalon } from "@/lib/db/public-salon";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { getAvailableSlotsForDate } from "@/features/appointments/services/availability.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0] ??
    "local";

  if (!checkRateLimit(`pub-avail:${ip}`, 60, 60_000).allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429 },
    );
  }

  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("salon") ?? undefined;
  const date = searchParams.get("date") ?? "";
  const serviceIds = (searchParams.get("serviceIds") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const employeeId = searchParams.get("employeeId") ?? "any";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || serviceIds.length === 0) {
    return NextResponse.json({
      slots: [],
      totalDurationMinutes: 0,
      bufferMinutes: 0,
      bookedTotal: 0,
    });
  }

  const salon = await getPublicSalon(slug);
  if (!salon) {
    return NextResponse.json({ error: "Salon not found." }, { status: 404 });
  }

  const result = await getAvailableSlotsForDate({
    salonId: salon.id,
    date,
    serviceIds,
    employeeId,
    timezone: salon.timezone,
    earliestStartMs: Date.now(),
  });

  return NextResponse.json(result);
}
