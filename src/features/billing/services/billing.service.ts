import { query } from "@/lib/db/pool";
import type {
  BillableAppointment,
  BillingDefaults,
  InvoiceDetail,
  InvoiceItemRecord,
  InvoiceSummary,
  PaymentRecord,
} from "../types/billing.types";

export async function getBillingDefaults(
  salonId: string,
): Promise<BillingDefaults> {
  const { rows } = await query<{
    tax_enabled: boolean;
    default_tax_rate: string;
    tax_label: string;
    invoice_prefix: string;
    invoice_footer_note: string | null;
  }>(
    `SELECT tax_enabled, default_tax_rate, tax_label, invoice_prefix, invoice_footer_note
     FROM public.business_settings
     WHERE salon_id = $1
     LIMIT 1`,
    [salonId],
  );
  const r = rows[0];
  return {
    tax_enabled: r?.tax_enabled ?? true,
    default_tax_rate: Number(r?.default_tax_rate ?? 18),
    tax_label: r?.tax_label ?? "GST",
    invoice_prefix: r?.invoice_prefix ?? "INV",
    invoice_footer_note: r?.invoice_footer_note ?? "Thank you for visiting.",
  };
}

export async function listInvoices(salonId: string): Promise<InvoiceSummary[]> {
  const { rows } = await query<{
    id: string;
    invoice_number: string;
    status: InvoiceSummary["status"];
    customer_id: string | null;
    customer_name: string | null;
    appointment_id: string | null;
    subtotal_amount: string;
    discount_amount: string;
    tax_rate: string;
    tax_amount: string;
    total_amount: string;
    amount_paid: string;
    amount_refunded: string;
    issued_at: Date | string | null;
    paid_at: Date | string | null;
    created_at: Date | string;
  }>(
    `SELECT i.id, i.invoice_number, i.status, i.customer_id,
            c.full_name AS customer_name, i.appointment_id,
            i.subtotal_amount, i.discount_amount, i.tax_rate, i.tax_amount,
            i.total_amount, i.amount_paid, i.amount_refunded,
            i.issued_at, i.paid_at, i.created_at
     FROM public.invoices i
     LEFT JOIN public.customers c ON c.id = i.customer_id
     WHERE i.salon_id = $1
     ORDER BY i.created_at DESC
     LIMIT 250`,
    [salonId],
  );

  return rows.map((r) => ({
    id: r.id,
    invoice_number: r.invoice_number,
    status: r.status,
    customer_id: r.customer_id,
    customer_name: r.customer_name,
    appointment_id: r.appointment_id,
    subtotal_amount: Number(r.subtotal_amount),
    discount_amount: Number(r.discount_amount),
    tax_rate: Number(r.tax_rate),
    tax_amount: Number(r.tax_amount),
    total_amount: Number(r.total_amount),
    amount_paid: Number(r.amount_paid),
    amount_refunded: Number(r.amount_refunded),
    issued_at: r.issued_at ? new Date(r.issued_at).toISOString() : null,
    paid_at: r.paid_at ? new Date(r.paid_at).toISOString() : null,
    created_at: new Date(r.created_at).toISOString(),
  }));
}

export async function listBillableAppointments(
  salonId: string,
): Promise<BillableAppointment[]> {
  const [apptRes, svcRes] = await Promise.all([
    query<{
      id: string;
      starts_at: Date | string;
      status: BillableAppointment["status"];
      customer_id: string | null;
      customer_name: string;
      employee_id: string | null;
      employee_name: string | null;
      booked_total: string;
    }>(
      `SELECT a.id, a.starts_at, a.status::text AS status, a.customer_id, c.full_name AS customer_name,
              a.employee_id, e.full_name AS employee_name, a.booked_total
       FROM public.appointments a
       JOIN public.customers c ON c.id = a.customer_id
       LEFT JOIN public.employees e ON e.id = a.employee_id
       WHERE a.salon_id = $1
         AND a.status IN ('completed', 'in_service', 'checked_in')
         AND NOT EXISTS (
           SELECT 1 FROM public.invoices i
           WHERE i.appointment_id = a.id AND i.status <> 'void'
         )
       ORDER BY
         CASE a.status
           WHEN 'completed' THEN 0
           WHEN 'in_service' THEN 1
           ELSE 2
         END ASC,
         a.starts_at ASC
       LIMIT 60`,
      [salonId],
    ),
    query<{
      appointment_id: string;
      service_id: string;
      service_name_snapshot: string;
      price_snapshot: string;
      employee_id: string | null;
    }>(
      `SELECT aps.appointment_id, aps.service_id, aps.service_name_snapshot,
              aps.price_snapshot, aps.employee_id
       FROM public.appointment_services aps
       JOIN public.appointments a ON a.id = aps.appointment_id
       WHERE a.salon_id = $1
         AND a.status IN ('completed', 'in_service', 'checked_in')`,
      [salonId],
    ),
  ]);

  const svcsByAppt = new Map<string, BillableAppointment["services"]>();
  for (const s of svcRes.rows) {
    const arr = svcsByAppt.get(s.appointment_id) ?? [];
    arr.push({
      service_id: s.service_id,
      service_name: s.service_name_snapshot,
      price: Number(s.price_snapshot),
      employee_id: s.employee_id,
    });
    svcsByAppt.set(s.appointment_id, arr);
  }

  return apptRes.rows.map((a) => ({
    id: a.id,
    starts_at: new Date(a.starts_at).toISOString(),
    status: a.status,
    customer_id: a.customer_id,
    customer_name: a.customer_name,
    employee_id: a.employee_id,
    employee_name: a.employee_name,
    booked_total: Number(a.booked_total),
    services: svcsByAppt.get(a.id) ?? [],
  }));
}

export async function getInvoiceDetail(
  salonId: string,
  invoiceId: string,
): Promise<InvoiceDetail | null> {
  const [invRes, itemsRes, payRes, refRes, salonRes] = await Promise.all([
    query<{
      id: string;
      invoice_number: string;
      status: InvoiceSummary["status"];
      customer_id: string | null;
      customer_name: string | null;
      customer_phone: string | null;
      customer_email: string | null;
      appointment_id: string | null;
      subtotal_amount: string;
      discount_amount: string;
      tax_rate: string;
      tax_amount: string;
      total_amount: string;
      amount_paid: string;
      amount_refunded: string;
      issued_at: Date | string | null;
      paid_at: Date | string | null;
      notes: string | null;
      created_at: Date | string;
    }>(
      `SELECT i.id, i.invoice_number, i.status, i.customer_id,
              c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email,
              i.appointment_id, i.subtotal_amount, i.discount_amount, i.tax_rate,
              i.tax_amount, i.total_amount, i.amount_paid, i.amount_refunded,
              i.issued_at, i.paid_at, i.notes, i.created_at
       FROM public.invoices i
       LEFT JOIN public.customers c ON c.id = i.customer_id
       WHERE i.salon_id = $1 AND i.id = $2
       LIMIT 1`,
      [salonId, invoiceId],
    ),
    query<{
      id: string;
      item_type: InvoiceItemRecord["item_type"];
      reference_id: string | null;
      employee_id: string | null;
      employee_name: string | null;
      description: string;
      quantity: string;
      unit_price: string;
      discount_amount: string;
      tax_rate: string;
      line_total: string;
    }>(
      `SELECT ii.id, ii.item_type, ii.reference_id, ii.employee_id,
              e.full_name AS employee_name, ii.description, ii.quantity,
              ii.unit_price, ii.discount_amount, ii.tax_rate, ii.line_total
       FROM public.invoice_items ii
       LEFT JOIN public.employees e ON e.id = ii.employee_id
       WHERE ii.salon_id = $1 AND ii.invoice_id = $2
       ORDER BY ii.created_at ASC`,
      [salonId, invoiceId],
    ),
    query<{
      id: string;
      method: PaymentRecord["method"];
      status: PaymentRecord["status"];
      amount: string;
      provider: string;
      provider_reference: string | null;
      paid_at: Date | string;
      notes: string | null;
    }>(
      `SELECT id, method, status, amount, provider, provider_reference, paid_at, notes
       FROM public.payments
       WHERE salon_id = $1 AND invoice_id = $2
       ORDER BY paid_at DESC`,
      [salonId, invoiceId],
    ),
    query<{
      id: string;
      payment_id: string | null;
      amount: string;
      reason: string;
      refunded_at: Date | string;
    }>(
      `SELECT id, payment_id, amount, reason, refunded_at
       FROM public.refunds
       WHERE salon_id = $1 AND invoice_id = $2
       ORDER BY refunded_at DESC`,
      [salonId, invoiceId],
    ),
    query<{
      name: string;
      legal_name: string | null;
      email: string | null;
      phone: string | null;
      gstin: string | null;
      currency_code: string;
      address: string | null;
      tax_label: string | null;
      footer_note: string | null;
    }>(
      `SELECT s.name, s.legal_name, s.email, s.phone, s.gstin, s.currency_code,
              concat_ws(', ', b.address_line1, b.city, b.state, b.postal_code) AS address,
              bs.tax_label, bs.invoice_footer_note AS footer_note
       FROM public.salons s
       LEFT JOIN public.branches b ON b.salon_id = s.id AND b.is_primary = true
       LEFT JOIN public.business_settings bs ON bs.salon_id = s.id
       WHERE s.id = $1
       LIMIT 1`,
      [salonId],
    ),
  ]);

  const inv = invRes.rows[0];
  const salon = salonRes.rows[0];
  if (!inv || !salon) return null;

  return {
    id: inv.id,
    invoice_number: inv.invoice_number,
    status: inv.status,
    customer_id: inv.customer_id,
    customer_name: inv.customer_name,
    customer_phone: inv.customer_phone,
    customer_email: inv.customer_email,
    appointment_id: inv.appointment_id,
    subtotal_amount: Number(inv.subtotal_amount),
    discount_amount: Number(inv.discount_amount),
    tax_rate: Number(inv.tax_rate),
    tax_amount: Number(inv.tax_amount),
    total_amount: Number(inv.total_amount),
    amount_paid: Number(inv.amount_paid),
    amount_refunded: Number(inv.amount_refunded),
    issued_at: inv.issued_at ? new Date(inv.issued_at).toISOString() : null,
    paid_at: inv.paid_at ? new Date(inv.paid_at).toISOString() : null,
    notes: inv.notes,
    created_at: new Date(inv.created_at).toISOString(),
    items: itemsRes.rows.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      discount_amount: Number(item.discount_amount),
      tax_rate: Number(item.tax_rate),
      line_total: Number(item.line_total),
    })),
    payments: payRes.rows.map((p) => ({
      ...p,
      amount: Number(p.amount),
      paid_at: new Date(p.paid_at).toISOString(),
    })),
    refunds: refRes.rows.map((r) => ({
      ...r,
      amount: Number(r.amount),
      refunded_at: new Date(r.refunded_at).toISOString(),
    })),
    salon: {
      name: salon.name,
      legal_name: salon.legal_name,
      email: salon.email,
      phone: salon.phone,
      gstin: salon.gstin,
      currency_code: salon.currency_code,
      address: salon.address || null,
      tax_label: salon.tax_label ?? "GST",
      footer_note: salon.footer_note ?? "Thank you for visiting.",
    },
  };
}
