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
