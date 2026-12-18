"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Music,
  Volume2,
  Mic,
  Plus,
  Trash2,
  Pencil,
  Play,
  Square,
  Check,
  Loader2,
  Sparkles,
  Link2,
  Radio,
  AlertCircle,
  Headphones,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import { useWallboard } from "@/components/wallboard";
import {
  listBrowserVoices,
  playPackLayer,
  previewPackAudio,
  speakPackScript,
  stopAllBroadcastAudio,
  unlockAudio,
} from "@/components/wallboard/sound";
import { cn } from "@/lib/utils";
import type {
  EntranceStyleChoice,
  EntranceStyleId,
  SoundPack,
  TtsProvider,
  VoiceMode,
} from "@/components/wallboard/types";

const SAMPLE_INFO = {
  name: "Priya Nair",
  team: "SALES_TEAM",
  campaign: "SOLAR_QA",
  sales: 23,
  rank: 2,
  ext: "8003",
  delta: 1,
};

const PLACEHOLDERS = ["{name}", "{team}", "{campaign}", "{sales}", "{rank}", "{ext}", "{delta}"];

const DEFAULT_SCRIPT =
  "Ladies and gentlemen! Sale closed by {name}! Team {team}, campaign {campaign}. {sales} sales today, ranked number {rank}!";

const EMPTY_FORM = {
  soundId: "",
  name: "",
  displayStyle: "wwe" as EntranceStyleId,
  musicUrl: "",
  sfxUrl: "",
  voiceMode: "browser" as VoiceMode,
  apiProvider: "elevenlabs" as TtsProvider,
  apiVoiceId: "",
  voiceName: "",
  rate: 1,
  pitch: 1,
  volume: 1,
  script: DEFAULT_SCRIPT,
  isActive: true,
};

type PackForm = typeof EMPTY_FORM;

export default function SoundStudioPage() {
  const { activeConnection, loadingConnections, notify } = useApp();
  const { stats } = useWallboard();

  const [form, setForm] = useState<PackForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [voices, setVoices] = useState<Array<{ name: string; lang: string; voiceURI: string }>>([]);
  const [providers, setProviders] = useState<{ elevenlabs: boolean; openai: boolean }>({
    elevenlabs: false,
    openai: false,
  });

  const packs = stats.soundPacks;
  const activeChoice = stats.entranceStyle as EntranceStyleChoice;

  const loadVoices = useCallback(() => {
    const list = listBrowserVoices();
    if (list.length > 0) setVoices(list);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadVoices();
      void fetch("/api/wallboard/sound-packs")
        .then((r) => r.json())
        .then((d) => {
          if (d.ok && d.providers) setProviders(d.providers);
        })
        .catch(() => {});
    }, 0);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    }
    return () => {
      clearTimeout(timer);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
      }
    };
  }, [loadVoices]);

  const formPack: SoundPack = useMemo(
    () => ({
      id: editingId ?? "draft",
      connectionId: activeConnection?.id ?? null,
      soundId: form.soundId || "draft",
      name: form.name || "Draft pack",
      displayStyle: form.displayStyle,
      musicUrl: form.musicUrl,
      sfxUrl: form.sfxUrl,
      voiceMode: form.voiceMode,
      apiProvider: form.apiProvider,
      apiVoiceId: form.apiVoiceId,
      voiceName: form.voiceName,
      rate: form.rate,
      pitch: form.pitch,
      volume: form.volume,
      script: form.script,
      isActive: form.isActive,
      sortOrder: 0,
    }),
    [form, editingId, activeConnection?.id]
  );

  function startEdit(pack: SoundPack) {
    setEditingId(pack.id);
    setForm({
      soundId: pack.soundId,
      name: pack.name,
      displayStyle: pack.displayStyle,
      musicUrl: pack.musicUrl,
      sfxUrl: pack.sfxUrl,
      voiceMode: pack.voiceMode,
      apiProvider: pack.apiProvider,
      apiVoiceId: pack.apiVoiceId,
      voiceName: pack.voiceName,
      rate: pack.rate,
      pitch: pack.pitch,
      volume: pack.volume,
      script: pack.script,
      isActive: pack.isActive,
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        connectionId: activeConnection?.id ?? null,
        soundId: form.soundId.trim(),
        name: form.name.trim(),
        displayStyle: form.displayStyle,
        musicUrl: form.musicUrl.trim(),
        sfxUrl: form.sfxUrl.trim(),
        voiceMode: form.voiceMode,
        apiProvider: form.apiProvider,
        apiVoiceId: form.apiVoiceId.trim(),
        voiceName: form.voiceName,
        rate: form.rate,
        pitch: form.pitch,
        volume: form.volume,
        script: form.script.trim(),
        isActive: form.isActive,
      };
      const res = await fetch(
        editingId ? `/api/wallboard/sound-packs/${editingId}` : "/api/wallboard/sound-packs",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify({ type: "error", title: "Could not save sound pack", message: data.error });
        return;
      }
      await stats.refreshSoundPacks();
      notify({
        type: "success",
        title: editingId ? "Sound pack updated" : "Sound pack created",
        message: `${payload.name} (${payload.soundId})`,
      });
      resetForm();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(pack: SoundPack) {
    if (!window.confirm(`Delete sound pack "${pack.name}"?`)) return;
    const res = await fetch(`/api/wallboard/sound-packs/${pack.id}`, { method: "DELETE" });
    if (res.ok) {
      await stats.refreshSoundPacks();
      if (editingId === pack.id) resetForm();
      notify({ type: "info", title: "Sound pack deleted" });
    }
  }

  if (loadingConnections) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#050811]">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (!activeConnection) {
    return (
      <div className="min-h-full bg-[#f6f8fb] px-4 py-6 sm:px-6 lg:px-8">
        <EmptyConnectionState />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#050811] px-4 py-6 text-white sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-[1440px] space-y-6">
        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/[0.04] p-6 backdrop-blur-2xl">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(16,185,129,0.2),transparent_55%),radial-gradient(ellipse_at_right,rgba(99,102,241,0.2),transparent_55%)]" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                <Music className="h-3 w-3" />
                Sound &amp; Voice Studio
              </span>
              <h1 className="mt-2 text-xl font-black tracking-tight sm:text-2xl">
                Custom Entrance Music, SFX &amp; Announcer Voices
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-slate-300">
                Create unlimited sound packs by pasting direct audio links (mp3 / wav / ogg / m4a) and
                picking a voice ID + speaking style. Every new sale can rotate through them in{" "}
                <strong className="text-emerald-300">Auto Mix</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl border border-white/12 bg-white/5 px-3 py-2 font-mono text-[11px] text-slate-300">
                Active:{" "}
                <strong className="text-white">
                  {activeChoice === "auto"
                    ? "Auto Mix"
                    : activeChoice.startsWith("pack:")
                      ? packs.find((p) => `pack:${p.soundId}` === activeChoice)?.name ?? activeChoice
                      : activeChoice.toUpperCase()}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => stats.setEntranceStyle("auto")}
                className={cn(
                  "rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer",
                  stats.entranceStyle === "auto"
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                    : "border-white/12 bg-white/5 text-slate-200 hover:bg-white/10"
                )}
              >
                Use Auto Mix
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* ================= PACK EDITOR ================= */}
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-white/12 bg-white/[0.035] p-5 backdrop-blur-2xl lg:col-span-7"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-300">
                {editingId ? "Edit Sound Pack" : "New Sound Pack"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Pack Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Stone Cold Entrance"
                  className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Sound ID * <span className="text-slate-500">(letters, numbers, - _)</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.soundId}
                  onChange={(e) => setForm({ ...form, soundId: e.target.value })}
                  placeholder="e.g. stone-cold"
                  className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Display style
                </label>
                <select
                  value={form.displayStyle}
                  onChange={(e) => setForm({ ...form, displayStyle: e.target.value as EntranceStyleId })}
                  className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="wave">WAVE 2.0 Anthem</option>
                  <option value="wwe">WWE Superstar</option>
                  <option value="stadium">Stadium Tunnel</option>
                  <option value="neon">Neon Arcade</option>
                  <option value="royal">Royal Gold</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-300">
                  <Link2 className="h-3 w-3 text-emerald-300" /> Entrance music link (direct audio URL)
                </label>
                <input
                  type="text"
                  value={form.musicUrl}
                  onChange={(e) => setForm({ ...form, musicUrl: e.target.value })}
                  placeholder="https://cdn.example.com/entrance-theme.mp3 (blank = built-in synth)"
                  className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-300">
                <Sparkles className="h-3 w-3 text-amber-300" /> Opening SFX link (pyro / crowd / horn)
              </label>
              <input
                type="text"
                value={form.sfxUrl}
                onChange={(e) => setForm({ ...form, sfxUrl: e.target.value })}
                placeholder="https://cdn.example.com/pyro-boom.mp3 (blank = built-in SFX)"
                className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            {/* Voice configuration */}
            <div className="rounded-xl border border-white/12 bg-slate-950/60 p-4">
              <p className="mb-3 flex items-center gap-1.5 font-mono text-[10px] font-extrabold uppercase tracking-[0.2em] text-cyan-300">
                <Mic className="h-3.5 w-3.5" />
                Announcer Voice &amp; Speaking Style
              </p>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">Voice mode</label>
                  <select
                    value={form.voiceMode}
                    onChange={(e) => setForm({ ...form, voiceMode: e.target.value as VoiceMode })}
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="browser">Browser TTS (free)</option>
                    <option value="api">AI Voice API (voice ID)</option>
                    <option value="none">No voice</option>
                  </select>
                </div>

                {form.voiceMode === "browser" && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Browser voice ({voices.length} available)
                    </label>
                    <select
                      value={form.voiceName}
                      onChange={(e) => setForm({ ...form, voiceName: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                    >
                      <option value="">Auto-pick announcer voice</option>
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.voiceMode === "api" && (
                  <>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-300">
                        TTS provider
                      </label>
                      <select
                        value={form.apiProvider}
                        onChange={(e) =>
                          setForm({ ...form, apiProvider: e.target.value as TtsProvider })
                        }
                        className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      >
                        <option value="elevenlabs">
                          ElevenLabs {providers.elevenlabs ? "✓" : "(no API key)"}
                        </option>
                        <option value="openai">OpenAI {providers.openai ? "✓" : "(no API key)"}</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-300">
                        Voice ID *
                      </label>
                      <input
                        type="text"
                        value={form.apiVoiceId}
                        onChange={(e) => setForm({ ...form, apiVoiceId: e.target.value })}
                        placeholder={
                          form.apiProvider === "elevenlabs" ? "21m00Tcm4TlvDq8ikWAM" : "onyx"
                        }
                        className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </div>

              {form.voiceMode === "api" &&
                !providers[form.apiProvider] && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Set {form.apiProvider === "elevenlabs" ? "ELEVENLABS_API_KEY" : "OPENAI_API_KEY"} in
                    the server environment to enable this voice. It falls back to browser TTS until then.
                  </p>
                )}

              {/* Speaking style sliders */}
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {[
                  { key: "rate", label: "Speed", min: 0.5, max: 2, step: 0.05 },
                  { key: "pitch", label: "Pitch", min: 0, max: 2, step: 0.05 },
                  { key: "volume", label: "Volume", min: 0, max: 1, step: 0.05 },
                ].map((s) => (
                  <div key={s.key}>
                    <label className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-300">
                      <span>{s.label}</span>
                      <span className="font-mono text-emerald-300">
                        {form[s.key as "rate" | "pitch" | "volume"].toFixed(2)}
                      </span>
                    </label>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={form[s.key as "rate" | "pitch" | "volume"]}
                      onChange={(e) =>
                        setForm({ ...form, [s.key]: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-400"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Announcement script
                </label>
                <textarea
                  rows={3}
                  value={form.script}
                  onChange={(e) => setForm({ ...form, script: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {PLACEHOLDERS.map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => setForm({ ...form, script: `${form.script} ${ph}` })}
                      className="rounded-md border border-white/12 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-cyan-200 hover:bg-white/10 cursor-pointer"
                    >
                      {ph}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    playPackLayer(formPack, "music");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <Play className="h-3 w-3 text-emerald-300" /> Music
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    playPackLayer(formPack, "sfx");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <Volume2 className="h-3 w-3 text-amber-300" /> SFX
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    speakPackScript(formPack, SAMPLE_INFO);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <Mic className="h-3 w-3 text-cyan-300" /> Speak
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    previewPackAudio(formPack, SAMPLE_INFO);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <Headphones className="h-3 w-3" /> Full Entrance
                </button>
                <button
                  type="button"
                  onClick={() => stopAllBroadcastAudio()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  <Square className="h-3 w-3" /> Stop
                </button>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-[0_0_18px_rgba(52,211,153,0.35)] hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                {editingId ? "Save Changes" : "Create Sound Pack"}
              </button>
            </div>
          </form>

          {/* ================= PACK LIBRARY ================= */}
          <div className="space-y-3 lg:col-span-5">
            <div className="rounded-2xl border border-white/12 bg-white/[0.035] p-5 backdrop-blur-2xl">
              <h2 className="font-mono text-xs font-extrabold uppercase tracking-[0.22em] text-amber-300">
                Built-in Styles (always available)
              </h2>
              <div className="mt-3 space-y-2">
                {(["wave", "wwe", "stadium", "neon", "royal"] as EntranceStyleId[]).map((id) => (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold uppercase text-white">{id}</p>
                      <p className="truncate font-mono text-[10px] text-slate-400">
                        Synthesized music + SFX + announcer script
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => stats.setEntranceStyle(id)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer",
                        stats.entranceStyle === id
                          ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                          : "border-white/12 bg-white/5 text-slate-300 hover:bg-white/10"
                      )}
                    >
                      {stats.entranceStyle === id ? "Active" : "Use"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/[0.035] p-5 backdrop-blur-2xl">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-300">
                  Custom Sound Packs ({packs.length})
                </h2>
                <button
                  type="button"
                  onClick={() => void stats.refreshSoundPacks()}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Refresh
                </button>
              </div>

              {packs.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                  No custom packs yet. Create one on the left with your own music link, SFX link and
                  voice ID.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {packs.map((p) => {
                    const ref = `pack:${p.soundId}` as EntranceStyleChoice;
                    const isActive = activeChoice === ref;
                    return (
                      <div
                        key={p.id}
                        className={cn(
                          "rounded-xl border px-3.5 py-3 transition",
                          isActive
                            ? "border-emerald-400/50 bg-emerald-500/12"
                            : "border-white/10 bg-white/[0.03]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-bold text-white">{p.name}</p>
                              {!p.isActive && (
                                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                                  OFF
                                </span>
                              )}
                            </div>
                            <p className="truncate font-mono text-[10px] text-slate-400">
                              ID {p.soundId} · {p.displayStyle} · voice {p.voiceMode}
                              {p.musicUrl ? " · music ✓" : ""}
                              {p.sfxUrl ? " · sfx ✓" : ""}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                unlockAudio();
                                previewPackAudio(p, SAMPLE_INFO);
                              }}
                              className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                              title="Preview full entrance"
                            >
                              <Play className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(p)}
                              className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                              title="Edit"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(p)}
                              className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                            <Radio className="h-3 w-3 text-emerald-400" />
                            {isActive ? "Locked for every sale" : "Included in Auto Mix when enabled"}
                          </span>
                          <button
                            type="button"
                            onClick={() => stats.setEntranceStyle(ref)}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer",
                              isActive
                                ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                                : "border-white/12 bg-white/5 text-slate-300 hover:bg-white/10"
                            )}
                          >
                            {isActive ? <Check className="h-3 w-3" /> : null}
                            {isActive ? "Active" : "Use this pack"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
