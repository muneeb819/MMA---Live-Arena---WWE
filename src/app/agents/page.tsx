"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Headphones,
  RefreshCw,
  Search,
  PhoneIncoming,
  Server,
  Clock,
  Loader2,
  Download,
  Lock,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import { AgentStatusBadge } from "@/components/StatusBadges";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { cn, formatDuration, formatNumber, formatPercent, formatRelativeTime } from "@/lib/utils";
import type { GenericTablePayload, InGroupStatus, LoggedInAgent } from "@/lib/vicidial/types";

const STATUS_FILTERS = ["ALL", "INCALL", "CLOSER", "READY", "DISPO", "PAUSED"] as const;

export default function LiveFloorPage() {
  const { activeConnection, loadingConnections, syncVersion } = useApp();
  const [agents, setAgents] = useState<LoggedInAgent[]>([]);
  const [inGroups, setInGroups] = useState<InGroupStatus[]>([]);
  const [webserver, setWebserver] = useState<GenericTablePayload>({ headers: [], rows: [] });
  const [permissions, setPermissions] = useState<Record<string, string>>({});
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [pollSec, setPollSec] = useState<number>(30);
  const [tickOffset, setTickOffset] = useState(0);

  const loadRealtime = useCallback(
    async (refresh = false) => {
      if (!activeConnection) return;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetch(
          `/api/connections/${activeConnection.id}/realtime${refresh ? "?refresh=1" : ""}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (data.ok) {
          setAgents(data.agents ?? []);
          setInGroups(data.inGroups ?? []);
          setWebserver(data.webserver ?? { headers: [], rows: [] });
          setPermissions(data.permissions ?? {});
          setFetchedAt(data.fetchedAt ?? null);
          setTickOffset(0);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeConnection]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRealtime(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadRealtime, syncVersion]);

  // Smooth live second ticker on agent durations
  useEffect(() => {
    const id = setInterval(() => setTickOffset((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Optional auto-polling
  useEffect(() => {
    if (!pollSec || !activeConnection) return;
    const id = setInterval(() => loadRealtime(true), pollSec * 1000);
    return () => clearInterval(id);
  }, [pollSec, activeConnection, loadRealtime]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: agents.length, INCALL: 0, CLOSER: 0, READY: 0, DISPO: 0, PAUSED: 0 };
    const pauses: Record<string, number> = {};
    for (const a of agents) {
      const st = a.status.toUpperCase();
      if (c[st] !== undefined) c[st]++;
      if (st === "PAUSED") {
        const code = a.subStatus || "NONE";
        pauses[code] = (pauses[code] ?? 0) + 1;
      }
    }
    return { status: c, pauses: Object.entries(pauses).sort((a, b) => b[1] - a[1]) };
  }, [agents]);

  const filteredAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return agents.filter((a) => {
      if (statusFilter !== "ALL" && a.status.toUpperCase() !== statusFilter) return false;
      if (!q) return true;
      return (
        a.user.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        a.campaignId.toLowerCase().includes(q) ||
        a.userGroup.toLowerCase().includes(q) ||
        a.subStatus.toLowerCase().includes(q)
      );
    });
  }, [agents, statusFilter, search]);

  if (loadingConnections) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#3366cc]" />
      </div>
    );
  }

  if (!activeConnection) return <EmptyConnectionState />;

  const agentColumns: ColumnDef<LoggedInAgent & Record<string, unknown>>[] = [
    {
      key: "fullName",
      label: "Agent",
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.fullName}</p>
          <p className="font-mono text-[10.5px] text-slate-500">
            ID {r.user} · {r.userGroup} {r.phoneLogin ? `· ${r.phoneLogin}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => <AgentStatusBadge status={r.status} pauseCode={r.subStatus} />,
    },
    {
      key: "statusSec",
      label: "In State",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => {
        const elapsed = r.statusSec + tickOffset;
        const warn = (r.status === "PAUSED" && elapsed > 900) || (r.status === "DISPO" && elapsed > 90);
        return (
          <span className={cn("font-medium", warn ? "text-[#d97706]" : "text-slate-800")}>
            {formatDuration(elapsed)}
          </span>
        );
      },
    },
    {
      key: "campaignId",
      label: "Campaign",
      sortable: true,
      mono: true,
    },
    {
      key: "callsToday",
      label: "Calls Today",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => <span className="font-semibold text-slate-900">{formatNumber(r.callsToday)}</span>,
    },
    {
      key: "callerId",
      label: "Active Lead / Caller",
      mono: true,
      render: (r) =>
        r.leadId || r.callerId ? (
          <span className="text-[11px] text-slate-700">
            {r.callerId || "—"} {r.leadId ? <span className="text-slate-400">#{r.leadId}</span> : ""}
          </span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      key: "sessionId",
      label: "Session",
      mono: true,
      render: (r) => <span className="text-slate-500">{r.sessionId || "—"}</span>,
    },
  ];

  const queueColumns: ColumnDef<InGroupStatus & Record<string, unknown>>[] = [
    {
      key: "groupId",
      label: "In-Group",
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.groupId}</p>
          <p className="text-[11px] text-slate-500">{r.groupName}</p>
        </div>
      ),
    },
    {
      key: "callsWaiting",
      label: "Waiting",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => (
        <span
          className={cn(
            "inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold",
            r.callsWaiting > 2
              ? "bg-rose-100 text-rose-700"
              : r.callsWaiting > 0
                ? "bg-amber-100 text-amber-800"
                : "bg-teal-50 text-teal-700"
          )}
        >
          {r.callsWaiting}
        </span>
      ),
    },
    { key: "callsToday", label: "Calls Today", align: "right", sortable: true, mono: true, render: (r) => formatNumber(r.callsToday) },
    { key: "answerPct", label: "Answer %", align: "right", sortable: true, mono: true, render: (r) => formatPercent(r.answerPct) },
    { key: "dropPct", label: "Drop %", align: "right", sortable: true, mono: true, render: (r) => formatPercent(r.dropPct) },
    { key: "avgHoldSec", label: "Avg Hold", align: "right", sortable: true, mono: true, render: (r) => formatDuration(r.avgHoldSec) },
    {
      key: "agentsLoggedIn",
      label: "Agents (Ready)",
      align: "right",
      mono: true,
      render: (r) => `${r.agentsLoggedIn} (${r.agentsWaiting})`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Live Floor Monitor
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Real-time agent wallboard from <code className="font-mono text-[10.5px]">logged_in_agents</code> &amp;{" "}
            <code className="font-mono text-[10.5px]">in_group_status</code> · Updated{" "}
            <span className="font-mono text-slate-700">{formatRelativeTime(fetchedAt)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={pollSec}
              onChange={(e) => setPollSec(Number(e.target.value))}
              className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value={10}>Poll every 10s</option>
              <option value={30}>Poll every 30s</option>
              <option value={60}>Poll every 60s</option>
              <option value={0}>Auto-poll off</option>
            </select>
          </div>
          <a
            href={`/api/connections/${activeConnection.id}/export?dataset=logged_in_agents&format=csv`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            CSV
          </a>
          <button
            type="button"
            onClick={() => loadRealtime(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3366cc] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#274f9e] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            Poll Live
          </button>
        </div>
      </div>

      {/* Status Summary Pills */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STATUS_FILTERS.map((st) => {
          const active = statusFilter === st;
          const colorMap: Record<string, string> = {
            ALL: "text-slate-900",
            INCALL: "text-[#0d9488]",
            CLOSER: "text-indigo-600",
            READY: "text-[#3366cc]",
            DISPO: "text-violet-600",
            PAUSED: "text-[#d97706]",
          };
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "rounded-xl border px-4 py-3 text-left transition cursor-pointer",
                active
                  ? "border-[#3366cc] bg-[#eef4ff]/70 ring-1 ring-[#3366cc]/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              )}
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                {st === "ALL" ? "Total Logged In" : st}
              </p>
              <p className={cn("mt-1 font-mono text-2xl font-semibold tabular-nums", colorMap[st])}>
                {loading && agents.length === 0 ? "—" : counts.status[st] ?? 0}
              </p>
            </button>
          );
        })}
      </div>

      {/* Pause Code Bar */}
      {counts.pauses.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-2.5 text-xs">
          <span className="font-semibold text-amber-900">Active Pause Codes:</span>
          {counts.pauses.map(([code, cnt]) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setStatusFilter("PAUSED");
                setSearch(code === "NONE" ? "" : code);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-900 hover:bg-amber-100/60 cursor-pointer"
            >
              {code} <span className="text-amber-600">({cnt})</span>
            </button>
          ))}
        </div>
      )}

      {/* Logged-In Agents Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Headphones className="h-4 w-4 text-[#3366cc]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Agent Roster ({filteredAgents.length})
            </h2>
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search agent, ID, campaign, pause..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
            />
          </div>
        </div>

        {permissions.logged_in_agents === "denied" ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <Lock className="h-4 w-4 shrink-0 text-[#e11d48]" />
            Your ViciDial API user does not have permission to call <code className="font-mono">logged_in_agents</code>.
          </div>
        ) : (
          <DataTable
            columns={agentColumns}
            rows={filteredAgents as Array<LoggedInAgent & Record<string, unknown>>}
            rowKey={(r) => `${r.user}-${r.sessionId}`}
            defaultSortKey="callsToday"
            emptyMessage="No logged-in agents match this filter."
          />
        )}
      </div>

      {/* Inbound Groups & Cluster Health */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-3 flex items-center gap-2">
            <PhoneIncoming className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">Inbound Queue Telemetry</h2>
          </div>
          <DataTable
            columns={queueColumns}
            rows={inGroups as Array<InGroupStatus & Record<string, unknown>>}
            rowKey={(r) => r.groupId}
            compact
            emptyMessage="No inbound group data returned."
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-3 flex items-center gap-2">
            <Server className="h-4 w-4 text-[#0d9488]" />
            <h2 className="text-sm font-semibold text-slate-900">Cluster &amp; Webserver Nodes</h2>
          </div>
          {webserver.rows.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No server cluster rows reported by <code className="font-mono">webserver</code>.
            </p>
          ) : (
            <div className="space-y-2">
              {webserver.rows.map((srv, idx) => (
                <div
                  key={srv.server_id || idx}
                  className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900">
                      <span className="h-2 w-2 rounded-full bg-[#0d9488]" />
                      {srv.server_id || srv.col_1 || `Node ${idx + 1}`}
                    </span>
                    <span className="font-mono text-[10.5px] text-slate-500">
                      {srv.server_ip || ""}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {srv.server_description || "ViciDial Cluster Server"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-3 font-mono text-[10.5px] text-slate-600">
                    {srv.sysload && <span>Load: <strong className="text-slate-900">{srv.sysload}</strong></span>}
                    {srv.active_channels && <span>Active Ch: <strong className="text-slate-900">{srv.active_channels}</strong></span>}
                    {srv.asterisk_version && <span>Asterisk: <strong className="text-slate-900">{srv.asterisk_version}</strong></span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
