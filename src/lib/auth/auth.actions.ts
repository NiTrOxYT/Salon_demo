"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isDatabaseConfigured, query } from "@/lib/db/pool";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import {
  forgotPasswordSchema,
  loginSchema,
} from "@/lib/validation/common.schema";
import type { ActionResult } from "@/types/common.types";

interface UserAuthRow {
  id: string;
  email: string;
  password_hash: string;
  is_active: boolean;
}

export async function signInAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  if (!isDatabaseConfigured()) {
    return {
      success: false,
      error:
        "PostgreSQL is not configured yet. Set DATABASE_URL in .env to enable sign-in.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { rows } = await query<UserAuthRow>(
    `SELECT id, email, password_hash, is_active
     FROM public.users
     WHERE lower(email) = lower($1)
     LIMIT 1`,
    [parsed.data.email],
  );

  const user = rows[0];
  if (!user || !user.is_active || !verifyPassword(parsed.data.password, user.password_hash)) {
    return {
      success: false,
      error: "Invalid email or password. Please try again.",
    };
  }

  const headerStore = await headers();
  await createSession(user.id, headerStore.get("user-agent"));
  await query("UPDATE public.users SET last_login_at = now() WHERE id = $1", [
    user.id,
  ]);

  const rawNext = String(formData.get("next") ?? "/dashboard");
  let safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";

  // Send stylists straight to their self-service attendance & appointments view
  if (safeNext === "/dashboard") {
    const memberRes = await query<{ role: string }>(
      `SELECT role::text AS role FROM public.salon_members
       WHERE user_id = $1 AND is_active = true
       ORDER BY created_at ASC LIMIT 1`,
      [user.id],
    );
    if (memberRes.rows[0]?.role === "stylist") {
      safeNext = "/my-day";
    }
  }

  revalidatePath("/", "layout");
  redirect(safeNext);
}

export async function signOutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function requestPasswordResetAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please enter a valid email address.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (!process.env.EMAIL_PROVIDER || process.env.EMAIL_PROVIDER === "none") {
    return {
      success: false,
      error:
        "Email delivery is not configured on this self-hosted instance yet. Ask the salon administrator to reset your password via the server CLI.",
    };
  }

  return {
    success: true,
  };
}
