import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { query } from "@/lib/db/pool";
import { getAvailableSlotsForDate } from "@/features/appointments/services/availability.service";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const customer = await getCustomerSession();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid appointment." }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ slots: [] });
  }

  const apptRes = await query<{
    id: string;
    employee_id: string | null;
    status: string;
  }>(
    `SELECT id, employee_id, status::text AS status
     FROM public.appointments
     WHERE id = $1 AND salon_id = $2 AND customer_id = $3
     LIMIT 1`,
    [id, customer.salonId, customer.id],
  );
  const appt = apptRes.rows[0];
  if (!appt || (appt.status !== "booked" && appt.status !== "confirmed")) {
    return NextResponse.json({ error: "Appointment not eligible." }, { status: 404 });
  }

  const svcRes = await query<{ service_id: string }>(
    `SELECT service_id FROM public.appointment_services
     WHERE salon_id = $1 AND appointment_id = $2`,
    [customer.salonId, id],
  );
  const serviceIds = svcRes.rows.map((r) => r.service_id);
  if (serviceIds.length === 0) {
    return NextResponse.json({ slots: [] });
  }

  const result = await getAvailableSlotsForDate({
    salonId: customer.salonId,
    date,
    serviceIds,
    employeeId: appt.employee_id ?? "any",
    timezone: customer.timezone,
    excludeAppointmentId: id,
    earliestStartMs: Date.now(),
  });

  return NextResponse.json({ slots: result.slots });
}
