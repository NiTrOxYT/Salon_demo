"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isDatabaseConfigured, query } from "@/lib/db/pool";
import { getPublicSalon } from "@/lib/db/public-salon";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  createCustomerSession,
  destroyCustomerSession,
  normalizePhoneDigits,
} from "@/lib/auth/customer-session";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import type { ActionResult } from "@/types/common.types";

const customerSignInSchema = z.object({
  identifier: z.string().trim().min(4, "Enter your phone number or email.").max(120),
  password: z.string().min(6, "Enter your password.").max(128),
});

const customerRegisterSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(100),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number.")
    .max(25)
    .refine((v) => normalizePhoneDigits(v).length >= 7, "Enter a valid phone number."),
  email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(128),
});

interface CustomerAuthRow {
  id: string;
  password_hash: string | null;
}

function getSafeNextPath(raw: FormDataEntryValue | null, fallback: string): string {
  const value = String(raw ?? "").trim();
  if (value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")) {
    return value;
  }
  return fallback;
}

async function getClientKey(): Promise<string> {
  const h = await headers();
  return (
    h.get("cf-connecting-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local"
  );
}

export async function customerSignInAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  if (!isDatabaseConfigured()) {
    return {
      success: false,
      error: "Customer login is temporarily unavailable.",
    };
  }

  const clientKey = await getClientKey();
  if (!checkRateLimit(`cust-login:${clientKey}`, 12, 60_000).allowed) {
    return {
      success: false,
      error: "Too many login attempts. Please wait a minute and try again.",
    };
  }

  const parsed = customerSignInSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check your login details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const salonSlug = String(formData.get("salon_slug") ?? "").trim() || undefined;
  const salon = await getPublicSalon(salonSlug);
  if (!salon) {
    return { success: false, error: "Salon account login is currently unavailable." };
  }

  const idValue = parsed.data.identifier;
  const isEmail = idValue.includes("@");
  const digits = normalizePhoneDigits(idValue);

  const { rows } = isEmail
    ? await query<CustomerAuthRow>(
        `SELECT id, password_hash
         FROM public.customers
         WHERE salon_id = $1 AND lower(email) = lower($2) AND password_hash IS NOT NULL
         LIMIT 1`,
        [salon.id, idValue],
      )
    : await query<CustomerAuthRow>(
        `SELECT id, password_hash
         FROM public.customers
         WHERE salon_id = $1
           AND regexp_replace(phone, '[^0-9]', '', 'g') = $2
           AND password_hash IS NOT NULL
         LIMIT 1`,
        [salon.id, digits],
      );

  const customer = rows[0];
  if (
    !customer ||
    !customer.password_hash ||
    !verifyPassword(parsed.data.password, customer.password_hash)
  ) {
    return {
      success: false,
      error: "Invalid phone/email or password. Please try again.",
    };
  }

  const headerStore = await headers();
  await createCustomerSession(salon.id, customer.id, headerStore.get("user-agent"));
  await query("UPDATE public.customers SET last_login_at = now() WHERE id = $1", [
    customer.id,
  ]);

  revalidatePath("/booking");
  revalidatePath("/account");
  revalidatePath("/", "layout");

  const inline = formData.get("inline") === "1";
  if (inline) {
    return { success: true };
  }

  redirect(getSafeNextPath(formData.get("next"), "/account"));
}

export async function customerRegisterAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  if (!isDatabaseConfigured()) {
    return {
      success: false,
      error: "Account creation is temporarily unavailable.",
    };
  }

  const clientKey = await getClientKey();
  if (!checkRateLimit(`cust-reg:${clientKey}`, 8, 60_000).allowed) {
    return {
      success: false,
      error: "Too many attempts. Please wait a minute and try again.",
    };
  }

  const parsed = customerRegisterSchema.safeParse({
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const salonSlug = String(formData.get("salon_slug") ?? "").trim() || undefined;
  const salon = await getPublicSalon(salonSlug);
  if (!salon) {
    return { success: false, error: "Online accounts are currently unavailable." };
  }

  const digits = normalizePhoneDigits(parsed.data.phone);

  // Check for existing phone (digits-normalized) or email inside this salon.
  const existingPhone = await query<CustomerAuthRow>(
    `SELECT id, password_hash
     FROM public.customers
     WHERE salon_id = $1 AND regexp_replace(phone, '[^0-9]', '', 'g') = $2
     LIMIT 1`,
    [salon.id, digits],
  );
  if (existingPhone.rows[0]) {
    if (existingPhone.rows[0].password_hash) {
      return {
        success: false,
        error: "An account already exists with this phone number. Please sign in.",
      };
    }
    // shortcut: no SMS/email OTP provider configured; refuse self-claiming existing studio records to protect history privacy.
    return {
      success: false,
      error:
        "This phone number is already registered with the studio. Ask the front desk to enable your online login, or use a different number.",
    };
  }

  if (parsed.data.email) {
    const existingEmail = await query<{ id: string }>(
      `SELECT id FROM public.customers
       WHERE salon_id = $1 AND lower(email) = lower($2)
       LIMIT 1`,
      [salon.id, parsed.data.email],
    );
    if (existingEmail.rows[0]) {
      return {
        success: false,
        error: "That email is already linked to a studio profile. Please sign in.",
      };
    }
  }

  const passwordHash = hashPassword(parsed.data.password);
  const created = await query<{ id: string }>(
    `INSERT INTO public.customers (
       salon_id, preferred_branch_id, full_name, phone, email, password_hash, last_login_at
     ) VALUES ($1, $2, $3, $4, NULLIF($5, ''), $6, now())
     RETURNING id`,
    [
      salon.id,
      salon.branch_id,
      parsed.data.full_name,
      parsed.data.phone,
      parsed.data.email ?? "",
      passwordHash,
    ],
  );

  const headerStore = await headers();
  await createCustomerSession(salon.id, created.rows[0]!.id, headerStore.get("user-agent"));

  revalidatePath("/booking");
  revalidatePath("/account");
  revalidatePath("/", "layout");

  const inline = formData.get("inline") === "1";
  if (inline) {
    return { success: true };
  }

  redirect(getSafeNextPath(formData.get("next"), "/account"));
}

export async function customerSignOutAction(formData?: FormData): Promise<void> {
  await destroyCustomerSession();
  revalidatePath("/booking");
  revalidatePath("/account");
  revalidatePath("/", "layout");

  if (formData?.get("inline") === "1") {
    return;
  }

  const next = formData ? getSafeNextPath(formData.get("next"), "/booking") : "/booking";
  redirect(next);
}
