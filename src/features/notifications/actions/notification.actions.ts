"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { query } from "@/lib/db/pool";

export async function markAllNotificationsReadAction(): Promise<void> {
  const session = await requireSession();
  await query(
    `UPDATE public.notifications SET read_at = now()
     WHERE salon_id = $1 AND (user_id IS NULL OR user_id = $2) AND read_at IS NULL`,
    [session.salonId, session.userId],
  );
  revalidatePath("/notifications");
}
