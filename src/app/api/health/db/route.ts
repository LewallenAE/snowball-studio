import { databaseHealth } from "../../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const health = await databaseHealth();
    const status = health.connected && health.schemaReady ? 200 : 503;
    return Response.json(health, { status });
  } catch {
    return Response.json(
      { connected: false, schemaReady: false },
      { status: 503 },
    );
  }
}
