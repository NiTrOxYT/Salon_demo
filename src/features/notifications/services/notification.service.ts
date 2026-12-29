import { query } from "@/lib/db/pool";

export interface NotificationInput {
  salonId: string;
  userId?: string | null;
  title: string;
  body: string;
  linkPath?: string | null;
}

/**
 * Provider-independent in-app notification writer.
 * WhatsApp messaging is intentionally excluded from AVENIQ SalonOS.
 */
export async function createInAppNotification(
  input: NotificationInput,
): Promise<void> {
  try {
    await query(
      `INSERT INTO public.notifications (salon_id, user_id, channel, title, body, link_path)
       VALUES ($1, $2, 'in_app', $3, $4, $5)`,
      [
        input.salonId,
        input.userId ?? null,
        input.title,
        input.body,
        input.linkPath ?? null,
      ],
    );
  } catch (err) {
    console.error("[notifications] Failed to create notification:", err);
  }
}

/**
 * Sends targeted in-app notifications to all active admins/owners/receptionists
 * AND any specified employees who have linked login accounts (deduplicated).
 */
export async function notifyBookingRecipients(input: {
  salonId: string;
  employeeIds?: string[];
  includeAdmins?: boolean;
  title: string;
  body: string;
  linkPath?: string | null;
  adminLinkPath?: string | null;
}): Promise<void> {
  try {
    const adminIds = new Set<string>();
    const stylistIds = new Set<string>();

    if (input.includeAdmins !== false) {
      const adminRes = await query<{ user_id: string }>(
        `SELECT DISTINCT user_id FROM public.salon_members
         WHERE salon_id = $1
           AND is_active = true
           AND role IN ('owner', 'admin', 'receptionist')`,
        [input.salonId],
      );
      for (const row of adminRes.rows) adminIds.add(row.user_id);
    }

    if (input.employeeIds && input.employeeIds.length > 0) {
      const empRes = await query<{ user_id: string }>(
        `SELECT DISTINCT user_id FROM public.employees
         WHERE salon_id = $1
           AND is_active = true
           AND user_id IS NOT NULL
           AND id = ANY($2::uuid[])`,
        [input.salonId, input.employeeIds],
      );
      for (const row of empRes.rows) {
        if (!adminIds.has(row.user_id)) {
          stylistIds.add(row.user_id);
        }
      }
    }

    const inserts: Promise<void>[] = [];
    for (const userId of adminIds) {
      inserts.push(
        createInAppNotification({
          salonId: input.salonId,
          userId,
          title: input.title,
          body: input.body,
          linkPath: input.adminLinkPath ?? input.linkPath ?? "/appointments",
        }),
      );
    }
    for (const userId of stylistIds) {
      inserts.push(
        createInAppNotification({
          salonId: input.salonId,
          userId,
          title: input.title,
          body: input.body,
          linkPath: input.linkPath ?? "/my-day",
        }),
      );
    }

    await Promise.all(inserts);
  } catch (err) {
    console.error("[notifications] Failed to fan out notifications:", err);
  }
}

export async function listNotifications(salonId: string, userId: string) {
  const { rows } = await query<{
    id: string;
    title: string;
    body: string;
    link_path: string | null;
    read_at: Date | string | null;
    created_at: Date | string;
  }>(
    `SELECT id, title, body, link_path, read_at, created_at
     FROM public.notifications
     WHERE salon_id = $1 AND (user_id IS NULL OR user_id = $2)
     ORDER BY created_at DESC
     LIMIT 40`,
    [salonId, userId],
  );
  return rows.map((r) => ({
    ...r,
    read_at: r.read_at ? new Date(r.read_at).toISOString() : null,
    created_at: new Date(r.created_at).toISOString(),
  }));
}
