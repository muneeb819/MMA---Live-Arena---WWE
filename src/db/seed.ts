import "dotenv/config";
import { count, eq } from "drizzle-orm";
import { db, pool } from "./index";
import { vicidialConnections } from "./schema";
import { encryptSecret } from "../lib/crypto";
import { probeConnection, syncConnection } from "../lib/vicidial/client";

async function seed() {
  const [{ value }] = await db.select({ value: count() }).from(vicidialConnections);
  if (Number(value) > 0) {
    console.log(`[seed] ${value} ViciDial connection(s) already exist — skipping initial seed.`);
    await pool.end();
    return;
  }

  console.log("[seed] Creating initial Built-in Sandbox ViciDial instance...");
  const [conn] = await db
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

  console.log(`[seed] Probing capabilities for ${conn.id}...`);
  const probed = await probeConnection(conn.id);
  console.log(
    `[seed] Discovered ${probed.summary.total} functions: ${probed.summary.allowed} allowed, ${probed.summary.paramRequired} param-required, ${probed.summary.denied} denied.`
  );

  console.log("[seed] Syncing initial telemetry snapshots...");
  const synced = await syncConnection(conn.id);
  console.log(`[seed] Synced ${synced.syncedKeys.length} datasets.`);

  await db
    .update(vicidialConnections)
    .set({ isActive: true })
    .where(eq(vicidialConnections.id, conn.id));

  await pool.end();
  console.log("[seed] Done.");
}

seed().catch(async (err) => {
  console.error("[seed] Failed:", err);
  await pool.end();
  process.exit(1);
});
