import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { connectionCapabilities, vicidialConnections } from "@/db/schema";
import { encryptSecret } from "@/lib/crypto";
import { normalizeAndValidateVicidialUrl } from "@/lib/url-validator";
import {
  listConnectionSummaries,
  probeConnection,
  syncConnection,
  toConnectionSummary,
} from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().trim().min(2, "Connection label must be at least 2 characters").max(80),
  baseUrl: z.string().trim().min(3, "ViciDial URL is required").max(400),
  username: z.string().trim().min(1, "API username is required").max(120),
  password: z.string().min(1, "API password is required").max(256),
  sourceTag: z.string().trim().max(40).optional().default("ViciPulse"),
  mode: z.enum(["live", "sandbox"]).optional().default("live"),
  autoProbe: z.boolean().optional().default(true),
  setActive: z.boolean().optional().default(true),
  saveOnFailure: z.boolean().optional().default(false),
});

export async function GET() {
  try {
    const connections = await listConnectionSummaries();
    return NextResponse.json({ ok: true, connections });
  } catch (err) {
    console.error("[GET /api/connections]", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load ViciDial connections." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid connection payload.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const isSandbox = input.mode === "sandbox";

    let normalized;
    try {
      normalized = normalizeAndValidateVicidialUrl(input.baseUrl, { isSandbox });
    } catch (err) {
      return NextResponse.json(
        { ok: false, error: err instanceof Error ? err.message : "Invalid ViciDial URL." },
        { status: 400 }
      );
    }

    const existing = await listConnectionSummaries();
    const shouldBeActive = input.setActive || existing.length === 0;

    if (shouldBeActive) {
      await db.update(vicidialConnections).set({ isActive: false });
    }

    const [created] = await db
      .insert(vicidialConnections)
      .values({
        name: input.name,
        baseUrl: normalized.baseUrl,
        apiPath: normalized.apiPath,
        username: input.username,
        passwordEncrypted: encryptSecret(input.password),
        sourceTag: input.sourceTag || "ViciPulse",
        mode: input.mode,
        status: "pending",
        isActive: shouldBeActive,
      })
      .returning();

    let finalRow = created;
    let caps = await db
      .select()
      .from(connectionCapabilities)
      .where(eq(connectionCapabilities.connectionId, created.id));
    let syncSummary: { syncedKeys: string[]; failedKeys: string[] } | null = null;

    if (input.autoProbe) {
      const probed = await probeConnection(created.id);
      finalRow = probed.connection;
      caps = probed.capabilities;

      if (finalRow.status === "connected") {
        const synced = await syncConnection(created.id);
        syncSummary = { syncedKeys: synced.syncedKeys, failedKeys: synced.failedKeys };
        const [refreshed] = await db
          .select()
          .from(vicidialConnections)
          .where(eq(vicidialConnections.id, created.id));
        if (refreshed) finalRow = refreshed;
      } else if (!input.saveOnFailure) {
        // Remove failed unsaved draft and restore previous active connection
        await db.delete(vicidialConnections).where(eq(vicidialConnections.id, created.id));
        if (shouldBeActive && existing[0]) {
          await db
            .update(vicidialConnections)
            .set({ isActive: true })
            .where(eq(vicidialConnections.id, existing[0].id));
        }
        return NextResponse.json(
          {
            ok: false,
            status: finalRow.status,
            error:
              finalRow.statusMessage ??
              "Could not verify credentials against the ViciDial server.",
            normalizedEndpoint: normalized.fullEndpoint,
          },
          { status: 422 }
        );
      }
    }

    return NextResponse.json(
      {
        ok: true,
        connection: toConnectionSummary(finalRow, caps),
        syncSummary,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/connections]", err);
    return NextResponse.json(
      { ok: false, error: "Failed to create ViciDial connection." },
      { status: 500 }
    );
  }
}
