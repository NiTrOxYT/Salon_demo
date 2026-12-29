import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { query } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [countRes, latestRes] = await Promise.all([
    query<{ unread_count: string }>(
      `SELECT COUNT(*)::text AS unread_count
       FROM public.notifications
       WHERE salon_id = $1
         AND (user_id IS NULL OR user_id = $2)
         AND read_at IS NULL`,
      [session.salonId, session.userId],
    ),
    query<{
      id: string;
      title: string;
      body: string;
      link_path: string | null;
      created_at: Date | string;
    }>(
      `SELECT id, title, body, link_path, created_at
       FROM public.notifications
       WHERE salon_id = $1
         AND (user_id IS NULL OR user_id = $2)
         AND read_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [session.salonId, session.userId],
    ),
  ]);

  const latest = latestRes.rows[0]
    ? {
        id: latestRes.rows[0].id,
        title: latestRes.rows[0].title,
        body: latestRes.rows[0].body,
        linkPath: latestRes.rows[0].link_path ?? "/notifications",
        createdAt: new Date(latestRes.rows[0].created_at).toISOString(),
      }
    : null;

  return NextResponse.json({
    unreadCount: Number(countRes.rows[0]?.unread_count ?? 0),
    latest,
  });
}
