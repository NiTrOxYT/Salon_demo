import { cache } from "react";
import { query } from "@/lib/db/pool";

export interface PublicSalonContext {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  currency_code: string;
  timezone: string;
  branch_id: string | null;
  branch_name: string | null;
  address: string | null;
}

/**
 * Resolves the active public-booking-enabled salon tenant.
 * Uses optional slug param for multi-tenant booking URLs (defaults to first active public salon).
 */
export const getPublicSalon = cache(
  async (slug?: string): Promise<PublicSalonContext | null> => {
  const params: unknown[] = [];
  let slugFilter = "";
  if (slug) {
    params.push(slug);
    slugFilter = "AND s.slug = $1";
  }

  const { rows } = await query<PublicSalonContext>(
    `SELECT s.id, s.name, s.slug, s.email, s.phone, s.currency_code, s.timezone,
            b.id AS branch_id, b.name AS branch_name,
            concat_ws(', ', b.address_line1, b.city, b.state, b.postal_code) AS address
     FROM public.salons s
     LEFT JOIN public.branches b ON b.salon_id = s.id AND b.is_primary = true
     WHERE s.is_active = true
       AND s.is_public_booking_enabled = true
       ${slugFilter}
     ORDER BY s.created_at ASC
     LIMIT 1`,
    params,
  );
  return rows[0] ?? null;
});
