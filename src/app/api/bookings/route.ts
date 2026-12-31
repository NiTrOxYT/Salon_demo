import { NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { getAvailableSlotsForDate } from "@/features/appointments/services/availability.service";
import { notifyBookingRecipients } from "@/features/notifications/services/notification.service";

export const dynamic = "force-dynamic";

const publicBookingSchema = z.object({
  salon_slug: z.string().trim().optional(),
  service_ids: z.array(z.string().uuid()).min(1, "Select at least one service."),
  employee_id: z.union([z.string().uuid(), z.literal("any")]),
  starts_at: z.string().datetime({ offset: true, message: "Select a valid time slot." }),
  customer_name: z.string().trim().min(2, "Enter your full name.").max(100),
  customer_phone: z.string().trim().min(6, "Enter a valid phone number.").max(25),
  customer_email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")),
  notes: z.string().trim().max(400).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0] ??
    "local";

  if (!checkRateLimit(`pub-book:${ip}`, 10, 60_000).allowed) {
    return NextResponse.json(
      { error: "Too many booking attempts. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = publicBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Check your booking details." },
      { status: 400 },
    );
  }

  const salon = await getPublicSalon(parsed.data.salon_slug);
  if (!salon || !salon.branch_id) {
    return NextResponse.json(
      { error: "Online booking is currently unavailable for this salon." },
      { status: 404 },
    );
  }

  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: salon.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(parsed.data.starts_at));

  const avail = await getAvailableSlotsForDate({
    salonId: salon.id,
    date: dateStr,
    serviceIds: parsed.data.service_ids,
    employeeId: parsed.data.employee_id,
    timezone: salon.timezone,
    earliestStartMs: Date.now(),
  });

  const targetStartMs = new Date(parsed.data.starts_at).getTime();
  const matchingSlot = avail.slots.find(
    (s) => new Date(s.startsAtIso).getTime() === targetStartMs,
  );

  if (!matchingSlot || matchingSlot.availableEmployeeIds.length === 0) {
    return NextResponse.json(
      { error: "That time slot was just taken. Please pick another slot." },
      { status: 409 },
    );
  }

  const isAnyStylist = parsed.data.employee_id === "any";
  const assignedEmployeeId = isAnyStylist ? null : parsed.data.employee_id;
  const candidateEmployeeIds = isAnyStylist
    ? matchingSlot.availableEmployeeIds
    : [parsed.data.employee_id];

  const loggedInCustomer = await getCustomerSession();

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    let customerId: string;
    if (loggedInCustomer && loggedInCustomer.salonId === salon.id) {
      customerId = loggedInCustomer.id;
    } else {
      // Upsert guest safely by (salon_id, phone) without overwriting registered customer profiles.
      const custRes = await client.query<{ id: string }>(
        `INSERT INTO public.customers (salon_id, preferred_branch_id, full_name, phone, email)
         VALUES ($1,$2,$3,$4,NULLIF($5,''))
         ON CONFLICT (salon_id, phone) DO UPDATE SET
           email = CASE
             WHEN public.customers.password_hash IS NULL AND public.customers.email IS NULL
             THEN COALESCE(NULLIF(EXCLUDED.email,''), public.customers.email)
             ELSE public.customers.email
           END
         RETURNING id`,
        [
          salon.id,
          salon.branch_id,
          parsed.data.customer_name,
          parsed.data.customer_phone,
          parsed.data.customer_email ?? "",
        ],
      );
      customerId = custRes.rows[0]!.id;
    }

    const svcRes = await client.query<{
      id: string;
      name: string;
      price: string;
      duration_minutes: number;
      buffer_minutes: number;
    }>(
      `SELECT id, name, price, duration_minutes, buffer_minutes
       FROM public.services
       WHERE salon_id = $1 AND id = ANY($2::uuid[]) AND is_active = true AND is_bookable_online = true`,
      [salon.id, parsed.data.service_ids],
    );
    if (!svcRes.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Selected services are unavailable." }, { status: 400 });
    }

    const bookedTotal = svcRes.rows.reduce((s, r) => s + Number(r.price), 0);

    const apptRes = await client.query<{ id: string }>(
      `INSERT INTO public.appointments (
         salon_id, branch_id, customer_id, employee_id, candidate_employee_ids,
         source, status, starts_at, ends_at, blocked_until, booked_total, notes
       ) VALUES ($1,$2,$3,$4,$5::uuid[],'online','booked',$6,$7,$8,$9,NULLIF($10,''))
       RETURNING id`,
      [
        salon.id,
        salon.branch_id,
        customerId,
        assignedEmployeeId,
        candidateEmployeeIds,
        matchingSlot.startsAtIso,
        matchingSlot.endsAtIso,
        matchingSlot.blockedUntilIso,
        bookedTotal,
        parsed.data.notes ?? "",
      ],
    );
    const appointmentId = apptRes.rows[0]!.id;

    for (const svc of svcRes.rows) {
      await client.query(
        `INSERT INTO public.appointment_services (
           salon_id, appointment_id, service_id, employee_id,
           service_name_snapshot, price_snapshot, duration_minutes_snapshot, buffer_minutes_snapshot
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          salon.id,
          appointmentId,
          svc.id,
          assignedEmployeeId,
          svc.name,
          Number(svc.price),
          Number(svc.duration_minutes),
          Number(svc.buffer_minutes),
        ],
      );
    }

    await client.query("COMMIT");

    await notifyBookingRecipients({
      salonId: salon.id,
      employeeIds: candidateEmployeeIds,
      title: isAnyStylist
        ? `Open booking request: ${parsed.data.customer_name}`
        : `New booking request: ${parsed.data.customer_name}`,
      body: `${svcRes.rows.map((s) => s.name).join(", ")} on ${dateStr} at ${matchingSlot.label}.${
        isAnyStylist ? " Any available stylist or admin can accept." : " Waiting for confirmation."
      }`,
      linkPath: "/my-day",
      adminLinkPath: `/appointments?view=day&date=${dateStr}`,
    });

    return NextResponse.json(
      {
        id: appointmentId,
        startsAt: matchingSlot.startsAtIso,
        slotLabel: matchingSlot.label,
        date: dateStr,
        bookedTotal,
      },
      { status: 201 },
    );
  } catch (err) {
    await client.query("ROLLBACK");
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "23P01"
    ) {
      return NextResponse.json(
        { error: "That time slot was just booked. Please pick another slot." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Could not complete your booking. Please try again." },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}
