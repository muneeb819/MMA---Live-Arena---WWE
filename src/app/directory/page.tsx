"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Users,
  UserCheck,
  Plus,
  Trash2,
  Pencil,
  Loader2,
  Check,
  Sparkles,
  Palette,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import { useWallboard } from "@/components/wallboard";
import { cn } from "@/lib/utils";
import type { AgentOverride, TeamOverride } from "@/components/wallboard/types";

const STYLE_OPTIONS = [
  { value: "", label: "Inherit global setting" },
  { value: "auto", label: "Auto Mix (rotate)" },
  { value: "wave", label: "WAVE 2.0 Anthem" },
  { value: "wwe", label: "WWE Superstar" },
  { value: "stadium", label: "Stadium Tunnel" },
  { value: "neon", label: "Neon Arcade" },
  { value: "royal", label: "Royal Gold" },
];

const EMPTY_TEAM = {
  teamKey: "",
  displayName: "",
  color: "#2AA9FF",
  entranceStyle: "",
  script: "",
  isActive: true,
};

const EMPTY_AGENT = {
  agentId: "",
  displayName: "",
  title: "",
  teamKey: "",
  entranceStyle: "",
  script: "",
  isActive: true,
};

export default function DirectoryPage() {
  const { activeConnection, loadingConnections, notify } = useApp();
  const { stats } = useWallboard();

  const [teamForm, setTeamForm] = useState(EMPTY_TEAM);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [agentForm, setAgentForm] = useState(EMPTY_AGENT);
  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const teams = stats.teams;
  const agents = stats.agentOverrides;

  // Suggest live team keys / agents from the current floor for quick picking
  const liveTeams = useMemo(() => {
    const set = new Set<string>();
    stats.agents.forEach((a) => {
      if (a.team_key) set.add(a.team_key);
      else if (a.user_group) set.add(a.user_group);
    });
    return Array.from(set).sort();
  }, [stats.agents]);

  const styleOptionsWithPacks = useMemo(
    () => [
      ...STYLE_OPTIONS,
      ...stats.soundPacks.map((p) => ({ value: `pack:${p.soundId}`, label: `Pack · ${p.name}` })),
    ],
    [stats.soundPacks]
  );

  const refresh = useCallback(async () => {
    await stats.refreshDirectory();
  }, [stats]);

  useEffect(() => {
    const t = setTimeout(() => {
      void refresh();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveTeam(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { kind: "team", connectionId: activeConnection?.id ?? null, ...teamForm };
      const res = await fetch(
        editingTeamId ? `/api/wallboard/directory/${editingTeamId}` : "/api/wallboard/directory",
        {
          method: editingTeamId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify({ type: "error", title: "Could not save team", message: data.error });
        return;
      }
      await stats.refreshDirectory();
      notify({ type: "success", title: editingTeamId ? "Team updated" : "Team added" });
      setEditingTeamId(null);
      setTeamForm(EMPTY_TEAM);
    } finally {
      setSaving(false);
    }
  }

  async function saveAgent(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { kind: "agent", connectionId: activeConnection?.id ?? null, ...agentForm };
      const res = await fetch(
        editingAgentId ? `/api/wallboard/directory/${editingAgentId}` : "/api/wallboard/directory",
        {
          method: editingAgentId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify({ type: "error", title: "Could not save agent", message: data.error });
        return;
      }
      await stats.refreshDirectory();
      notify({ type: "success", title: editingAgentId ? "Agent updated" : "Agent added" });
      setEditingAgentId(null);
      setAgentForm(EMPTY_AGENT);
    } finally {
      setSaving(false);
    }
  }

  async function remove(kind: "team" | "agent", id: string) {
    const res = await fetch(`/api/wallboard/directory/${id}?kind=${kind}`, { method: "DELETE" });
    if (res.ok) {
      await stats.refreshDirectory();
      notify({ type: "info", title: `${kind === "team" ? "Team" : "Agent"} removed` });
    }
  }

  if (loadingConnections) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#050811]">
        <Loader2 className="h-6 w-6 animate-spin text-[#2AA9FF]" />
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
        <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/[0.04] p-6 backdrop-blur-2xl">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(42,169,255,0.22),transparent_55%),radial-gradient(ellipse_at_right,rgba(30,136,229,0.2),transparent_55%)]" />
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2AA9FF]/40 bg-[#2AA9FF]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#7FD6FF]">
              <Users className="h-3 w-3" />
              Teams &amp; Agents Directory
            </span>
            <h1 className="mt-2 text-xl font-black tracking-tight sm:text-2xl">
              Custom Team Names, Agent Names &amp; Announcement Styles
            </h1>
            <p className="mt-1 max-w-3xl text-xs text-slate-300">
              Override how ViciDial teams and agents appear on the wallboard and in announcements, and
              give each one its own entrance style, sound pack and script. Precedence:{" "}
              <strong className="text-[#7FD6FF]">agent → team → global</strong>.
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* ================= TEAMS ================= */}
          <section className="space-y-4 rounded-2xl border border-white/12 bg-white/[0.035] p-5 backdrop-blur-2xl">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-[0.22em] text-[#7FD6FF]">
                <Users className="h-3.5 w-3.5" /> Teams ({teams.length})
              </h2>
              {editingTeamId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeamId(null);
                    setTeamForm(EMPTY_TEAM);
                  }}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form onSubmit={saveTeam} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    ViciDial team key * <span className="text-slate-500">(user group / campaign)</span>
                  </label>
                  <input
                    list="wave-team-keys"
                    required
                    value={teamForm.teamKey}
                    onChange={(e) => setTeamForm({ ...teamForm, teamKey: e.target.value })}
                    placeholder="e.g. SALES_TEAM"
                    className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#2AA9FF] focus:outline-none"
                  />
                  <datalist id="wave-team-keys">
                    {liveTeams.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Display name *
                  </label>
                  <input
                    required
                    value={teamForm.displayName}
                    onChange={(e) => setTeamForm({ ...teamForm, displayName: e.target.value })}
                    placeholder="e.g. The Sharks"
                    className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#2AA9FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-300">
                    <Palette className="h-3 w-3 text-[#7FD6FF]" /> Team colour
                  </label>
                  <input
                    type="color"
                    value={teamForm.color}
                    onChange={(e) => setTeamForm({ ...teamForm, color: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded-lg border border-white/15 bg-slate-950/70"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Announcement style &amp; music
                  </label>
                  <select
                    value={teamForm.entranceStyle}
                    onChange={(e) => setTeamForm({ ...teamForm, entranceStyle: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-[#2AA9FF] focus:outline-none"
                  >
                    {styleOptionsWithPacks.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Announcement script override{" "}
                  <span className="text-slate-500">
                    (placeholders: {"{name} {team} {campaign} {sales} {rank} {ext}"})
                  </span>
                </label>
                <textarea
                  rows={2}
                  value={teamForm.script}
                  onChange={(e) => setTeamForm({ ...teamForm, script: e.target.value })}
                  placeholder="Leave blank to use the style/pack script"
                  className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#2AA9FF] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={teamForm.isActive}
                    onChange={(e) => setTeamForm({ ...teamForm, isActive: e.target.checked })}
                    className="accent-[#2AA9FF]"
                  />
                  Active
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#2AA9FF] to-[#1E88E5] px-4 py-2 text-xs font-bold text-white shadow-[0_0_18px_rgba(42,169,255,0.4)] hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  {editingTeamId ? "Save Team" : "Add Team"}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {teams.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">
                  No team overrides yet — ViciDial user groups are shown as-is.
                </p>
              ) : (
                teams.map((t: TeamOverride) => (
                  <div
                    key={t.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: t.color }}
                        />
                        <p className="truncate text-xs font-bold text-white">{t.displayName}</p>
                        {!t.isActive && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                            OFF
                          </span>
                        )}
                      </div>
                      <p className="truncate font-mono text-[10px] text-slate-400">
                        key {t.teamKey} · style {t.entranceStyle || "inherit"}
                        {t.script ? " · custom script" : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTeamId(t.id);
                          setTeamForm({
                            teamKey: t.teamKey,
                            displayName: t.displayName,
                            color: t.color,
                            entranceStyle: t.entranceStyle,
                            script: t.script,
                            isActive: t.isActive,
                          });
                        }}
                        className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Edit team"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove("team", t.id)}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                        title="Delete team"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* ================= AGENTS ================= */}
          <section className="space-y-4 rounded-2xl border border-white/12 bg-white/[0.035] p-5 backdrop-blur-2xl">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-[0.22em] text-amber-300">
                <UserCheck className="h-3.5 w-3.5" /> Agents ({agents.length})
              </h2>
              {editingAgentId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAgentId(null);
                    setAgentForm(EMPTY_AGENT);
                  }}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form onSubmit={saveAgent} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    ViciDial agent ID *
                  </label>
                  <input
                    list="wave-agent-ids"
                    required
                    value={agentForm.agentId}
                    onChange={(e) => setAgentForm({ ...agentForm, agentId: e.target.value })}
                    placeholder="e.g. 1003"
                    className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#2AA9FF] focus:outline-none"
                  />
                  <datalist id="wave-agent-ids">
                    {stats.agents.map((a) => (
                      <option key={a.agent_id} value={a.agent_id}>
                        {a.full_name}
                      </option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Display name
                  </label>
                  <input
                    value={agentForm.displayName}
                    onChange={(e) => setAgentForm({ ...agentForm, displayName: e.target.value })}
                    placeholder="e.g. The Closer"
                    className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#2AA9FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">Title</label>
                  <input
                    value={agentForm.title}
                    onChange={(e) => setAgentForm({ ...agentForm, title: e.target.value })}
                    placeholder="e.g. Senior Closer"
                    className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#2AA9FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Team key override <span className="text-slate-500">(optional)</span>
                  </label>
                  <input
                    list="wave-team-keys"
                    value={agentForm.teamKey}
                    onChange={(e) => setAgentForm({ ...agentForm, teamKey: e.target.value })}
                    placeholder="blank = use ViciDial user group"
                    className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#2AA9FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Announcement style &amp; music
                  </label>
                  <select
                    value={agentForm.entranceStyle}
                    onChange={(e) => setAgentForm({ ...agentForm, entranceStyle: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-[#2AA9FF] focus:outline-none"
                  >
                    {styleOptionsWithPacks.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Announcement script override
                </label>
                <textarea
                  rows={2}
                  value={agentForm.script}
                  onChange={(e) => setAgentForm({ ...agentForm, script: e.target.value })}
                  placeholder="e.g. {name} from team {team} just closed deal number {sales}!"
                  className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#2AA9FF] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={agentForm.isActive}
                    onChange={(e) => setAgentForm({ ...agentForm, isActive: e.target.checked })}
                    className="accent-[#2AA9FF]"
                  />
                  Active
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#2AA9FF] to-[#1E88E5] px-4 py-2 text-xs font-bold text-white shadow-[0_0_18px_rgba(42,169,255,0.4)] hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  {editingAgentId ? "Save Agent" : "Add Agent"}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {agents.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">
                  No agent overrides yet — ViciDial agent names are shown as-is.
                </p>
              ) : (
                agents.map((a: AgentOverride) => (
                  <div
                    key={a.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-xs font-bold text-white">
                          {a.displayName || `Agent ${a.agentId}`}
                        </p>
                        {a.title && (
                          <span className="rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-[9px] text-amber-200">
                            {a.title}
                          </span>
                        )}
                        {!a.isActive && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                            OFF
                          </span>
                        )}
                      </div>
                      <p className="truncate font-mono text-[10px] text-slate-400">
                        ID {a.agentId}
                        {a.teamKey ? ` · team ${a.teamKey}` : ""} · style{" "}
                        {a.entranceStyle || "inherit"}
                        {a.script ? " · custom script" : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAgentId(a.id);
                          setAgentForm({
                            agentId: a.agentId,
                            displayName: a.displayName,
                            title: a.title,
                            teamKey: a.teamKey,
                            entranceStyle: a.entranceStyle,
                            script: a.script,
                            isActive: a.isActive,
                          });
                        }}
                        className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Edit agent"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove("agent", a.id)}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                        title="Delete agent"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <p className="flex items-center justify-center gap-1.5 pb-4 text-center font-mono text-[10px] uppercase tracking-[0.24em] text-slate-500">
          <Sparkles className="h-3 w-3 text-[#2AA9FF]" />
          Overrides apply live to the leaderboard, ticker, scoreboard and sale announcements
          <Check className="h-3 w-3 text-emerald-400" />
        </p>
      </div>
    </div>
  );
}
