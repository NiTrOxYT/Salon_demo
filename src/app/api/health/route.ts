import { NextResponse } from "next/server";
import { APP_CONFIG } from "@/config/app.config";
import { isDatabaseConfigured, query } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isDatabaseConfigured();
  let connected = false;

  if (configured) {
    try {
      await query("SELECT 1");
      connected = true;
    } catch {
      connected = false;
    }
  }

  const healthy = configured ? connected : true;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      product: APP_CONFIG.productName,
      version: APP_CONFIG.version,
      phase: APP_CONFIG.currentPhase,
      timestamp: new Date().toISOString(),
      database: {
        engine: "postgresql",
        configured,
        connected,
      },
    },
    { status: healthy ? 200 : 503 },
  );
}
