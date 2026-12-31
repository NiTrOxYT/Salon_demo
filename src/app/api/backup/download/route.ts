import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { resolveLatestBackupForDownload } from "@/features/backup/services/backup.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session.role, "settings:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const latest = await resolveLatestBackupForDownload(session.salonId);
  if (!latest) {
    return NextResponse.json(
      { error: "No backup file found yet. Run a backup first." },
      { status: 404 },
    );
  }

  const stream = Readable.toWeb(
    createReadStream(latest.fullPath),
  ) as ReadableStream;

  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${latest.filename}"`,
      "Content-Length": String(latest.sizeBytes),
      "Cache-Control": "no-store",
    },
  });
}
