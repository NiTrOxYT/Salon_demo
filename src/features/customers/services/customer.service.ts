import { query } from "@/lib/db/pool";
import { classifyCustomerSegment } from "./customer-segmentation";
import type {
  CustomerDirectoryItem,
  CustomerProfileData,
} from "../types/customer.types";

export async function listCustomers(
  salonId: string,
): Promise<CustomerDirectoryItem[]> {
  const { rows } = await query<{
    id: string;
    salon_id: string;
    full_name: string;
    phone: string;
    email: string | null;
    birthday: Date | string | null;
    address: string | null;
    preferences: string | null;
    preferred_employee_id: string | null;
    preferred_employee_name: string | null;
    tags: string[] | null;
    marketing_consent: boolean;
    photo_consent: boolean;
    loyalty_points: number;
    visit_count: string;
    total_spent: string;
    last_visit_at: Date | string | null;
    created_at: Date | string;
  }>(
    `SELECT c.id, c.salon_id, c.full_name, c.phone, c.email, c.birthday,
            c.address, c.preferences, c.preferred_employee_id,
            e.full_name AS preferred_employee_name,
            c.tags, c.marketing_consent, c.photo_consent, c.loyalty_points,
            c.created_at,
            COALESCE(stats.visit_count, 0)::text AS visit_count,
            COALESCE(stats.total_spent, 0)::text AS total_spent,
            stats.last_visit_at
     FROM public.customers c
     LEFT JOIN public.employees e ON e.id = c.preferred_employee_id
     LEFT JOIN (
       SELECT a.customer_id,
              COUNT(*) FILTER (WHERE a.status = 'completed') AS visit_count,
              COALESCE(SUM(a.booked_total) FILTER (WHERE a.status = 'completed'), 0) AS total_spent,
              MAX(a.starts_at) FILTER (WHERE a.status = 'completed') AS last_visit_at
       FROM public.appointments a
       WHERE a.salon_id = $1
       GROUP BY a.customer_id
     ) stats ON stats.customer_id = c.id
     WHERE c.salon_id = $1
     ORDER BY c.full_name ASC`,
    [salonId],
  );

  return rows.map((row) => {
    const visitCount = Number(row.visit_count);
    const lastVisitIso = row.last_visit_at
      ? new Date(row.last_visit_at).toISOString()
      : null;
    const createdIso = new Date(row.created_at).toISOString();

    return {
      id: row.id,
      salon_id: row.salon_id,
      full_name: row.full_name,
      phone: row.phone,
      email: row.email,
      birthday: row.birthday
        ? new Date(row.birthday).toISOString().slice(0, 10)
        : null,
      address: row.address,
      preferences: row.preferences,
      preferred_employee_id: row.preferred_employee_id,
      preferred_employee_name: row.preferred_employee_name,
      tags: row.tags ?? [],
      marketing_consent: Boolean(row.marketing_consent),
      photo_consent: Boolean(row.photo_consent),
      loyalty_points: Number(row.loyalty_points),
      visit_count: visitCount,
      total_spent: Number(row.total_spent),
      last_visit_at: lastVisitIso,
      segment: classifyCustomerSegment(visitCount, lastVisitIso, createdIso),
      created_at: createdIso,
    };
  });
}

export async function getCustomerProfile(
  salonId: string,
  customerId: string,
): Promise<CustomerProfileData | null> {
  const customers = await listCustomers(salonId);
  const customer = customers.find((c) => c.id === customerId);
  if (!customer) return null;

  const [apptsRes, apptServicesRes, invoicesRes, notesRes] = await Promise.all([
    query<{
      id: string;
      starts_at: Date | string;
      status: string;
      booked_total: string;
      employee_name: string | null;
    }>(
      `SELECT a.id, a.starts_at, a.status, a.booked_total, e.full_name AS employee_name
       FROM public.appointments a
       LEFT JOIN public.employees e ON e.id = a.employee_id
       WHERE a.salon_id = $1 AND a.customer_id = $2
       ORDER BY a.starts_at DESC
       LIMIT 30`,
      [salonId, customerId],
    ),
    query<{
      appointment_id: string;
      service_name_snapshot: string;
      created_at: Date | string;
    }>(
      `SELECT aps.appointment_id, aps.service_name_snapshot, aps.created_at
       FROM public.appointment_services aps
       JOIN public.appointments a ON a.id = aps.appointment_id
       WHERE a.salon_id = $1 AND a.customer_id = $2
       ORDER BY aps.created_at DESC`,
      [salonId, customerId],
    ),
    query<{
      id: string;
      invoice_number: string;
      status: string;
      total_amount: string;
      amount_paid: string;
      created_at: Date | string;
    }>(
      `SELECT id, invoice_number, status, total_amount, amount_paid, created_at
       FROM public.invoices
       WHERE salon_id = $1 AND customer_id = $2
       ORDER BY created_at DESC
       LIMIT 20`,
      [salonId, customerId],
    ),
    query<{
      id: string;
      note_type: "general" | "consultation" | "allergy_preference" | "photo";
      content: string;
      consent_verified: boolean;
      author_name: string | null;
      created_at: Date | string;
    }>(
      `SELECT n.id, n.note_type, n.content, n.consent_verified,
              u.full_name AS author_name, n.created_at
       FROM public.customer_notes n
       LEFT JOIN public.users u ON u.id = n.author_id
       WHERE n.salon_id = $1 AND n.customer_id = $2
       ORDER BY n.created_at DESC`,
      [salonId, customerId],
    ),
  ]);

  const servicesByAppt = new Map<string, string[]>();
  const serviceSummary = new Map<string, { count: number; last: string }>();

  for (const row of apptServicesRes.rows) {
    const arr = servicesByAppt.get(row.appointment_id) ?? [];
    arr.push(row.service_name_snapshot);
    servicesByAppt.set(row.appointment_id, arr);

    const iso = new Date(row.created_at).toISOString();
    const existing = serviceSummary.get(row.service_name_snapshot);
    if (!existing) {
      serviceSummary.set(row.service_name_snapshot, { count: 1, last: iso });
    } else {
      existing.count += 1;
      if (iso > existing.last) existing.last = iso;
    }
  }

  const averageSpend =
    customer.visit_count > 0
      ? Math.round((customer.total_spent / customer.visit_count) * 100) / 100
      : 0;

  return {
    customer,
    averageSpend,
    appointments: apptsRes.rows.map((a) => ({
      id: a.id,
      starts_at: new Date(a.starts_at).toISOString(),
      status: a.status,
      booked_total: Number(a.booked_total),
      employee_name: a.employee_name,
      services: servicesByAppt.get(a.id) ?? [],
    })),
    invoices: invoicesRes.rows.map((i) => ({
      id: i.id,
      invoice_number: i.invoice_number,
      status: i.status,
      total_amount: Number(i.total_amount),
      amount_paid: Number(i.amount_paid),
      created_at: new Date(i.created_at).toISOString(),
    })),
    previousServices: Array.from(serviceSummary.entries())
      .map(([service_name, val]) => ({
        service_name,
        count: val.count,
        last_used_at: val.last,
      }))
      .sort((a, b) => b.count - a.count),
    notes: notesRes.rows.map((n) => ({
      ...n,
      created_at: new Date(n.created_at).toISOString(),
    })),
  };
}
