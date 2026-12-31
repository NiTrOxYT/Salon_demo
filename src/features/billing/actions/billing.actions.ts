"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { getPool } from "@/lib/db/pool";
import { roundMoney } from "@/lib/formatting/currency";
import type { ActionResult } from "@/types/common.types";
import {
  calculateCommissionAmount,
  calculateInvoiceTotals,
  formatInvoiceNumber,
  resolveInvoiceStatus,
  type CompensationModel,
} from "../services/billing-math";
import {
  createInvoiceSchema,
  recordPaymentSchema,
  recordRefundSchema,
} from "../validations/billing.schema";

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export async function createInvoiceAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; invoiceNumber: string }>> {
  const session = await requirePermission("billing:manage");

  const parsed = createInvoiceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check invoice details.",
    };
  }

  if (!session.branchId) {
    return { success: false, error: "No primary branch configured." };
  }

  const totals = calculateInvoiceTotals(
    parsed.data.items,
    parsed.data.discount_amount,
    parsed.data.tax_rate,
  );

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    // Atomic sequence increment per salon
    const seqRes = await client.query<{
      invoice_prefix: string;
      invoice_next_number: number;
    }>(
      `INSERT INTO public.business_settings (salon_id, invoice_prefix, invoice_next_number)
       VALUES ($1, 'INV', 2)
       ON CONFLICT (salon_id) DO UPDATE
       SET invoice_next_number = public.business_settings.invoice_next_number + 1
       RETURNING invoice_prefix, invoice_next_number - 1 AS invoice_next_number`,
      [session.salonId],
    );

    const seqRow = seqRes.rows[0]!;
    const invoiceNumber = formatInvoiceNumber(
      seqRow.invoice_prefix,
      seqRow.invoice_next_number,
    );

    const initialStatus = totals.totalAmount === 0 ? "paid" : "issued";

    const invRes = await client.query<{ id: string }>(
      `INSERT INTO public.invoices (
         salon_id, branch_id, customer_id, appointment_id, invoice_number,
         status, subtotal_amount, discount_amount, tax_rate, tax_amount,
         total_amount, issued_at, paid_at, notes, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now(),$12,$13,$14)
       RETURNING id`,
      [
        session.salonId,
        session.branchId,
        parsed.data.customer_id || null,
        parsed.data.appointment_id || null,
        invoiceNumber,
        initialStatus,
        totals.subtotal,
        totals.discount,
        parsed.data.tax_rate,
        totals.taxAmount,
        totals.totalAmount,
        initialStatus === "paid" ? new Date().toISOString() : null,
        parsed.data.notes || null,
        session.userId,
      ],
    );

    const invoiceId = invRes.rows[0]!.id;

    for (let idx = 0; idx < parsed.data.items.length; idx++) {
      const item = parsed.data.items[idx]!;
      const lineTotal = totals.lineTotals[idx] ?? 0;
      await client.query(
        `INSERT INTO public.invoice_items (
           salon_id, invoice_id, item_type, reference_id, employee_id,
           description, quantity, unit_price, discount_amount, tax_rate, line_total
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          session.salonId,
          invoiceId,
          item.item_type,
          item.reference_id ?? null,
          item.employee_id ?? null,
          item.description,
          item.quantity,
          item.unit_price,
          item.discount_amount,
          parsed.data.tax_rate,
          lineTotal,
        ],
      );
    }

    if (parsed.data.appointment_id) {
      await client.query(
        `UPDATE public.appointments SET status = 'completed'
         WHERE id = $1 AND salon_id = $2 AND status IN ('checked_in','in_service')`,
        [parsed.data.appointment_id, session.salonId],
      );
    }

    await client.query("COMMIT");

    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "invoice.created",
      entityType: "invoices",
      entityId: invoiceId,
      afterState: { invoice_number: invoiceNumber, total_amount: totals.totalAmount },
    });

    revalidatePath("/billing");
    revalidatePath("/dashboard");
    revalidatePath("/appointments");
    return { success: true, data: { id: invoiceId, invoiceNumber } };
  } catch (err) {
    await client.query("ROLLBACK");
    if (isUniqueViolation(err)) {
      return { success: false, error: "Invoice number conflict. Please retry." };
    }
    return { success: false, error: "Could not create invoice." };
  } finally {
    client.release();
  }
}

export async function recordPaymentAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("billing:manage");

  const parsed = recordPaymentSchema.safeParse({
    invoice_id: formData.get("invoice_id"),
    method: formData.get("method"),
    amount: formData.get("amount"),
    provider_reference: String(formData.get("provider_reference") ?? ""),
    idempotency_key: formData.get("idempotency_key"),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check payment details.",
    };
  }

  if (!session.branchId) {
    return { success: false, error: "No primary branch configured." };
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const invRes = await client.query<{
      id: string;
      status: string;
      total_amount: string;
      amount_paid: string;
      amount_refunded: string;
      branch_id: string;
    }>(
      `SELECT id, status, total_amount, amount_paid, amount_refunded, branch_id
       FROM public.invoices
       WHERE id = $1 AND salon_id = $2
       FOR UPDATE`,
      [parsed.data.invoice_id, session.salonId],
    );

    const inv = invRes.rows[0];
    if (!inv) {
      await client.query("ROLLBACK");
      return { success: false, error: "Invoice not found." };
    }
    if (inv.status === "void" || inv.status === "refunded") {
      await client.query("ROLLBACK");
      return { success: false, error: `Cannot collect payment on a ${inv.status} invoice.` };
    }

    const totalAmount = Number(inv.total_amount);
    const alreadyPaid = Number(inv.amount_paid);
    const balance = roundMoney(totalAmount - alreadyPaid);

    if (parsed.data.amount > balance + 0.01) {
      await client.query("ROLLBACK");
      return {
        success: false,
        error: `Amount exceeds remaining balance (${balance.toFixed(2)}).`,
      };
    }

    await client.query(
      `INSERT INTO public.payments (
         salon_id, branch_id, invoice_id, method, status, amount,
         provider, provider_reference, idempotency_key, recorded_by, notes
       ) VALUES ($1,$2,$3,$4,'succeeded',$5,'manual',NULLIF($6,''),$7,$8,NULLIF($9,''))`,
      [
        session.salonId,
        inv.branch_id,
        inv.id,
        parsed.data.method,
        roundMoney(parsed.data.amount),
        parsed.data.provider_reference ?? "",
        parsed.data.idempotency_key,
        session.userId,
        parsed.data.notes ?? "",
      ],
    );

    const newAmountPaid = roundMoney(alreadyPaid + parsed.data.amount);
    const nextStatus = resolveInvoiceStatus(
      totalAmount,
      newAmountPaid,
      Number(inv.amount_refunded),
    );

    await client.query(
      `UPDATE public.invoices
       SET amount_paid = $1,
           status = $2::invoice_status,
           paid_at = CASE WHEN $2::invoice_status = 'paid'::invoice_status THEN COALESCE(paid_at, now()) ELSE paid_at END
       WHERE id = $3`,
      [newAmountPaid, nextStatus, inv.id],
    );

    // Accrue employee commissions exactly once when the invoice transitions to paid
    if (nextStatus === "paid" && inv.status !== "paid") {
      const existingComm = await client.query(
        "SELECT 1 FROM public.commissions WHERE invoice_id = $1 LIMIT 1",
        [inv.id],
      );
      if (!existingComm.rowCount) {
        const itemsRes = await client.query<{
          id: string;
          employee_id: string | null;
          reference_id: string | null;
          line_total: string;
          item_type: string;
        }>(
          `SELECT id, employee_id, reference_id, line_total, item_type
           FROM public.invoice_items
           WHERE invoice_id = $1 AND employee_id IS NOT NULL`,
          [inv.id],
        );

        for (const item of itemsRes.rows) {
          if (!item.employee_id) continue;
          const empRes = await client.query<{
            compensation_model: CompensationModel;
            default_commission_pct: string;
          }>(
            `SELECT compensation_model, default_commission_pct
             FROM public.employees WHERE id = $1 AND salon_id = $2`,
            [item.employee_id, session.salonId],
          );
          const emp = empRes.rows[0];
          if (!emp) continue;

          let overridePct: number | null = null;
          if (item.item_type === "service" && item.reference_id) {
            const svcRes = await client.query<{ commission_pct_override: string | null }>(
              "SELECT commission_pct_override FROM public.services WHERE id = $1 AND salon_id = $2",
              [item.reference_id, session.salonId],
            );
            const rawOverride = svcRes.rows[0]?.commission_pct_override;
            if (rawOverride !== null && rawOverride !== undefined) {
              overridePct = Number(rawOverride);
            }
          }

          const comm = calculateCommissionAmount(
            Number(item.line_total),
            emp.compensation_model,
            Number(emp.default_commission_pct),
            overridePct,
          );

          if (comm.amount > 0) {
            await client.query(
              `INSERT INTO public.commissions (
                 salon_id, employee_id, invoice_id, invoice_item_id,
                 base_amount, commission_pct, commission_amount, status
               ) VALUES ($1,$2,$3,$4,$5,$6,$7,'accrued')`,
              [
                session.salonId,
                item.employee_id,
                inv.id,
                item.id,
                Number(item.line_total),
                comm.pct,
                comm.amount,
              ],
            );
          }
        }
      }
    }

    await client.query("COMMIT");

    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "payment.recorded",
      entityType: "payments",
      entityId: inv.id,
      afterState: {
        method: parsed.data.method,
        amount: roundMoney(parsed.data.amount),
        status: nextStatus,
      },
    });

    revalidatePath("/billing");
    revalidatePath(`/billing/invoices/${inv.id}`);
    revalidatePath("/dashboard");
    revalidatePath("/employees");
    return { success: true };
  } catch (err) {
    await client.query("ROLLBACK");
    if (isUniqueViolation(err)) {
      return {
        success: false,
        error: "Duplicate payment prevented (this payment request was already processed).",
      };
    }
    return { success: false, error: "Could not record payment." };
  } finally {
    client.release();
  }
}

export async function recordRefundAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("billing:refund");

  const parsed = recordRefundSchema.safeParse({
    invoice_id: formData.get("invoice_id"),
    payment_id: String(formData.get("payment_id") ?? ""),
    amount: formData.get("amount"),
    reason: formData.get("reason"),
    idempotency_key: formData.get("idempotency_key"),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check refund details.",
    };
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const invRes = await client.query<{
      id: string;
      total_amount: string;
      amount_paid: string;
      amount_refunded: string;
    }>(
      `SELECT id, total_amount, amount_paid, amount_refunded
       FROM public.invoices WHERE id = $1 AND salon_id = $2 FOR UPDATE`,
      [parsed.data.invoice_id, session.salonId],
    );

    const inv = invRes.rows[0];
    if (!inv) {
      await client.query("ROLLBACK");
      return { success: false, error: "Invoice not found." };
    }

    const refundable = roundMoney(Number(inv.amount_paid) - Number(inv.amount_refunded));
    if (parsed.data.amount > refundable + 0.01) {
      await client.query("ROLLBACK");
      return {
        success: false,
        error: `Refund exceeds refundable paid amount (${refundable.toFixed(2)}).`,
      };
    }

    await client.query(
      `INSERT INTO public.refunds (
         salon_id, invoice_id, payment_id, amount, reason, idempotency_key, recorded_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        session.salonId,
        inv.id,
        parsed.data.payment_id || null,
        roundMoney(parsed.data.amount),
        parsed.data.reason,
        parsed.data.idempotency_key,
        session.userId,
      ],
    );

    const newRefunded = roundMoney(Number(inv.amount_refunded) + parsed.data.amount);
    const nextStatus = resolveInvoiceStatus(
      Number(inv.total_amount),
      Number(inv.amount_paid),
      newRefunded,
    );

    await client.query(
      `UPDATE public.invoices SET amount_refunded = $1, status = $2 WHERE id = $3`,
      [newRefunded, nextStatus, inv.id],
    );

    await client.query("COMMIT");

    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "refund.recorded",
      entityType: "refunds",
      entityId: inv.id,
      afterState: { amount: roundMoney(parsed.data.amount), reason: parsed.data.reason },
    });

    revalidatePath("/billing");
    revalidatePath(`/billing/invoices/${inv.id}`);
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    await client.query("ROLLBACK");
    if (isUniqueViolation(err)) {
      return { success: false, error: "Duplicate refund prevented." };
    }
    return { success: false, error: "Could not record refund." };
  } finally {
    client.release();
  }
}

export async function deleteInvoiceAction(
  invoiceId: string,
): Promise<ActionResult> {
  const session = await requirePermission("billing:manage");

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      invoiceId,
    )
  ) {
    return { success: false, error: "Invalid invoice ID." };
  }

  let deletedMeta: {
    invoice_number: string;
    status: string;
    total_amount: number;
    amount_paid: number;
    amount_refunded: number;
  } | null = null;

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const invRes = await client.query<{
      id: string;
      invoice_number: string;
      status: string;
      total_amount: string;
      amount_paid: string;
      amount_refunded: string;
    }>(
      `SELECT id, invoice_number, status::text AS status, total_amount, amount_paid, amount_refunded
       FROM public.invoices
       WHERE id = $1 AND salon_id = $2
       FOR UPDATE`,
      [invoiceId, session.salonId],
    );

    const inv = invRes.rows[0];
    if (!inv) {
      await client.query("ROLLBACK");
      return { success: false, error: "Invoice not found." };
    }

    deletedMeta = {
      invoice_number: inv.invoice_number,
      status: inv.status,
      total_amount: Number(inv.total_amount),
      amount_paid: Number(inv.amount_paid),
      amount_refunded: Number(inv.amount_refunded),
    };

    // Delete restricted child records in FK-safe order; invoice_items cascade and memberships nullify
    await client.query(
      `DELETE FROM public.refunds WHERE invoice_id = $1 AND salon_id = $2`,
      [invoiceId, session.salonId],
    );
    await client.query(
      `DELETE FROM public.payments WHERE invoice_id = $1 AND salon_id = $2`,
      [invoiceId, session.salonId],
    );
    await client.query(
      `DELETE FROM public.commissions WHERE invoice_id = $1 AND salon_id = $2`,
      [invoiceId, session.salonId],
    );
    await client.query(
      `DELETE FROM public.invoices WHERE id = $1 AND salon_id = $2`,
      [invoiceId, session.salonId],
    );

    await client.query("COMMIT");
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not delete invoice." };
  } finally {
    client.release();
  }

  // Record audit log strictly after COMMIT and client release to prevent self-deadlock
  if (deletedMeta) {
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "invoice.deleted",
      entityType: "invoices",
      entityId: invoiceId,
      beforeState: deletedMeta,
    });
  }

  revalidatePath("/billing");
  revalidatePath(`/billing/invoices/${invoiceId}`);
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/employees");
  return { success: true };
}
