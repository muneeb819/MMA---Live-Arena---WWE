import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { connectionCapabilities, vicidialConnections } from "@/db/schema";
import { encryptSecret } from "@/lib/crypto";
import { normalizeAndValidateVicidialUrl } from "@/lib/url-validator";
import { isValidUuid } from "@/lib/utils";
import { toConnectionSummary } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  baseUrl: z.string().trim().min(3).max(400).optional(),
  username: z.string().trim().min(1).max(120).optional(),
  password: z.string().max(256).optional(),
  sourceTag: z.string().trim().max(40).optional(),
  autoSyncSeconds: z.number().int().min(10).max(3600).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const [row] = await db
    .select()
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, id));
  if (!row) {
    return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
  }

  const caps = await db
    .select()
    .from(connectionCapabilities)
    .where(eq(connectionCapabilities.connectionId, id));

  return NextResponse.json({
    ok: true,
    connection: toConnectionSummary(row, caps),
    capabilities: caps.map((c) => ({
      ...c,
      checkedAt: c.checkedAt.toISOString(),
    })),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, id));
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const patch: Partial<typeof vicidialConnections.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (data.name !== undefined) patch.name = data.name;
  if (data.username !== undefined) patch.username = data.username;
  if (data.sourceTag !== undefined) patch.sourceTag = data.sourceTag || "ViciPulse";
  if (data.autoSyncSeconds !== undefined) patch.autoSyncSeconds = data.autoSyncSeconds;
  if (data.password && data.password.length > 0) {
    patch.passwordEncrypted = encryptSecret(data.password);
  }
  if (data.baseUrl !== undefined) {
    try {
      const normalized = normalizeAndValidateVicidialUrl(data.baseUrl, {
        isSandbox: existing.mode === "sandbox",
      });
      patch.baseUrl = normalized.baseUrl;
      patch.apiPath = normalized.apiPath;
    } catch (err) {
      return NextResponse.json(
        { ok: false, error: err instanceof Error ? err.message : "Invalid URL." },
        { status: 400 }
      );
    }
  }

  const [updated] = await db
    .update(vicidialConnections)
    .set(patch)
    .where(eq(vicidialConnections.id, id))
    .returning();

  const caps = await db
    .select()
    .from(connectionCapabilities)
    .where(eq(connectionCapabilities.connectionId, id));

  return NextResponse.json({
    ok: true,
    connection: toConnectionSummary(updated, caps),
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(vicidialConnections)
    .where(eq(vicidialConnections.id, id))
    .returning();

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
  }

  if (deleted.isActive) {
    const [nextConn] = await db
      .select()
      .from(vicidialConnections)
      .orderBy(desc(vicidialConnections.createdAt))
      .limit(1);
    if (nextConn) {
      await db
        .update(vicidialConnections)
        .set({ isActive: true })
        .where(eq(vicidialConnections.id, nextConn.id));
    }
  }

  return NextResponse.json({ ok: true, deletedId: id });
}
