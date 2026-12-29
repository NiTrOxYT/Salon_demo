import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Permission, SalonRole } from "@/config/permissions.config";
import type { RoleNavOverrides } from "@/config/navigation.config";
import { isDatabaseConfigured, query } from "@/lib/db/pool";
import { hasPermission } from "@/lib/permissions/check-permission";
import { generateSessionToken, hashOpaqueToken } from "@/lib/auth/password";
import type { AuthenticatedSession } from "@/types/common.types";

export const SESSION_COOKIE_NAME = "aveniq_salonos_session";
const SESSION_TTL_DAYS = 7;

interface SessionRow {
  user_id: string;
  email: string;
  full_name: string;
  salon_id: string;
  salon_name: string;
  salon_slug: string;
  salon_logo_url: string | null;
  currency_code: string;
  timezone: string;
  branch_id: string | null;
  branch_name: string | null;
  role: SalonRole;
  role_nav_overrides: RoleNavOverrides | null;
}

export async function createSession(
  userId: string,
  userAgent?: string | null,
): Promise<void> {
  const rawToken = generateSessionToken();
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);

  await query(
    `INSERT INTO public.user_sessions (user_id, token_hash, expires_at, user_agent)
     VALUES ($1, $2, $3, $4)`,
    [userId, tokenHash, expiresAt.toISOString(), userAgent?.slice(0, 255) ?? null],
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.COOKIE_SECURE === "true",
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken && isDatabaseConfigured()) {
    const tokenHash = hashOpaqueToken(rawToken);
    await query(
      `UPDATE public.user_sessions SET revoked_at = now()
       WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash],
    );
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Resolves the authenticated user, active salon membership, and role from PostgreSQL.
 * Never trusts client-supplied salon_id or role values.
 */
export const getAuthenticatedSession = cache(
  async (): Promise<AuthenticatedSession | null> => {
    if (!isDatabaseConfigured()) {
      return null;
    }

    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) {
      return null;
    }

    const tokenHash = hashOpaqueToken(rawToken);
    const { rows } = await query<SessionRow>(
      `SELECT
        u.id AS user_id,
        u.email,
        u.full_name,
        s.id AS salon_id,
        s.name AS salon_name,
        s.slug AS salon_slug,
        s.logo_url AS salon_logo_url,
        s.currency_code,
        s.timezone,
        b.id AS branch_id,
        b.name AS branch_name,
        sm.role,
        bs.role_nav_overrides
      FROM public.user_sessions us
      JOIN public.users u ON u.id = us.user_id AND u.is_active = true
      JOIN public.salon_members sm ON sm.user_id = u.id AND sm.is_active = true
      JOIN public.salons s ON s.id = sm.salon_id AND s.is_active = true
      LEFT JOIN public.branches b ON b.id = sm.default_branch_id AND b.salon_id = s.id
      LEFT JOIN public.business_settings bs ON bs.salon_id = s.id
      WHERE us.token_hash = $1
        AND us.revoked_at IS NULL
        AND us.expires_at > now()
      ORDER BY sm.created_at ASC
      LIMIT 1`,
      [tokenHash],
    );

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      userId: row.user_id,
      email: row.email,
      fullName: row.full_name || row.email.split("@")[0] || "Team Member",
      salonId: row.salon_id,
      salonName: row.salon_name,
      salonSlug: row.salon_slug,
      salonLogoUrl: row.salon_logo_url,
      currencyCode: row.currency_code,
      timezone: row.timezone,
      branchId: row.branch_id,
      branchName: row.branch_name,
      role: row.role,
      roleNavOverrides: row.role_nav_overrides ?? {},
    };
  },
);

export async function requireSession(): Promise<AuthenticatedSession> {
  if (!isDatabaseConfigured()) {
    redirect("/login?setup=required");
  }
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requirePermission(
  permission: Permission,
): Promise<AuthenticatedSession> {
  const session = await requireSession();
  if (!hasPermission(session.role, permission)) {
    throw new Error("You do not have permission to perform this action.");
  }
  return session;
}
