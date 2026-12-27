"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { query } from "@/lib/db/pool";
import type { ActionResult } from "@/types/common.types";
import { salonSettingsSchema } from "../validations/settings.schema";

export async function getSalonSettings(salonId: string) {
  const [salonRes, branchRes, settingsRes] = await Promise.all([
    query<{
      id: string;
      name: string;
      slug: string;
      legal_name: string | null;
      logo_url: string | null;
      email: string | null;
      phone: string | null;
      website: string | null;
      gstin: string | null;
      currency_code: string;
      timezone: string;
    }>(
      `SELECT id, name, slug, legal_name, logo_url, email, phone, website,
              gstin, currency_code, timezone
       FROM public.salons
       WHERE id = $1
       LIMIT 1`,
      [salonId],
    ),
    query<{
      id: string;
      name: string;
      address_line1: string | null;
      city: string | null;
      state: string | null;
      postal_code: string | null;
    }>(
      `SELECT id, name, address_line1, city, state, postal_code
       FROM public.branches
       WHERE salon_id = $1
       ORDER BY is_primary DESC, created_at ASC
       LIMIT 1`,
      [salonId],
    ),
    query<{
      tax_enabled: boolean;
      default_tax_rate: string;
      tax_label: string;
      invoice_prefix: string;
      invoice_footer_note: string | null;
      booking_slot_interval_minutes: number;
      default_buffer_minutes: number;
    }>(
      `SELECT tax_enabled, default_tax_rate, tax_label, invoice_prefix,
              invoice_footer_note, booking_slot_interval_minutes, default_buffer_minutes
       FROM public.business_settings
       WHERE salon_id = $1
       LIMIT 1`,
      [salonId],
    ),
  ]);

  const rawSettings = settingsRes.rows[0];
  return {
    salon: salonRes.rows[0] ?? null,
    branch: branchRes.rows[0] ?? null,
    settings: rawSettings
      ? {
          ...rawSettings,
          default_tax_rate: Number(rawSettings.default_tax_rate),
        }
      : null,
  };
}

export async function updateSalonSettingsAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("settings:manage");

  const parsed = salonSettingsSchema.safeParse({
    salon_name: formData.get("salon_name"),
    legal_name: String(formData.get("legal_name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    website: String(formData.get("website") ?? ""),
    gstin: String(formData.get("gstin") ?? ""),
    logo_url: String(formData.get("logo_url") ?? ""),
    currency_code: String(formData.get("currency_code") ?? "INR").toUpperCase(),
    timezone: String(formData.get("timezone") ?? "Asia/Kolkata"),
    branch_name: formData.get("branch_name"),
    address_line1: String(formData.get("address_line1") ?? ""),
    city: String(formData.get("city") ?? ""),
    state: String(formData.get("state") ?? ""),
    postal_code: String(formData.get("postal_code") ?? ""),
    tax_enabled: formData.get("tax_enabled") === "on",
    default_tax_rate: formData.get("default_tax_rate") ?? 18,
    tax_label: String(formData.get("tax_label") ?? "GST"),
    invoice_prefix: String(formData.get("invoice_prefix") ?? "INV").toUpperCase(),
    invoice_footer_note: String(formData.get("invoice_footer_note") ?? ""),
    booking_slot_interval_minutes:
      formData.get("booking_slot_interval_minutes") ?? 15,
    default_buffer_minutes: formData.get("default_buffer_minutes") ?? 10,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted settings fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await query(
      `UPDATE public.salons
       SET name = $1, legal_name = $2, email = $3, phone = $4, website = $5,
           gstin = $6, logo_url = $7, currency_code = $8, timezone = $9
       WHERE id = $10`,
      [
        parsed.data.salon_name,
        parsed.data.legal_name || null,
        parsed.data.email || null,
        parsed.data.phone || null,
        parsed.data.website || null,
        parsed.data.gstin || null,
        parsed.data.logo_url || null,
        parsed.data.currency_code,
        parsed.data.timezone,
        session.salonId,
      ],
    );

    if (session.branchId) {
      await query(
        `UPDATE public.branches
         SET name = $1, address_line1 = $2, city = $3, state = $4, postal_code = $5
         WHERE id = $6 AND salon_id = $7`,
        [
          parsed.data.branch_name,
          parsed.data.address_line1 || null,
          parsed.data.city || null,
          parsed.data.state || null,
          parsed.data.postal_code || null,
          session.branchId,
          session.salonId,
        ],
      );
    }

    await query(
      `INSERT INTO public.business_settings (
         salon_id, tax_enabled, default_tax_rate, tax_label, invoice_prefix,
         invoice_footer_note, booking_slot_interval_minutes, default_buffer_minutes
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (salon_id) DO UPDATE SET
         tax_enabled = EXCLUDED.tax_enabled,
         default_tax_rate = EXCLUDED.default_tax_rate,
         tax_label = EXCLUDED.tax_label,
         invoice_prefix = EXCLUDED.invoice_prefix,
         invoice_footer_note = EXCLUDED.invoice_footer_note,
         booking_slot_interval_minutes = EXCLUDED.booking_slot_interval_minutes,
         default_buffer_minutes = EXCLUDED.default_buffer_minutes`,
      [
        session.salonId,
        parsed.data.tax_enabled,
        parsed.data.default_tax_rate,
        parsed.data.tax_label,
        parsed.data.invoice_prefix,
        parsed.data.invoice_footer_note || null,
        parsed.data.booking_slot_interval_minutes,
        parsed.data.default_buffer_minutes,
      ],
    );

    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "salon_settings.updated",
      entityType: "business_settings",
      entityId: session.salonId,
      afterState: parsed.data,
    });
  } catch {
    return { success: false, error: "Could not save salon settings." };
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  return { success: true };
}
