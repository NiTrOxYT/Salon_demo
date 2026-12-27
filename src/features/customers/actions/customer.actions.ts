"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { query } from "@/lib/db/pool";
import type { ActionResult } from "@/types/common.types";
import { parseTags } from "../services/customer-segmentation";
import {
  customerNoteSchema,
  customerSchema,
} from "../validations/customer.schema";

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export async function saveCustomerAction(
  _prevState: ActionResult<{ id: string }>,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  const session = await requirePermission("customers:manage");
  const rawId = formData.get("id");

  const parsed = customerSchema.safeParse({
    id: rawId && String(rawId).length > 0 ? String(rawId) : undefined,
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    email: String(formData.get("email") ?? ""),
    birthday: String(formData.get("birthday") ?? ""),
    address: String(formData.get("address") ?? ""),
    preferences: String(formData.get("preferences") ?? ""),
    preferred_employee_id: String(formData.get("preferred_employee_id") ?? ""),
    tags: String(formData.get("tags") ?? ""),
    marketing_consent: formData.get("marketing_consent") === "on",
    photo_consent: formData.get("photo_consent") === "on",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted customer fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const tags = parseTags(parsed.data.tags);
  const values = [
    parsed.data.full_name,
    parsed.data.phone,
    parsed.data.email || null,
    parsed.data.birthday || null,
    parsed.data.address || null,
    parsed.data.preferences || null,
    parsed.data.preferred_employee_id || null,
    tags,
    parsed.data.marketing_consent,
    parsed.data.photo_consent,
  ];

  try {
    let customerId = parsed.data.id;
    if (customerId) {
      await query(
        `UPDATE public.customers
         SET full_name = $1, phone = $2, email = $3, birthday = $4, address = $5,
             preferences = $6, preferred_employee_id = $7, tags = $8,
             marketing_consent = $9, photo_consent = $10
         WHERE id = $11 AND salon_id = $12`,
        [...values, customerId, session.salonId],
      );
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "customer.updated",
        entityType: "customers",
        entityId: customerId,
        afterState: { full_name: parsed.data.full_name, phone: parsed.data.phone },
      });
    } else {
      const { rows } = await query<{ id: string }>(
        `INSERT INTO public.customers (
           salon_id, preferred_branch_id, full_name, phone, email, birthday,
           address, preferences, preferred_employee_id, tags,
           marketing_consent, photo_consent
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING id`,
        [session.salonId, session.branchId, ...values],
      );
      customerId = rows[0]!.id;
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "customer.created",
        entityType: "customers",
        entityId: customerId,
        afterState: { full_name: parsed.data.full_name, phone: parsed.data.phone },
      });
    }

    revalidatePath("/customers");
    revalidatePath(`/customers/${customerId}`);
    revalidatePath("/appointments");
    return { success: true, data: { id: customerId } };
  } catch (err) {
    if (isUniqueViolation(err)) {
      return {
        success: false,
        error: "A customer with this phone number already exists.",
      };
    }
    return { success: false, error: "Could not save customer record." };
  }
}

export async function addCustomerNoteAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("customers:view");

  const parsed = customerNoteSchema.safeParse({
    customer_id: formData.get("customer_id"),
    note_type: formData.get("note_type") ?? "consultation",
    content: formData.get("content"),
    consent_verified: formData.get("consent_verified") === "on",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please enter a note before saving.",
    };
  }

  try {
    const exists = await query(
      "SELECT id FROM public.customers WHERE id = $1 AND salon_id = $2",
      [parsed.data.customer_id, session.salonId],
    );
    if (!exists.rowCount) {
      return { success: false, error: "Customer not found." };
    }

    await query(
      `INSERT INTO public.customer_notes (
         salon_id, customer_id, author_id, note_type, content, consent_verified
       ) VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        session.salonId,
        parsed.data.customer_id,
        session.userId,
        parsed.data.note_type,
        parsed.data.content,
        parsed.data.consent_verified,
      ],
    );
  } catch {
    return { success: false, error: "Could not save consultation note." };
  }

  revalidatePath(`/customers/${parsed.data.customer_id}`);
  return { success: true };
}
