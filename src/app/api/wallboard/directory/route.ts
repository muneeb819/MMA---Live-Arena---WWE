import { NextResponse } from "next/server";
import { z } from "zod";
import { asc, desc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { wallboardAgents, wallboardTeams } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";

export const dynamic = "force-dynamic";

const styleField = z
  .string()
  .trim()
  .max(80)
  .refine(
    (v) =>
      v === "" ||
      v === "auto" ||
      ["wwe", "stadium", "neon", "royal", "wave"].includes(v) ||
      /^pack:[a-zA-Z0-9_-]{2,60}$/.test(v),
    "Invalid entrance style"
  );

const teamSchema = z.object({
  kind: z.literal("team"),
  connectionId: z.string().uuid().nullable().optional(),
  teamKey: z.string().trim().min(1, "Team key is required").max(60),
  displayName: z.string().trim().min(1, "Display name is required").max(80),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a #RRGGBB hex value")
    .default("#2AA9FF"),
  entranceStyle: styleField.default(""),
  script: z.string().trim().max(600).default(""),
  isActive: z.boolean().default(true),
});

const agentSchema = z.object({
  kind: z.literal("agent"),
  connectionId: z.string().uuid().nullable().optional(),
  agentId: z.string().trim().min(1, "Agent ID is required").max(40),
  displayName: z.string().trim().max(80).default(""),
  title: z.string().trim().max(80).default(""),
  teamKey: z.string().trim().max(60).default(""),
  entranceStyle: styleField.default(""),
  script: z.string().trim().max(600).default(""),
  isActive: z.boolean().default(true),
});

const createSchema = z.discriminatedUnion("kind", [teamSchema, agentSchema]);

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const connectionId = url.searchParams.get("connectionId");
    const scoped = connectionId && isValidUuid(connectionId);

    const teamRows = await db
      .select()
      .from(wallboardTeams)
      .where(
        scoped
          ? or(eq(wallboardTeams.connectionId, connectionId), isNull(wallboardTeams.connectionId))
          : undefined
      )
      .orderBy(asc(wallboardTeams.teamKey));

    const agentRows = await db
      .select()
      .from(wallboardAgents)
      .where(
        scoped
          ? or(eq(wallboardAgents.connectionId, connectionId), isNull(wallboardAgents.connectionId))
          : undefined
      )
      .orderBy(asc(wallboardAgents.agentId));

    return NextResponse.json({
      ok: true,
      teams: teamRows.map((t) => ({
        id: t.id,
        connectionId: t.connectionId,
        teamKey: t.teamKey,
        displayName: t.displayName,
        color: t.color,
        entranceStyle: t.entranceStyle,
        script: t.script,
        isActive: t.isActive,
      })),
      agents: agentRows.map((a) => ({
        id: a.id,
        connectionId: a.connectionId,
        agentId: a.agentId,
        displayName: a.displayName,
        title: a.title,
        teamKey: a.teamKey,
        entranceStyle: a.entranceStyle,
        script: a.script,
        isActive: a.isActive,
      })),
    });
  } catch (err) {
    console.error("[GET /api/wallboard/directory]", err);
    return NextResponse.json({ ok: false, error: "Failed to load directory." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid payload." },
        { status: 400 }
      );
    }

    if (parsed.data.kind === "team") {
      const [created] = await db
        .insert(wallboardTeams)
        .values({
          connectionId: parsed.data.connectionId ?? null,
          teamKey: parsed.data.teamKey,
          displayName: parsed.data.displayName,
          color: parsed.data.color,
          entranceStyle: parsed.data.entranceStyle,
          script: parsed.data.script,
          isActive: parsed.data.isActive,
        })
        .returning();
      return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
    }

    const [created] = await db
      .insert(wallboardAgents)
      .values({
        connectionId: parsed.data.connectionId ?? null,
        agentId: parsed.data.agentId,
        displayName: parsed.data.displayName,
        title: parsed.data.title,
        teamKey: parsed.data.teamKey,
        entranceStyle: parsed.data.entranceStyle,
        script: parsed.data.script,
        isActive: parsed.data.isActive,
      })
      .returning();
    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/wallboard/directory]", err);
    return NextResponse.json({ ok: false, error: "Failed to create entry." }, { status: 500 });
  }
}

// Keep desc import used for stable ordering fallback
void desc;
