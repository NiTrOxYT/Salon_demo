"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit";
import { getPool, query } from "@/lib/db/pool";
import type { ActionResult } from "@/types/common.types";
import {
  serviceCategorySchema,
  serviceSchema,
  serviceVariantSchema,
} from "../validations/service.schema";

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export async function createServiceCategoryAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("services:manage");

  const parsed = serviceCategorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted category fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const { rows } = await query<{ id: string; name: string }>(
      `INSERT INTO public.service_categories (salon_id, name, description)
       VALUES ($1, $2, $3)
       RETURNING id, name`,
      [session.salonId, parsed.data.name, parsed.data.description || null],
    );
    const created = rows[0];
    if (created) {
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "service_category.created",
        entityType: "service_categories",
        entityId: created.id,
        afterState: { name: created.name },
      });
    }
  } catch (err) {
    if (isUniqueViolation(err)) {
      return {
        success: false,
        error: "A category with this name already exists.",
      };
    }
    return { success: false, error: "Could not create category." };
  }

  revalidatePath("/services");
  revalidatePath("/appointments");
  revalidatePath("/booking");
  revalidatePath("/menu");
  return { success: true };
}

export async function updateServiceCategoryAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("services:manage");

  const parsed = serviceCategorySchema.safeParse({
    id: String(formData.get("id") ?? ""),
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success || !parsed.data.id) {
    return {
      success: false,
      error: "Please fix the highlighted category fields.",
      fieldErrors: parsed.success ? undefined : parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const res = await query<{ id: string; name: string }>(
      `UPDATE public.service_categories
       SET name = $1, description = $2
       WHERE id = $3 AND salon_id = $4
       RETURNING id, name`,
      [
        parsed.data.name,
        parsed.data.description || null,
        parsed.data.id,
        session.salonId,
      ],
    );
    if (!res.rowCount) {
      return { success: false, error: "Category not found." };
    }
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "service_category.updated",
      entityType: "service_categories",
      entityId: parsed.data.id,
      afterState: { name: parsed.data.name },
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return {
        success: false,
        error: "A category with this name already exists.",
      };
    }
    return { success: false, error: "Could not update category." };
  }

  revalidatePath("/services");
  revalidatePath("/appointments");
  revalidatePath("/booking");
  revalidatePath("/menu");
  return { success: true };
}

export async function deleteServiceCategoryAction(
  categoryId: string,
): Promise<ActionResult> {
  const session = await requirePermission("services:manage");

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      categoryId,
    )
  ) {
    return { success: false, error: "Invalid category ID." };
  }

  try {
    const res = await query<{ id: string; name: string }>(
      `DELETE FROM public.service_categories
       WHERE id = $1 AND salon_id = $2
       RETURNING id, name`,
      [categoryId, session.salonId],
    );
    const deleted = res.rows[0];
    if (!deleted) {
      return { success: false, error: "Category not found." };
    }
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "service_category.deleted",
      entityType: "service_categories",
      entityId: categoryId,
      beforeState: { name: deleted.name },
    });
  } catch {
    return { success: false, error: "Could not delete category." };
  }

  revalidatePath("/services");
  revalidatePath("/appointments");
  revalidatePath("/booking");
  revalidatePath("/menu");
  revalidatePath("/");
  return { success: true };
}

export async function reorderServiceCategoriesAction(
  orderedIds: string[],
): Promise<ActionResult> {
  const session = await requirePermission("services:manage");

  const uuidRe =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (
    !Array.isArray(orderedIds) ||
    orderedIds.length === 0 ||
    orderedIds.some((id) => !uuidRe.test(id))
  ) {
    return { success: false, error: "Invalid category order." };
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    for (let idx = 0; idx < orderedIds.length; idx++) {
      await client.query(
        `UPDATE public.service_categories
         SET sort_order = $1
         WHERE id = $2 AND salon_id = $3`,
        [idx, orderedIds[idx], session.salonId],
      );
    }
    await client.query("COMMIT");
  } catch {
    await client.query("ROLLBACK");
    return { success: false, error: "Could not save category order." };
  } finally {
    client.release();
  }

  await recordAuditLog({
    salonId: session.salonId,
    actorUserId: session.userId,
    action: "service_category.reordered",
    entityType: "service_categories",
    afterState: { ordered_ids: orderedIds },
  });

  revalidatePath("/services");
  revalidatePath("/appointments");
  revalidatePath("/booking");
  revalidatePath("/menu");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}

export async function saveServiceAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("services:manage");

  const rawId = formData.get("id");
  const parsed = serviceSchema.safeParse({
    id: rawId && String(rawId).length > 0 ? String(rawId) : undefined,
    category_id: String(formData.get("category_id") ?? ""),
    name: formData.get("name"),
    description: String(formData.get("description") ?? ""),
    price: formData.get("price"),
    duration_minutes: formData.get("duration_minutes"),
    buffer_minutes: formData.get("buffer_minutes") ?? 0,
    commission_pct_override: formData.get("commission_pct_override") ?? "",
    is_bookable_online: formData.get("is_bookable_online") === "on",
    is_active: formData.get("is_active") === "on",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted service fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const values = [
    parsed.data.category_id || null,
    parsed.data.name,
    parsed.data.description || null,
    parsed.data.price,
    parsed.data.duration_minutes,
    parsed.data.buffer_minutes,
    parsed.data.commission_pct_override,
    parsed.data.is_bookable_online,
    parsed.data.is_active,
  ];

  try {
    if (parsed.data.id) {
      await query(
        `UPDATE public.services
         SET category_id = $1, name = $2, description = $3, price = $4,
             duration_minutes = $5, buffer_minutes = $6, commission_pct_override = $7,
             is_bookable_online = $8, is_active = $9
         WHERE id = $10 AND salon_id = $11`,
        [...values, parsed.data.id, session.salonId],
      );
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "service.updated",
        entityType: "services",
        entityId: parsed.data.id,
        afterState: parsed.data,
      });
    } else {
      const { rows } = await query<{ id: string }>(
        `INSERT INTO public.services (
           salon_id, category_id, name, description, price, duration_minutes,
           buffer_minutes, commission_pct_override, is_bookable_online, is_active
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING id`,
        [session.salonId, ...values],
      );
      await recordAuditLog({
        salonId: session.salonId,
        actorUserId: session.userId,
        action: "service.created",
        entityType: "services",
        entityId: rows[0]?.id ?? null,
        afterState: parsed.data,
      });
    }
  } catch {
    return {
      success: false,
      error: parsed.data.id
        ? "Could not update service."
        : "Could not create service.",
    };
  }

  revalidatePath("/services");
  return { success: true };
}

export async function toggleServiceStatusAction(
  serviceId: string,
  nextActive: boolean,
): Promise<ActionResult> {
  const session = await requirePermission("services:manage");

  try {
    await query(
      `UPDATE public.services SET is_active = $1 WHERE id = $2 AND salon_id = $3`,
      [nextActive, serviceId, session.salonId],
    );
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: nextActive ? "service.activated" : "service.deactivated",
      entityType: "services",
      entityId: serviceId,
      afterState: { is_active: nextActive },
    });
  } catch {
    return { success: false, error: "Could not update service status." };
  }

  revalidatePath("/services");
  return { success: true };
}

export async function addServiceVariantAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("services:manage");

  const parsed = serviceVariantSchema.safeParse({
    service_id: formData.get("service_id"),
    name: formData.get("name"),
    price: formData.get("price"),
    duration_minutes: formData.get("duration_minutes"),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted variant fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    // Ensure target service belongs to this salon
    const svc = await query(
      "SELECT id FROM public.services WHERE id = $1 AND salon_id = $2",
      [parsed.data.service_id, session.salonId],
    );
    if (!svc.rowCount) {
      return { success: false, error: "Service not found." };
    }

    const { rows } = await query<{ id: string }>(
      `INSERT INTO public.service_variants (salon_id, service_id, name, price, duration_minutes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [
        session.salonId,
        parsed.data.service_id,
        parsed.data.name,
        parsed.data.price,
        parsed.data.duration_minutes,
      ],
    );
    await recordAuditLog({
      salonId: session.salonId,
      actorUserId: session.userId,
      action: "service_variant.created",
      entityType: "service_variants",
      entityId: rows[0]?.id ?? null,
      afterState: parsed.data,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return {
        success: false,
        error: "A variant with this name already exists for this service.",
      };
    }
    return { success: false, error: "Could not add variant." };
  }

  revalidatePath("/services");
  return { success: true };
}
