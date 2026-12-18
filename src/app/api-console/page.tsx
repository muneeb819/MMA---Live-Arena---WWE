"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  Terminal,
  KeyRound,
  ScrollText,
  Play,
  Copy,
  Check,
  Plus,
  Trash2,
  Loader2,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import { OutcomeIcon } from "@/components/StatusBadges";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { cn, formatRelativeTime, getTodayIso } from "@/lib/utils";
import { buildCatalog } from "@/lib/vicidial/catalog";

type GatewayTab = "docs" | "playground" | "logs";
type SnippetLang = "curl" | "javascript" | "python";

interface GatewayKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  connectionId: string | null;
  connectionName: string | null;
  lastUsedAt: string | null;
  isRevoked: boolean;
  createdAt: string;
}

interface AccessLogRow {
  id: string;
  functionName: string;
  source: string;
  httpStatus: number;
  outcome: string;
  latencyMs: number;
  message: string | null;
  createdAt: string;
}

const V1_ENDPOINTS = [
  { method: "GET", path: "/api/v1/connections", desc: "List attached ViciDial servers accessible to this API key (no passwords)." },
  { method: "GET", path: "/api/v1/overview?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD", desc: "Unified executive KPIs, 24h call volume, dispositions, and campaign performance." },
  { method: "GET", path: "/api/v1/capabilities", desc: "Full auto-discovered permission matrix (allowed, lookup-ready, denied)." },
  { method: "GET", path: "/api/v1/agents/live?refresh=1", desc: "Real-time logged-in agent statuses, pause codes, and active lead IDs." },
  { method: "GET", path: "/api/v1/agents/stats?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD", desc: "Per-agent performance export (calls, talk/pause/wait/dispo, sales, AHT)." },
  { method: "GET", path: "/api/v1/campaigns?startDate=YYYY-MM-DD", desc: "Campaign config joined with call status stats, live agent counts & hopper size." },
  { method: "GET", path: "/api/v1/ingroups?refresh=1", desc: "Live inbound group waiting calls, drops, answer %, and average hold time." },
  { method: "GET", path: "/api/v1/reports?type=dispositions|agent_stats|call_status|did_log", desc: "Structured JSON report datasets matching the Reports export tabs." },
  { method: "GET", path: "/api/v1/proxy?function=campaigns_list&stage=pipe", desc: "Invoke any safe read-only ViciDial non_agent_api.php function and get JSON + raw pipe output." },
  { method: "GET", path: "/api/vicidial/live-wallboard", desc: "Real-time wallboard telemetry JSON (vicidial_live_agents & vicidial_campaign_stats) polled every 3s by the dashboard HUD." },
];

export default function ApiConsolePage() {
  const { activeConnection, connections, loadingConnections, notify } = useApp();
  const catalog = useMemo(() => buildCatalog(getTodayIso()), []);

  const [tab, setTab] = useState<GatewayTab>("docs");
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "https://your-vicipulse-host"
  );

  // API Keys state
  const [keys, setKeys] = useState<GatewayKeyRow[]>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyConnId, setNewKeyConnId] = useState<string>("");
  const [creatingKey, setCreatingKey] = useState(false);
  const [justCreatedKey, setJustCreatedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Code snippet state
  const [snippetLang, setSnippetLang] = useState<SnippetLang>("curl");
  const [snippetPath, setSnippetPath] = useState("/api/v1/overview");
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // Playground state
  const [fnName, setFnName] = useState("version");
  const [extraParams, setExtraParams] = useState<Array<{ k: string; v: string }>>([
    { k: "stage", v: "pipe" },
    { k: "header", v: "YES" },
  ]);
  const [running, setRunning] = useState(false);
  const [playResult, setPlayResult] = useState<Record<string, unknown> | null>(null);

  // Audit logs state
  const [logs, setLogs] = useState<AccessLogRow[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadKeys = useCallback(async () => {
    const res = await fetch("/api/keys", { cache: "no-store" });
    const data = await res.json();
    if (data.ok) setKeys(data.keys ?? []);
  }, []);

  const loadLogs = useCallback(async () => {
    if (!activeConnection) return;
    setLoadingLogs(true);
    try {
      const res = await fetch(`/api/connections/${activeConnection.id}/logs?limit=60`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.ok) setLogs(data.logs ?? []);
    } finally {
      setLoadingLogs(false);
    }
  }, [activeConnection]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadKeys();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadKeys]);

  useEffect(() => {
    if (tab !== "logs") return;
    const timer = setTimeout(() => {
      void loadLogs();
    }, 0);
    return () => clearTimeout(timer);
  }, [tab, loadLogs]);

  async function handleCreateKey(e: FormEvent) {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setCreatingKey(true);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newKeyName.trim(),
          connectionId: newKeyConnId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify({ type: "error", title: "Key creation failed", message: data.error });
        return;
      }
      setJustCreatedKey(data.apiKey);
      setNewKeyName("");
      await loadKeys();
      notify({ type: "success", title: "API key generated", message: "Copy your token now—it will not be shown again." });
    } finally {
      setCreatingKey(false);
    }
  }

  async function handleRevokeKey(id: string) {
    const res = await fetch(`/api/keys/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadKeys();
      notify({ type: "info", title: "API key revoked" });
    }
  }

  async function handleRunPlayground() {
    if (!activeConnection) return;
    setRunning(true);
    setPlayResult(null);
    const paramsObj: Record<string, string> = {};
    for (const pair of extraParams) {
      if (pair.k.trim()) paramsObj[pair.k.trim()] = pair.v.trim();
    }
    try {
      const res = await fetch(`/api/connections/${activeConnection.id}/proxy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ functionName: fnName, params: paramsObj }),
      });
      const data = await res.json();
      setPlayResult(data);
    } finally {
      setRunning(false);
    }
  }

  const displayToken = justCreatedKey || "vp_live_YOUR_API_KEY";
  const fullUrl = `${origin}${snippetPath}${
    activeConnection && !snippetPath.includes("connections")
      ? `${snippetPath.includes("?") ? "&" : "?"}connectionId=${activeConnection.id}`
      : ""
  }`;

  const codeSnippet = useMemo(() => {
    if (snippetLang === "curl") {
      return `curl -sS \\\n  -H "Authorization: Bearer ${displayToken}" \\\n  "${fullUrl}" | jq .`;
    }
    if (snippetLang === "javascript") {
      return `const res = await fetch("${fullUrl}", {\n  headers: {\n    Authorization: "Bearer ${displayToken}",\n  },\n});\nconst data = await res.json();\nconsole.log(data);`;
    }
    return `import requests\n\nres = requests.get(\n    "${fullUrl}",\n    headers={"Authorization": "Bearer ${displayToken}"},\n    timeout=15,\n)\nres.raise_for_status()\nprint(res.json())`;
  }, [snippetLang, fullUrl, displayToken]);

  if (loadingConnections) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#3366cc]" />
      </div>
    );
  }

  if (!activeConnection) return <EmptyConnectionState />;

  const logColumns: ColumnDef<AccessLogRow & Record<string, unknown>>[] = [
    {
      key: "outcome",
      label: "Status",
      align: "center",
      render: (r) => <OutcomeIcon outcome={r.outcome} />,
    },
    {
      key: "createdAt",
      label: "Time",
      sortable: true,
      mono: true,
      render: (r) => <span title={r.createdAt}>{formatRelativeTime(r.createdAt)}</span>,
    },
    { key: "functionName", label: "Function", sortable: true, mono: true },
    {
      key: "source",
      label: "Source",
      sortable: true,
      render: (r) => (
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10.5px] text-slate-700">
          {r.source}
        </span>
      ),
    },
    { key: "httpStatus", label: "HTTP", align: "right", sortable: true, mono: true },
    {
      key: "latencyMs",
      label: "Latency",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => `${r.latencyMs}ms`,
    },
    {
      key: "message",
      label: "Diagnostic Message",
      className: "max-w-md",
      render: (r) => (
        <span className="block max-w-md truncate text-slate-600" title={r.message ?? ""}>
          {r.message || "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white px-6 py-6 shadow-xs">
        <Image
          src="/images/vicipulse-banner-bg.png"
          alt=""
          fill
          className="pointer-events-none object-cover opacity-80"
        />
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#3366cc]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Unified JSON REST Gateway
            </span>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              API Gateway &amp; Proxy Console
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-slate-600">
              Query any attached ViciDial server as clean structured JSON without ever sharing raw ViciDial
              passwords. Issue scoped Bearer tokens for BI dashboards, CRMs, or custom apps.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-px">
        {[
          { id: "docs", label: "REST API Docs & Keys", icon: KeyRound },
          { id: "playground", label: "Proxy Playground", icon: Terminal },
          { id: "logs", label: "Audit Log", icon: ScrollText },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as GatewayTab)}
              className={cn(
                "inline-flex items-center gap-2 rounded-t-lg border border-b-0 px-4 py-2 text-xs font-medium cursor-pointer",
                active
                  ? "border-slate-200 bg-white text-[#274f9e] -mb-px"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", active ? "text-[#3366cc]" : "text-slate-400")} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "docs" && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: API Keys + Reference */}
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-900">Gateway API Keys</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Authenticate external calls using <code className="font-mono text-[11px]">Authorization: Bearer vp_live_...</code> or{" "}
                <code className="font-mono text-[11px]">x-api-key</code>. Keys are stored as SHA-256 hashes.
              </p>

              <form onSubmit={handleCreateKey} className="mt-4 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="Key label (e.g. Looker Studio BI)"
                  required
                  className="min-w-[180px] flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
                />
                <select
                  value={newKeyConnId}
                  onChange={(e) => setNewKeyConnId(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#3366cc] focus:outline-none"
                >
                  <option value="">All Connections (default active)</option>
                  {connections.map((c) => (
                    <option key={c.id} value={c.id}>
                      Scope: {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={creatingKey}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3366cc] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#274f9e] disabled:opacity-60 cursor-pointer"
                >
                  {creatingKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Generate Key
                </button>
              </form>

              {justCreatedKey && (
                <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50 p-3">
                  <p className="text-[11px] font-semibold text-teal-900">
                    Copy your new API key now — for security, it will only be displayed once:
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <code className="flex-1 overflow-x-auto rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900">
                      {justCreatedKey}
                    </code>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(justCreatedKey);
                        setCopiedKey(true);
                        setTimeout(() => setCopiedKey(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0d9488] px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 cursor-pointer"
                    >
                      {copiedKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedKey ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {keys.length === 0 ? (
                  <p className="px-4 py-5 text-center text-xs text-slate-500">
                    No external API keys issued yet.
                  </p>
                ) : (
                  keys.map((k) => (
                    <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{k.name}</p>
                        <p className="font-mono text-[10.5px] text-slate-500">
                          {k.keyPrefix}•••••••• · {k.connectionName ? `Scoped to ${k.connectionName}` : "All servers"} · Last used{" "}
                          {formatRelativeTime(k.lastUsedAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevokeKey(k.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        Revoke
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">REST Endpoints Reference</h2>
              <div className="divide-y divide-slate-100">
                {V1_ENDPOINTS.map((ep) => {
                  const cleanPath = ep.path.split("?")[0];
                  return (
                    <button
                      key={ep.path}
                      type="button"
                      onClick={() => setSnippetPath(cleanPath === "/api/v1/proxy" ? "/api/v1/proxy?function=campaigns_list" : cleanPath)}
                      className="flex w-full items-start gap-3 py-2.5 text-left transition hover:bg-slate-50 rounded-lg px-2 cursor-pointer"
                    >
                      <span className="mt-0.5 rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-800 border border-teal-200/80">
                        {ep.method}
                      </span>
                      <div className="min-w-0">
                        <p className="break-all font-mono text-xs font-medium text-slate-900">{ep.path}</p>
                        <p className="mt-0.5 text-[11.5px] text-slate-500">{ep.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Live Code Examples */}
          <div className="lg:col-span-5">
            <div className="sticky top-22 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Quickstart Snippet</h2>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                  {(["curl", "javascript", "python"] as SnippetLang[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setSnippetLang(lang)}
                      className={cn(
                        "rounded-md px-2.5 py-1 font-medium capitalize cursor-pointer",
                        snippetLang === lang ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                      )}
                    >
                      {lang === "curl" ? "cURL" : lang}
                    </button>
                  ))}
                </div>
              </div>

              <p className="mt-2 text-[11px] text-slate-500">
                Click any endpoint on the left to update the snippet for{" "}
                <strong className="text-slate-700">{activeConnection.name}</strong>.
              </p>

              <div className="relative mt-3">
                <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11.5px] leading-relaxed text-slate-100">
                  {codeSnippet}
                </pre>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(codeSnippet);
                    setCopiedSnippet(true);
                    setTimeout(() => setCopiedSnippet(false), 1800);
                  }}
                  className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  {copiedSnippet ? <Check className="h-3 w-3 text-teal-400" /> : <Copy className="h-3 w-3" />}
                  {copiedSnippet ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "playground" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
            <h2 className="text-sm font-semibold text-slate-900">Execute ViciDial Function</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Routed securely through the server-side proxy for <strong>{activeConnection.name}</strong>. Only
              read-only analytics, status, and lookup functions are permitted.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Function</label>
                <select
                  value={fnName}
                  onChange={(e) => {
                    const next = e.target.value;
                    setFnName(next);
                    const spec = catalog.find((c) => c.functionName === next);
                    if (spec) {
                      const list = spec.params
                        .filter((p) => p.defaultValue || p.required)
                        .map((p) => ({ k: p.name, v: p.defaultValue ?? "" }));
                      setExtraParams(list.length > 0 ? list : [{ k: "", v: "" }]);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#3366cc] focus:outline-none"
                >
                  {catalog.map((c) => (
                    <option key={c.functionName} value={c.functionName}>
                      {c.functionName} — {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">Parameters</label>
                  <button
                    type="button"
                    onClick={() => setExtraParams((p) => [...p, { k: "", v: "" }])}
                    className="text-[11px] font-medium text-[#3366cc] hover:underline cursor-pointer"
                  >
                    + Add param
                  </button>
                </div>
                <div className="space-y-2">
                  {extraParams.map((pair, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={pair.k}
                        onChange={(e) =>
                          setExtraParams((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, k: e.target.value } : item))
                          )
                        }
                        placeholder="key"
                        className="w-1/2 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs focus:border-[#3366cc] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={pair.v}
                        onChange={(e) =>
                          setExtraParams((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, v: e.target.value } : item))
                          )
                        }
                        placeholder="value"
                        className="w-1/2 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs focus:border-[#3366cc] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setExtraParams((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Remove param"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleRunPlayground}
                disabled={running}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#3366cc] px-4 py-2 text-xs font-medium text-white hover:bg-[#274f9e] disabled:opacity-60 cursor-pointer"
              >
                {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                Send Request
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">JSON Proxy Response</h2>
            {playResult ? (
              <pre className="max-h-[520px] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-[11.5px] leading-relaxed text-slate-100">
                {JSON.stringify(playResult, null, 2)}
              </pre>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-400">
                Choose a function and click Send Request to inspect the parsed JSON &amp; raw output.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "logs" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">API Request &amp; Sync Audit Log</h2>
              <p className="text-xs text-slate-500">
                Sanitized request history for <strong>{activeConnection.name}</strong> (credentials are always redacted).
              </p>
            </div>
            <button
              type="button"
              onClick={loadLogs}
              disabled={loadingLogs}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loadingLogs && "animate-spin")} />
              Refresh
            </button>
          </div>
          <DataTable
            columns={logColumns}
            rows={logs as Array<AccessLogRow & Record<string, unknown>>}
            rowKey={(r) => r.id}
            searchable
            searchPlaceholder="Filter function, source, message..."
            compact
            emptyMessage="No API calls recorded yet."
          />
        </div>
      )}
    </div>
  );
}
