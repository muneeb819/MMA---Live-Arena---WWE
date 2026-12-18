"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Server,
  Radar,
  RefreshCw,
  Pencil,
  Trash2,
  Check,
  Loader2,
  Lock,
  ExternalLink,
  Search,
  FlaskConical,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import {
  CapabilityStatusBadge,
  ConnectionStatusBadge,
  ModeBadge,
} from "@/components/StatusBadges";
import { cn, formatRelativeTime } from "@/lib/utils";
import { CATEGORY_META } from "@/lib/vicidial/catalog";
import type { CapabilityItem } from "@/lib/vicidial/types";

export default function ConnectionsPage() {
  const {
    connections,
    activeConnection,
    loadingConnections,
    refreshConnections,
    activateConnection,
    openAttachModal,
    notify,
  } = useApp();

  const [manualSelectedId, setSelectedId] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<CapabilityItem[]>([]);
  const [loadingCaps, setLoadingCaps] = useState(false);
  const [probingId, setProbingId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [expandedFn, setExpandedFn] = useState<string | null>(null);

  const selectedId = useMemo(() => {
    if (manualSelectedId && connections.some((c) => c.id === manualSelectedId)) {
      return manualSelectedId;
    }
    return activeConnection?.id ?? connections[0]?.id ?? null;
  }, [manualSelectedId, connections, activeConnection]);

  const selectedConn = useMemo(
    () => connections.find((c) => c.id === selectedId) ?? null,
    [connections, selectedId]
  );

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoadingCaps(true);
      fetch(`/api/connections/${selectedId}/capabilities`, { cache: "no-store" })
        .then((res) => res.json())
        .then((data) => {
          if (active && data.ok) setCapabilities(data.capabilities ?? []);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingCaps(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [selectedId]);

  async function handleProbe(id: string) {
    setProbingId(id);
    try {
      const res = await fetch(`/api/connections/${id}/probe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncAfter: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify({ type: "error", title: "Discovery failed", message: data.error });
        return;
      }
      await refreshConnections();
      if (selectedId === id) setCapabilities(data.capabilities ?? []);
      const s = data.summary;
      notify({
        type: "success",
        title: "Permission discovery complete",
        message: `${s.allowed} allowed · ${s.paramRequired} lookup-ready · ${s.denied} denied.`,
      });
    } finally {
      setProbingId(null);
    }
  }

  async function handleSync(id: string) {
    setSyncingId(id);
    try {
      const res = await fetch(`/api/connections/${id}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify({ type: "error", title: "Sync failed", message: data.error });
        return;
      }
      await refreshConnections();
      notify({
        type: "success",
        title: "Synced datasets",
        message: `Fetched ${data.syncedKeys?.length ?? 0} allowed endpoints.`,
      });
    } finally {
      setSyncingId(null);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Remove "${name}" and all its cached snapshots and permission matrix?`)) {
      return;
    }
    setDeletingId(id);
    try {
      const res = await fetch(`/api/connections/${id}`, { method: "DELETE" });
      if (res.ok) {
        await refreshConnections();
        notify({ type: "info", title: `Removed ${name}` });
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAddSandbox() {
    const res = await fetch("/api/sandbox", { method: "POST" });
    const data = await res.json();
    if (res.ok && data.ok) {
      await refreshConnections();
      setSelectedId(data.connection.id);
      notify({ type: "success", title: "Sandbox instance created" });
    }
  }

  const filteredCaps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return capabilities.filter((c) => {
      if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.functionName.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }, [capabilities, categoryFilter, statusFilter, search]);

  if (loadingConnections) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#3366cc]" />
      </div>
    );
  }

  if (connections.length === 0) return <EmptyConnectionState />;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white px-6 py-6 shadow-xs">
        <Image
          src="/images/vicipulse-banner-bg.png"
          alt=""
          fill
          className="pointer-events-none object-cover opacity-80"
        />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              ViciDial Connections &amp; Permissions
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-slate-600">
              Attach one or multiple ViciDial servers using only their URL, username, and password. ViciPulse
              probes <code className="font-mono text-[11px]">non_agent_api.php</code> to discover every
              endpoint your user is permitted to execute.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!connections.some((c) => c.mode === "sandbox") && (
              <button
                type="button"
                onClick={handleAddSandbox}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5 text-indigo-600" />
                Add Sandbox
              </button>
            )}
            <button
              type="button"
              onClick={() => openAttachModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3366cc] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#274f9e] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Attach ViciDial Server
            </button>
          </div>
        </div>
      </div>

      {/* Connections Grid */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {connections.map((conn) => {
          const isSelected = conn.id === selectedId;
          const accessible = conn.capabilityCounts.allowed + conn.capabilityCounts.paramRequired;
          const total = conn.capabilityCounts.total || 24;
          const pct = Math.round((accessible / total) * 100);

          return (
            <div
              key={conn.id}
              onClick={() => setSelectedId(conn.id)}
              className={cn(
                "flex cursor-pointer flex-col justify-between rounded-xl border bg-white p-5 shadow-xs transition",
                isSelected
                  ? "border-[#3366cc] ring-2 ring-[#3366cc]/15"
                  : "border-slate-200 hover:border-slate-300"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#f6f8fb]">
                      <Server className="h-4 w-4 text-[#3366cc]" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-slate-900">{conn.name}</h2>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <ConnectionStatusBadge status={conn.status} compact />
                        <ModeBadge mode={conn.mode} />
                        {conn.isActive && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                            <Check className="h-2.5 w-2.5" /> Active
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <dl className="mt-4 space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">URL</dt>
                    <dd className="truncate font-mono text-slate-800">{conn.baseUrl}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">API User</dt>
                    <dd className="inline-flex items-center gap-1 font-mono text-slate-800">
                      {conn.username}
                      <Lock className="h-3 w-3 text-[#0d9488]" aria-label="Password encrypted" />
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Version</dt>
                    <dd className="font-mono text-slate-700">
                      {conn.viciVersion ? `${conn.viciVersion}${conn.viciBuild ? ` (${conn.viciBuild})` : ""}` : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Last Sync</dt>
                    <dd className="font-mono text-slate-700">{formatRelativeTime(conn.lastSyncedAt)}</dd>
                  </div>
                </dl>

                {conn.statusMessage && conn.status !== "connected" && (
                  <p className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
                    {conn.statusMessage}
                  </p>
                )}

                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-600">Discovered Access</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {accessible}/{total} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#0d9488] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-[10.5px] text-slate-500 font-mono">
                    <span className="text-teal-700">{conn.capabilityCounts.allowed} allowed</span>
                    <span className="text-amber-700">{conn.capabilityCounts.paramRequired} lookup</span>
                    <span className="text-rose-700">{conn.capabilityCounts.denied} denied</span>
                  </div>
                </div>
              </div>

              <div
                className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3"
                onClick={(e) => e.stopPropagation()}
              >
                {!conn.isActive && (
                  <button
                    type="button"
                    onClick={() => activateConnection(conn.id)}
                    className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Set Active
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleProbe(conn.id)}
                  disabled={probingId === conn.id}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  {probingId === conn.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Radar className="h-3 w-3 text-[#3366cc]" />
                  )}
                  Re-Probe
                </button>
                <button
                  type="button"
                  onClick={() => handleSync(conn.id)}
                  disabled={syncingId === conn.id}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={cn("h-3 w-3", syncingId === conn.id && "animate-spin")} />
                  Sync
                </button>
                <button
                  type="button"
                  onClick={() => openAttachModal(conn)}
                  className="ml-auto rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                  aria-label={`Edit ${conn.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(conn.id, conn.name)}
                  disabled={deletingId === conn.id}
                  className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                  aria-label={`Delete ${conn.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Permission Matrix for Selected Connection */}
      {selectedConn && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                API Permission Matrix — {selectedConn.name}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Endpoint: <code className="font-mono text-[11px]">{selectedConn.baseUrl}{selectedConn.apiPath}</code> ·
                Last probed {formatRelativeTime(selectedConn.lastProbedAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search function..."
                  className="rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-[#3366cc] focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#3366cc] focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="allowed">Allowed</option>
                <option value="param_required">Lookup Ready</option>
                <option value="denied">Denied</option>
                <option value="unsupported">Unsupported</option>
                <option value="error">Error</option>
              </select>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {["all", ...Object.keys(CATEGORY_META)].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11px] font-medium capitalize transition cursor-pointer",
                  categoryFilter === cat
                    ? "border-[#3366cc] bg-[#eef4ff] text-[#274f9e]"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                )}
              >
                {cat === "all" ? `All (${capabilities.length})` : CATEGORY_META[cat]?.label ?? cat}
              </button>
            ))}
          </div>

          {loadingCaps ? (
            <div className="flex h-36 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#3366cc]" />
            </div>
          ) : (
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredCaps.map((cap) => {
                const isExpanded = expandedFn === cap.functionName;
                return (
                  <div
                    key={cap.id}
                    className="rounded-xl border border-slate-200/90 bg-[#fcfdff] p-3.5 transition hover:border-slate-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">{cap.label}</p>
                        <code className="font-mono text-[10.5px] text-slate-500">{cap.functionName}</code>
                      </div>
                      <CapabilityStatusBadge status={cap.status} />
                    </div>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                      {cap.description}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[10.5px] text-slate-500">
                      <span className="font-mono">
                        {cap.category} · {cap.latencyMs ?? 0}ms
                      </span>
                      <div className="flex items-center gap-2">
                        {cap.rawResponse && (
                          <button
                            type="button"
                            onClick={() => setExpandedFn(isExpanded ? null : cap.functionName)}
                            className="font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            {isExpanded ? "Hide raw" : "Raw output"}
                          </button>
                        )}
                        {(cap.status === "allowed" || cap.status === "param_required") && (
                          <Link
                            href={`/explorer?fn=${cap.functionName}`}
                            className="inline-flex items-center gap-0.5 font-medium text-[#3366cc] hover:underline"
                          >
                            Explore <ExternalLink className="h-2.5 w-2.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                    {isExpanded && cap.rawResponse && (
                      <pre className="mt-2 max-h-28 overflow-auto rounded-lg bg-slate-900 p-2 font-mono text-[10px] text-slate-200 whitespace-pre-wrap break-all">
                        {cap.rawResponse}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
