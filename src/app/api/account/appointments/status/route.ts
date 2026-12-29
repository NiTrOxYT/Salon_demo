import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth/customer-session";
import { query } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

interface StatusRow {
  id: string;
  status: string;
  stylist_name: string | null;
  services_summary: string | null;
  starts_at: string;
}

export async function GET() {
  const customer = await getCustomerSession();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { rows } = await query<StatusRow>(
    `SELECT
       a.id,
       a.status::text AS status,
       e.full_name AS stylist_name,
       string_agg(aps.service_name_snapshot, ', ' ORDER BY aps.created_at) AS services_summary,
       a.starts_at
     FROM public.appointments a
     LEFT JOIN public.employees e ON e.id = a.employee_id
     LEFT JOIN public.appointment_services aps ON aps.appointment_id = a.id
     WHERE a.salon_id = $1 AND a.customer_id = $2
     GROUP BY a.id, e.full_name
     ORDER BY a.starts_at DESC
     LIMIT 20`,
    [customer.salonId, customer.id],
  );

  return NextResponse.json({
    appointments: rows.map((r) => ({
      id: r.id,
      status: r.status,
      stylistName: r.stylist_name,
      servicesSummary: r.services_summary,
      startsAt: r.starts_at,
    })),
  });
}
