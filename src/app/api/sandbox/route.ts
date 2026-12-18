import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { connectionCapabilities, vicidialConnections } from "@/db/schema";
import { encryptSecret } from "@/lib/crypto";
import { probeConnection, syncConnection, toConnectionSummary } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await db.update(vicidialConnections).set({ isActive: false });
    const [created] = await db
      .insert(vicidialConnections)
      .values({
        name: "US-East Sandbox Dialer",
        baseUrl: "https://sandbox-dialer.vicipulse.local",
        apiPath: "/vicidial/non_agent_api.php",
        username: "api_analyst_6666",
        passwordEncrypted: encryptSecret("sandbox-demo-token"),
        sourceTag: "ViciPulse",
        mode: "sandbox",
        status: "pending",
        isActive: true,
        autoSyncSeconds: 60,
      })
      .returning();

    await probeConnection(created.id);
    await syncConnection(created.id);

    const [updated] = await db
      .select()
      .from(vicidialConnections)
      .where(eq(vicidialConnections.id, created.id));
    const caps = await db
      .select()
      .from(connectionCapabilities)
      .where(eq(connectionCapabilities.connectionId, created.id));

    return NextResponse.json(
      { ok: true, connection: toConnectionSummary(updated ?? created, caps) },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/sandbox]", err);
    return NextResponse.json(
      { ok: false, error: "Failed to provision sandbox ViciDial instance." },
      { status: 500 }
    );
  }
}
