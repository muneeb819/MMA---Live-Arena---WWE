import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const ttsSchema = z.object({
  text: z.string().trim().min(2).max(600),
  provider: z.enum(["elevenlabs", "openai"]).default("elevenlabs"),
  voiceId: z.string().trim().min(1).max(120),
  modelId: z.string().trim().max(80).optional(),
});

/**
 * Server-side text-to-speech proxy so TTS API keys never reach the browser.
 * Configure ELEVENLABS_API_KEY and/or OPENAI_API_KEY in the environment.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = ttsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid TTS request." },
      { status: 400 }
    );
  }

  const { text, provider, voiceId, modelId } = parsed.data;

  try {
    if (provider === "elevenlabs") {
      const key = process.env.ELEVENLABS_API_KEY;
      if (!key) {
        return NextResponse.json(
          { ok: false, error: "ELEVENLABS_API_KEY is not configured on the server." },
          { status: 501 }
        );
      }
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
        {
          method: "POST",
          headers: {
            "xi-api-key": key,
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text,
            model_id: modelId || "eleven_multilingual_v2",
            voice_settings: { stability: 0.45, similarity_boost: 0.8 },
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        return NextResponse.json(
          { ok: false, error: `ElevenLabs TTS failed (HTTP ${res.status}).`, detail: detail.slice(0, 300) },
          { status: 502 }
        );
      }
      const buf = await res.arrayBuffer();
      return new NextResponse(buf, {
        status: 200,
        headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
      });
    }

    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      return NextResponse.json(
        { ok: false, error: "OPENAI_API_KEY is not configured on the server." },
        { status: 501 }
      );
    }
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelId || "tts-1",
        voice: voiceId,
        input: text,
        response_format: "mp3",
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return NextResponse.json(
        { ok: false, error: `OpenAI TTS failed (HTTP ${res.status}).`, detail: detail.slice(0, 300) },
        { status: 502 }
      );
    }
    const buf = await res.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "TTS request failed.",
      },
      { status: 502 }
    );
  }
}
