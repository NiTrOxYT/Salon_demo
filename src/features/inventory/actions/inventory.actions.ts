"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { getPool, query } from "@/lib/db/pool";
import type { ActionResult } from "@/types/common.types";
import { resolveQuantityDelta } from "../services/inventory-math";
import {
  productCategorySchema,
  productSchema,
  stockMovementSchema,
  supplierSchema,
} from "../validations/inventory.schema";

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export async function createProductCategoryAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("inventory:manage");
  const parsed = productCategorySchema.safeParse({
    name: formData.get("name"),
    description: String(formData.get("description") ?? ""),
  });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid category." };
  }
  try {
    await query(
      `INSERT INTO public.product_categories (salon_id, name, description)
       VALUES ($1,$2,NULLIF($3,''))`,
      [session.salonId, parsed.data.name, parsed.data.description ?? ""],
    );
  } catch (err) {
    if (isUniqueViolation(err)) {
      return { success: false, error: "Category already exists." };
    }
    return { success: false, error: "Could not create category." };
  }
  revalidatePath("/inventory");
  return { success: true };
}

export async function createSupplierAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("inventory:manage");
  const parsed = supplierSchema.safeParse({
    name: formData.get("name"),
    contact_name: String(formData.get("contact_name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    address: String(formData.get("address") ?? ""),
  });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid supplier." };
  }
  try {
    await query(
      `INSERT INTO public.suppliers (salon_id, name, contact_name, phone, email, address)
       VALUES ($1,$2,NULLIF($3,''),NULLIF($4,''),NULLIF($5,''),NULLIF($6,''))`,
      [
        session.salonId,
        parsed.data.name,
        parsed.data.contact_name ?? "",
        parsed.data.phone ?? "",
        parsed.data.email ?? "",
        parsed.data.address ?? "",
      ],
    );
  } catch {
    return { success: false, error: "Could not save supplier." };
  }
  revalidatePath("/inventory");
  return { success: true };
}

export async function saveProductAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("inventory:manage");
  const rawId = formData.get("id");
  const parsed = productSchema.safeParse({
    id: rawId && String(rawId).length > 0 ? String(rawId) : undefined,
    category_id: String(formData.get("category_id") ?? ""),
    supplier_id: String(formData.get("supplier_id") ?? ""),
    sku: String(formData.get("sku") ?? ""),
    name: formData.get("name"),
    unit: String(formData.get("unit") ?? "unit"),
    cost_price: formData.get("cost_price") ?? 0,
    sale_price: formData.get("sale_price") ?? 0,
    low_stock_threshold: formData.get("low_stock_threshold") ?? 5,
    expiry_date: String(formData.get("expiry_date") ?? ""),
    is_retail: formData.get("is_retail") === "on",
    is_consumable: formData.get("is_consumable") === "on",
    is_active: formData.get("is_active") === "on",
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Check product fields." };
  }

  const values = [
    parsed.data.category_id || null,
    parsed.data.supplier_id || null,
    parsed.data.sku || null,
    parsed.data.name,
    parsed.data.unit,
    parsed.data.cost_price,
    parsed.data.sale_price,
    parsed.data.low_stock_threshold,
    parsed.data.expiry_date || null,
    parsed.data.is_retail,
    parsed.data.is_consumable,
    parsed.data.is_active,
  ];

  try {
    if (parsed.data.id) {
      // Never allow direct overwrite of current_stock — must use stock_movements ledger
      await query(
        `UPDATE public.products
         SET category_id=$1, supplier_id=$2, sku=$3, name=$4, unit=$5,
             cost_price=$6, sale_price=$7, low_stock_threshold=$8,
             expiry_date=$9, is_retail=$10, is_consumable=$11, is_active=$12
         WHERE id=$13 AND salon_id=$14`,
        [...values, parsed.data.id, session.salonId],
      );
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "product.updated",
        entityType: "products",
        entityId: parsed.data.id,
        afterState: { name: parsed.data.name },
      });
    } else {
      const { rows } = await query<{ id: string }>(
        `INSERT INTO public.products (
           salon_id, branch_id, category_id, supplier_id, sku, name, unit,
           cost_price, sale_price, low_stock_threshold, expiry_date,
           is_retail, is_consumable, is_active
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING id`,
        [session.salonId, session.branchId, ...values],
      );
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "product.created",
        entityType: "products",
        entityId: rows[0]?.id ?? null,
        afterState: { name: parsed.data.name },
      });
    }
  } catch (err) {
    if (isUniqueViolation(err)) {
      return { success: false, error: "A product with this SKU already exists." };
    }
    return { success: false, error: "Could not save product." };
  }

  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function recordStockMovementAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("inventory:manage");

  const parsed = stockMovementSchema.safeParse({
    product_id: formData.get("product_id"),
    movement_type: formData.get("movement_type"),
    quantity: formData.get("quantity"),
    unit_cost: formData.get("unit_cost") ?? "",
    reason: formData.get("reason"),
  });

  if (!parsed.success || !session.branchId) {
    return {
      success: false,
      error: parsed.error?.issues[0]?.message ?? "Check stock movement details.",
    };
  }

  const delta = resolveQuantityDelta(parsed.data.movement_type, parsed.data.quantity);
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");

    const prodRes = await client.query<{ id: string; name: string; current_stock: string }>(
      `SELECT id, name, current_stock FROM public.products
       WHERE id = $1 AND salon_id = $2 FOR UPDATE`,
      [parsed.data.product_id, session.salonId],
    );
    const prod = prodRes.rows[0];
    if (!prod) {
      await client.query("ROLLBACK");
      return { success: false, error: "Product not found." };
    }

    await client.query(
      `INSERT INTO public.stock_movements (
         salon_id, branch_id, product_id, movement_type, quantity_delta,
         unit_cost, reason, recorded_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        session.salonId,
        session.branchId,
        prod.id,
        parsed.data.movement_type,
        delta,
        parsed.data.unit_cost,
        parsed.data.reason,
        session.userId,
      ],
    );

    await client.query(
      `UPDATE public.products
       SET current_stock = current_stock + $1,
           cost_price = COALESCE($2, cost_price)
       WHERE id = $3`,
      [
        delta,
        parsed.data.movement_type === "purchase" ? parsed.data.unit_cost : null,
        prod.id,
      ],
    );

    await client.query("COMMIT");

    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: `stock.${parsed.data.movement_type}`,
      entityType: "stock_movements",
      entityId: prod.id,
      afterState: { delta, reason: parsed.data.reason },
    });
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not record stock movement." };
  } finally {
    client.release();
  }

  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true };
}
