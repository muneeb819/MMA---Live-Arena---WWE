import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { gatewayApiKeys, vicidialConnections } from "@/db/schema";
import { generateGatewayApiKey } from "@/lib/crypto";
import { isValidUuid } from "@/lib/utils";

export const dynamic = "force-dynamic";

const createKeySchema = z.object({
  name: z.string().trim().min(2, "Key name must be at least 2 characters").max(80),
  connectionId: z.string().trim().nullable().optional(),
});

export async function GET() {
  const rows = await db
    .select({
      id: gatewayApiKeys.id,
      name: gatewayApiKeys.name,
      keyPrefix: gatewayApiKeys.keyPrefix,
      connectionId: gatewayApiKeys.connectionId,
      connectionName: vicidialConnections.name,
      lastUsedAt: gatewayApiKeys.lastUsedAt,
      isRevoked: gatewayApiKeys.isRevoked,
      createdAt: gatewayApiKeys.createdAt,
    })
    .from(gatewayApiKeys)
    .leftJoin(vicidialConnections, eq(gatewayApiKeys.connectionId, vicidialConnections.id))
    .orderBy(desc(gatewayApiKeys.createdAt));

  return NextResponse.json({
    ok: true,
    keys: rows.map((r) => ({
      ...r,
      lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid API key request." },
      { status: 400 }
    );
  }

  let connectionId: string | null = null;
  if (parsed.data.connectionId) {
    if (!isValidUuid(parsed.data.connectionId)) {
      return NextResponse.json({ ok: false, error: "Invalid connectionId." }, { status: 400 });
    }
    connectionId = parsed.data.connectionId;
  }

  const { fullKey, keyPrefix, keyHash } = generateGatewayApiKey();
  const [created] = await db
    .insert(gatewayApiKeys)
    .values({
      name: parsed.data.name,
      keyPrefix,
      keyHash,
      connectionId,
    })
    .returning();

  return NextResponse.json(
    {
      ok: true,
      apiKey: fullKey, // Returned once only!
      key: {
        id: created.id,
        name: created.name,
        keyPrefix: created.keyPrefix,
        connectionId: created.connectionId,
        lastUsedAt: null,
        isRevoked: created.isRevoked,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
