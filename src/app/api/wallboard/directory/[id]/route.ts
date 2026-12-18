import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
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

const patchSchema = z.object({
  kind: z.enum(["team", "agent"]),
  teamKey: z.string().trim().min(1).max(60).optional(),
  displayName: z.string().trim().max(80).optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a #RRGGBB hex value")
    .optional(),
  agentId: z.string().trim().min(1).max(40).optional(),
  title: z.string().trim().max(80).optional(),
  entranceStyle: styleField.optional(),
  script: z.string().trim().max(600).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid ID." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid update." },
      { status: 400 }
    );
  }

  const { kind, ...fields } = parsed.data;

  if (kind === "team") {
    const { agentId: _a, title: _t, ...teamFields } = fields;
    void _a;
    void _t;
    const [updated] = await db
      .update(wallboardTeams)
      .set({ ...teamFields, updatedAt: new Date() })
      .where(eq(wallboardTeams.id, id))
      .returning();
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Team not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: updated.id });
  }

  const { color: _c, teamKey, ...agentFields } = fields;
  void _c;
  const [updated] = await db
    .update(wallboardAgents)
    .set({
      ...agentFields,
      ...(teamKey !== undefined ? { teamKey } : {}),
      updatedAt: new Date(),
    })
    .where(eq(wallboardAgents.id, id))
    .returning();
  if (!updated) {
    return NextResponse.json({ ok: false, error: "Agent not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, id: updated.id });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid ID." }, { status: 400 });
  }
  const kind = new URL(request.url).searchParams.get("kind") === "agent" ? "agent" : "team";

  const table = kind === "agent" ? wallboardAgents : wallboardTeams;
  const [deleted] = await db.delete(table).where(eq(table.id, id)).returning();
  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Entry not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, deletedId: id });
}
