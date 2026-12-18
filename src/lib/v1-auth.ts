import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { gatewayApiKeys, vicidialConnections, type VicidialConnectionRow } from "@/db/schema";
import { hashApiKey } from "@/lib/crypto";
import { isValidUuid } from "@/lib/utils";

export interface V1AuthResult {
  ok: true;
  connection: VicidialConnectionRow;
  keyId: string;
  keyName: string;
  scopedConnectionId: string | null;
}

export async function authenticateV1Request(
  request: Request
): Promise<V1AuthResult | { ok: false; response: NextResponse }> {
  const authHeader = request.headers.get("authorization") ?? "";
  const xApiKey = request.headers.get("x-api-key") ?? "";

  let rawKey = "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    rawKey = authHeader.slice(7).trim();
  } else if (xApiKey.trim()) {
    rawKey = xApiKey.trim();
  }

  if (!rawKey) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: "Missing API key. Pass Authorization: Bearer <vp_live_...> or x-api-key header.",
        },
        { status: 401 }
      ),
    };
  }

  const keyHash = hashApiKey(rawKey);
  const [keyRow] = await db
    .select()
    .from(gatewayApiKeys)
    .where(and(eq(gatewayApiKeys.keyHash, keyHash), eq(gatewayApiKeys.isRevoked, false)));

  if (!keyRow) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Invalid or revoked ViciPulse API key." },
        { status: 401 }
      ),
    };
  }

  // Update lastUsedAt asynchronously without blocking
  db.update(gatewayApiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(gatewayApiKeys.id, keyRow.id))
    .catch(() => {});

  const url = new URL(request.url);
  const requestedConnId = url.searchParams.get("connectionId")?.trim() || null;

  if (keyRow.connectionId && requestedConnId && requestedConnId !== keyRow.connectionId) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "API key is scoped to a different ViciDial connection." },
        { status: 403 }
      ),
    };
  }

  const targetId = keyRow.connectionId ?? requestedConnId;
  let connection: VicidialConnectionRow | undefined;

  if (targetId) {
    if (!isValidUuid(targetId)) {
      return {
        ok: false,
        response: NextResponse.json({ ok: false, error: "Invalid connectionId UUID." }, { status: 400 }),
      };
    }
    const [found] = await db
      .select()
      .from(vicidialConnections)
      .where(eq(vicidialConnections.id, targetId));
    connection = found;
  } else {
    const [active] = await db
      .select()
      .from(vicidialConnections)
      .orderBy(desc(vicidialConnections.isActive), desc(vicidialConnections.createdAt))
      .limit(1);
    connection = active;
  }

  if (!connection) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "No ViciDial connection found. Attach a server in ViciPulse first." },
        { status: 404 }
      ),
    };
  }

  return {
    ok: true,
    connection,
    keyId: keyRow.id,
    keyName: keyRow.name,
    scopedConnectionId: keyRow.connectionId,
  };
}
