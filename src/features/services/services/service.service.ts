import { query } from "@/lib/db/pool";
import type {
  ServiceCategory,
  ServiceVariant,
  ServiceWithRelations,
} from "../types/service.types";

export async function listServiceCategories(
  salonId: string,
): Promise<ServiceCategory[]> {
  const { rows } = await query<ServiceCategory>(
    `SELECT id, salon_id, name, description, sort_order, is_active
     FROM public.service_categories
     WHERE salon_id = $1
     ORDER BY sort_order ASC, name ASC`,
    [salonId],
  );
  return rows;
}

export async function listServices(
  salonId: string,
): Promise<ServiceWithRelations[]> {
  const [servicesRes, variantsRes] = await Promise.all([
    query<{
      id: string;
      salon_id: string;
      category_id: string | null;
      category_name: string | null;
      name: string;
      description: string | null;
      price: string;
      duration_minutes: number;
      buffer_minutes: number;
      commission_pct_override: string | null;
      image_url: string | null;
      is_bookable_online: boolean;
      is_active: boolean;
    }>(
      `SELECT s.id, s.salon_id, s.category_id, c.name AS category_name,
              s.name, s.description, s.price, s.duration_minutes, s.buffer_minutes,
              s.commission_pct_override, s.image_url, s.is_bookable_online, s.is_active
       FROM public.services s
       LEFT JOIN public.service_categories c ON c.id = s.category_id
       WHERE s.salon_id = $1
       ORDER BY s.name ASC`,
      [salonId],
    ),
    query<{
      id: string;
      salon_id: string;
      service_id: string;
      name: string;
      price: string;
      duration_minutes: number;
      is_active: boolean;
    }>(
      `SELECT id, salon_id, service_id, name, price, duration_minutes, is_active
       FROM public.service_variants
       WHERE salon_id = $1
       ORDER BY price ASC`,
      [salonId],
    ),
  ]);

  const variantsByService = new Map<string, ServiceVariant[]>();
  for (const v of variantsRes.rows) {
    const list = variantsByService.get(v.service_id) ?? [];
    list.push({
      id: v.id,
      salon_id: v.salon_id,
      service_id: v.service_id,
      name: v.name,
      price: Number(v.price),
      duration_minutes: Number(v.duration_minutes),
      is_active: Boolean(v.is_active),
    });
    variantsByService.set(v.service_id, list);
  }

  return servicesRes.rows.map((row) => ({
    id: row.id,
    salon_id: row.salon_id,
    category_id: row.category_id,
    category_name: row.category_name,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    duration_minutes: Number(row.duration_minutes),
    buffer_minutes: Number(row.buffer_minutes),
    commission_pct_override:
      row.commission_pct_override === null
        ? null
        : Number(row.commission_pct_override),
    image_url: row.image_url,
    is_bookable_online: Boolean(row.is_bookable_online),
    is_active: Boolean(row.is_active),
    variants: variantsByService.get(row.id) ?? [],
  }));
}
