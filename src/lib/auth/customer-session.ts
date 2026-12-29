import { cookies } from "next/headers";
import { cache } from "react";
import { isDatabaseConfigured, query } from "@/lib/db/pool";
import { generateSessionToken, hashOpaqueToken } from "@/lib/auth/password";

export const CUSTOMER_SESSION_COOKIE = "aveniq_salonos_customer_session";
const CUSTOMER_SESSION_TTL_DAYS = 30;

export interface CustomerSession {
  id: string;
  salonId: string;
  salonSlug: string;
  salonName: string;
  currencyCode: string;
  timezone: string;
  fullName: string;
  phone: string;
  email: string | null;
  loyaltyPoints: number;
  walletBalance: number;
  preferredEmployeeId: string | null;
}

interface CustomerSessionRow {
  customer_id: string;
  salon_id: string;
  salon_slug: string;
  salon_name: string;
  currency_code: string;
  timezone: string;
  full_name: string;
  phone: string;
  email: string | null;
  loyalty_points: number;
  wallet_balance: string;
  preferred_employee_id: string | null;
}

/** Strips formatting characters so "+91 98111 00001" and "919811100001" compare equally. */
export function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, "");
}

export async function createCustomerSession(
  salonId: string,
  customerId: string,
  userAgent?: string | null,
): Promise<void> {
  const rawToken = generateSessionToken();
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + CUSTOMER_SESSION_TTL_DAYS * 86_400_000);

  await query(
    `INSERT INTO public.customer_sessions (salon_id, customer_id, token_hash, expires_at, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [salonId, customerId, tokenHash, expiresAt.toISOString(), userAgent?.slice(0, 255) ?? null],
  );

  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.COOKIE_SECURE === "true",
  });
}

export async function destroyCustomerSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value;

  if (rawToken && isDatabaseConfigured()) {
    const tokenHash = hashOpaqueToken(rawToken);
    await query(
      `UPDATE public.customer_sessions SET revoked_at = now()
       WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash],
    );
  }

  cookieStore.delete(CUSTOMER_SESSION_COOKIE);
}

/**
 * Resolves the signed-in public customer session from PostgreSQL.
 * Completely isolated from staff sessions (aveniq_salonos_session).
 */
export const getCustomerSession = cache(
  async (): Promise<CustomerSession | null> => {
    if (!isDatabaseConfigured()) {
      return null;
    }

    const cookieStore = await cookies();
    const rawToken = cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value;
    if (!rawToken) {
      return null;
    }

    const tokenHash = hashOpaqueToken(rawToken);
    const { rows } = await query<CustomerSessionRow>(
      `SELECT
        c.id AS customer_id,
        s.id AS salon_id,
        s.slug AS salon_slug,
        s.name AS salon_name,
        s.currency_code,
        s.timezone,
        c.full_name,
        c.phone,
        c.email,
        c.loyalty_points,
        c.wallet_balance,
        c.preferred_employee_id
      FROM public.customer_sessions cs
      JOIN public.customers c ON c.id = cs.customer_id AND c.salon_id = cs.salon_id
      JOIN public.salons s ON s.id = cs.salon_id AND s.is_active = true
      WHERE cs.token_hash = $1
        AND cs.revoked_at IS NULL
        AND cs.expires_at > now()
      LIMIT 1`,
      [tokenHash],
    );

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      id: row.customer_id,
      salonId: row.salon_id,
      salonSlug: row.salon_slug,
      salonName: row.salon_name,
      currencyCode: row.currency_code,
      timezone: row.timezone,
      fullName: row.full_name,
      phone: row.phone,
      email: row.email,
      loyaltyPoints: Number(row.loyalty_points),
      walletBalance: Number(row.wallet_balance),
      preferredEmployeeId: row.preferred_employee_id,
    };
  },
);
