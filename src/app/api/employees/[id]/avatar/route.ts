import { NextResponse } from "next/server";
import { query } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA_URL_RE =
  /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=\s]+)$/;

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const { rows } = await query<{ avatar_url: string | null }>(
    `SELECT avatar_url
     FROM public.employees
     WHERE id = $1 AND is_active = true AND is_bookable = true
     LIMIT 1`,
    [id],
  );

  const raw = rows[0]?.avatar_url;
  if (!raw) {
    return new NextResponse(null, { status: 404 });
  }

  const match = DATA_URL_RE.exec(raw);
  if (!match) {
    return new NextResponse(null, { status: 404 });
  }

  const contentType = match[1]!;
  const buffer = Buffer.from(match[2]!, "base64");

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
