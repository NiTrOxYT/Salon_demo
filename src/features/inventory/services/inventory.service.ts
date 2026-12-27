import { query } from "@/lib/db/pool";
import type {
  ProductCategory,
  ProductRecord,
  StockMovementRecord,
  SupplierRecord,
} from "../types/inventory.types";

export async function listInventorySnapshot(salonId: string): Promise<{
  products: ProductRecord[];
  categories: ProductCategory[];
  suppliers: SupplierRecord[];
  movements: StockMovementRecord[];
}> {
  const [prodRes, catRes, supRes, movRes] = await Promise.all([
    query<{
      id: string;
      category_id: string | null;
      category_name: string | null;
      supplier_id: string | null;
      supplier_name: string | null;
      sku: string | null;
      name: string;
      unit: string;
      cost_price: string;
      sale_price: string;
      current_stock: string;
      low_stock_threshold: string;
      expiry_date: Date | string | null;
      is_retail: boolean;
      is_consumable: boolean;
      is_active: boolean;
    }>(
      `SELECT p.id, p.category_id, c.name AS category_name,
              p.supplier_id, s.name AS supplier_name,
              p.sku, p.name, p.unit, p.cost_price, p.sale_price,
              p.current_stock, p.low_stock_threshold, p.expiry_date,
              p.is_retail, p.is_consumable, p.is_active
       FROM public.products p
       LEFT JOIN public.product_categories c ON c.id = p.category_id
       LEFT JOIN public.suppliers s ON s.id = p.supplier_id
       WHERE p.salon_id = $1
       ORDER BY p.is_active DESC, p.name ASC`,
      [salonId],
    ),
    query<ProductCategory>(
      `SELECT id, name, description FROM public.product_categories
       WHERE salon_id = $1 AND is_active = true ORDER BY name ASC`,
      [salonId],
    ),
    query<SupplierRecord>(
      `SELECT id, name, contact_name, phone, email, address, is_active
       FROM public.suppliers WHERE salon_id = $1 ORDER BY name ASC`,
      [salonId],
    ),
    query<{
      id: string;
      product_id: string;
      product_name: string;
      movement_type: StockMovementRecord["movement_type"];
      quantity_delta: string;
      unit_cost: string | null;
      reason: string;
      created_at: Date | string;
    }>(
      `SELECT m.id, m.product_id, p.name AS product_name,
              m.movement_type, m.quantity_delta, m.unit_cost, m.reason, m.created_at
       FROM public.stock_movements m
       JOIN public.products p ON p.id = m.product_id
       WHERE m.salon_id = $1
       ORDER BY m.created_at DESC
       LIMIT 60`,
      [salonId],
    ),
  ]);

  return {
    products: prodRes.rows.map((r) => ({
      ...r,
      cost_price: Number(r.cost_price),
      sale_price: Number(r.sale_price),
      current_stock: Number(r.current_stock),
      low_stock_threshold: Number(r.low_stock_threshold),
      expiry_date: r.expiry_date ? new Date(r.expiry_date).toISOString().slice(0, 10) : null,
    })),
    categories: catRes.rows,
    suppliers: supRes.rows,
    movements: movRes.rows.map((m) => ({
      ...m,
      quantity_delta: Number(m.quantity_delta),
      unit_cost: m.unit_cost === null ? null : Number(m.unit_cost),
      created_at: new Date(m.created_at).toISOString(),
    })),
  };
}
