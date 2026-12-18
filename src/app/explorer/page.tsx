"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Database,
  Play,
  Loader2,
  Lock,
  CheckCircle2,
  KeyRound,
  Table2,
  Code2,
  FileText,
  Copy,
  Check,
  Search,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import { CapabilityStatusBadge } from "@/components/StatusBadges";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { cn, getTodayIso } from "@/lib/utils";
import { buildCatalog, CATEGORY_META } from "@/lib/vicidial/catalog";
import type { CapabilityItem } from "@/lib/vicidial/types";

function ExplorerInner() {
  const { activeConnection, loadingConnections, syncVersion } = useApp();
  const searchParams = useSearchParams();
  const initialFn = searchParams.get("fn") || "campaigns_list";

  const catalog = useMemo(() => buildCatalog(getTodayIso()), []);
  const [capabilities, setCapabilities] = useState<CapabilityItem[]>([]);
  const [selectedFn, setSelectedFn] = useState<string>(initialFn);
  const [sidebarQuery, setSidebarQuery] = useState("");
  const [paramsMap, setParamsMap] = useState<Record<string, string>>({});
  const [viewMode, setViewMode] = useState<"table" | "json" | "raw">("table");
  const [copied, setCopied] = useState(false);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs: number;
    httpStatus: number;
    headers: string[];
    rows: Record<string, string>[];
    structured: unknown;
    raw: string;
  } | null>(null);

  const loadCapabilities = useCallback(async () => {
    if (!activeConnection) return;
    const res = await fetch(`/api/connections/${activeConnection.id}/capabilities`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (data.ok) {
      setCapabilities(data.capabilities ?? []);
    }
  }, [activeConnection]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCapabilities();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCapabilities, syncVersion]);

  const capByFn = useMemo(
    () => new Map(capabilities.map((c) => [c.functionName, c])),
    [capabilities]
  );

  const selectedSpec = useMemo(
    () => catalog.find((c) => c.functionName === selectedFn) ?? catalog[0],
    [catalog, selectedFn]
  );
  const selectedCap = capByFn.get(selectedFn);

  function buildDefaultsFor(spec: typeof selectedSpec): Record<string, string> {
    if (!spec) return {};
    const defaults: Record<string, string> = {};
    for (const p of spec.params) {
      if (p.defaultValue !== undefined) defaults[p.name] = p.defaultValue;
    }
    if (spec.functionName === "hopper_list") {
      defaults.campaign_id = defaults.campaign_id || "SALES_US";
    }
    return defaults;
  }

  function handleSelectFunction(fn: string) {
    setSelectedFn(fn);
    const spec = catalog.find((c) => c.functionName === fn);
    setParamsMap(buildDefaultsFor(spec ?? selectedSpec));
    setResult(null);
  }

  const executeQuery = useCallback(
    async (fn: string, overrideParams?: Record<string, string>) => {
      if (!activeConnection) return;
      setRunning(true);
      try {
        const res = await fetch(`/api/connections/${activeConnection.id}/proxy`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            functionName: fn,
            params: overrideParams ?? paramsMap,
          }),
        });
        const data = await res.json();
        setResult({
          ok: Boolean(data.ok),
          message: data.message || data.error || "",
          latencyMs: data.latencyMs ?? 0,
          httpStatus: data.httpStatus ?? res.status,
          headers: data.headers ?? [],
          rows: data.rows ?? [],
          structured: data.structured ?? null,
          raw: data.raw ?? "",
        });
      } finally {
        setRunning(false);
      }
    },
    [activeConnection, paramsMap]
  );

  // Auto-fetch on select if it's an allowed zero-ID endpoint
  useEffect(() => {
    if (!activeConnection || !selectedSpec) return;
    const cap = capByFn.get(selectedSpec.functionName);
    if (!cap || cap.status !== "allowed" || selectedSpec.requiresDynamicId) return;
    const defaults: Record<string, string> = {};
    for (const p of selectedSpec.params) {
      if (p.defaultValue !== undefined) defaults[p.name] = p.defaultValue;
    }
    if (selectedSpec.functionName === "hopper_list") defaults.campaign_id = "SALES_US";
    const timer = setTimeout(() => {
      setParamsMap(defaults);
      void executeQuery(selectedSpec.functionName, defaults);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFn, activeConnection?.id, capabilities.length]);

  if (loadingConnections) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#3366cc]" />
      </div>
    );
  }

  if (!activeConnection) return <EmptyConnectionState />;

  const q = sidebarQuery.trim().toLowerCase();
  const filteredCatalog = catalog.filter(
    (s) =>
      !q ||
      s.functionName.toLowerCase().includes(q) ||
      s.label.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
  );

  const accessible = filteredCatalog.filter((s) => {
    const st = capByFn.get(s.functionName)?.status;
    return !st || st === "allowed" || st === "param_required";
  });
  const restricted = filteredCatalog.filter((s) => {
    const st = capByFn.get(s.functionName)?.status;
    return st === "denied" || st === "unsupported" || st === "error";
  });

  const columns: ColumnDef<Record<string, string>>[] = (result?.headers ?? []).map((h) => ({
    key: h,
    label: h.replace(/_/g, " "),
    sortable: true,
    mono: /id|phone|caller|date|time|sec|pct|count|ip|ext|epoch|status|level/i.test(h),
  }));

  async function handleCopy() {
    if (!result) return;
    const text =
      viewMode === "raw"
        ? result.raw
        : JSON.stringify(result.structured ?? result.rows, null, 2);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Allowed Data Explorer
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Browse every <code className="font-mono text-[10.5px]">non_agent_api.php</code> dataset your ViciDial account{" "}
          <span className="font-mono text-slate-700">{activeConnection.username}</span> is authorized to access.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Rail: Accessible vs Restricted Functions */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs lg:col-span-4 xl:col-span-3">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              placeholder="Filter datasets..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#3366cc] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
            <div>
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                Accessible ({accessible.length})
              </p>
              <div className="space-y-0.5">
                {accessible.map((spec) => {
                  const st = capByFn.get(spec.functionName)?.status;
                  const active = selectedFn === spec.functionName;
                  return (
                    <button
                      key={spec.functionName}
                      type="button"
                      onClick={() => handleSelectFunction(spec.functionName)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer",
                        active
                          ? "bg-[#eef4ff] text-[#274f9e]"
                          : "text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      {st === "param_required" ? (
                        <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#d97706]" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0d9488]" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{spec.label}</p>
                        <p className="truncate font-mono text-[10px] text-slate-400">
                          {spec.functionName}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {restricted.length > 0 && (
              <div>
                <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                  Restricted / Unavailable ({restricted.length})
                </p>
                <div className="space-y-0.5">
                  {restricted.map((spec) => {
                    const active = selectedFn === spec.functionName;
                    return (
                      <button
                        key={spec.functionName}
                        type="button"
                        onClick={() => handleSelectFunction(spec.functionName)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer",
                          active
                            ? "bg-rose-50 text-rose-900"
                            : "text-slate-500 hover:bg-slate-50"
                        )}
                      >
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#e11d48]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">{spec.label}</p>
                          <p className="truncate font-mono text-[10px] opacity-70">
                            {spec.functionName}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Main Panel: Query Controls & Results */}
        <div className="min-w-0 space-y-4 lg:col-span-8 xl:col-span-9">
          {selectedSpec && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Database className="h-4 w-4 text-[#3366cc]" />
                    <h2 className="text-base font-semibold text-slate-900">{selectedSpec.label}</h2>
                    <code className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                      function={selectedSpec.functionName}
                    </code>
                    <CapabilityStatusBadge status={selectedCap?.status ?? "missing"} />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">{selectedSpec.description}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Category: {CATEGORY_META[selectedSpec.category]?.label ?? selectedSpec.category}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => executeQuery(selectedSpec.functionName)}
                  disabled={running}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3366cc] px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-[#274f9e] disabled:opacity-60 cursor-pointer"
                >
                  {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Fetch Live Data
                </button>
              </div>

              {selectedCap?.status === "denied" && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                  <p className="font-semibold">Access Restricted by ViciDial Server</p>
                  <p className="mt-1 font-mono text-[11px] break-all opacity-90">
                    {selectedCap.rawResponse || "ERROR: auth USER DOES NOT HAVE PERMISSION TO USE THIS FUNCTION"}
                  </p>
                  <p className="mt-1.5 text-[11px] text-rose-700">
                    Enable this function in ViciDial Admin → Users → <strong>{activeConnection.username}</strong> →{" "}
                    <em>API Allowed Functions</em>, then click Re-Probe Permissions.
                  </p>
                </div>
              )}

              {selectedSpec.params.length > 0 && (
                <div className="mt-4 grid gap-3 rounded-xl border border-slate-200/80 bg-[#f6f8fb] p-3.5 sm:grid-cols-2 xl:grid-cols-3">
                  {selectedSpec.params.map((p) => (
                    <div key={p.name}>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-700">
                        <span>{p.label}</span>
                        <code className="font-mono text-[10px] text-slate-400">({p.name})</code>
                        {p.required && <span className="text-[#e11d48]">*</span>}
                      </label>
                      <input
                        type="text"
                        value={paramsMap[p.name] ?? ""}
                        onChange={(e) =>
                          setParamsMap((prev) => ({ ...prev, [p.name]: e.target.value }))
                        }
                        placeholder={p.placeholder}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Output Viewer */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-900">Response</span>
                {result && (
                  <>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold",
                        result.ok ? "bg-teal-50 text-teal-700" : "bg-rose-50 text-rose-700"
                      )}
                    >
                      HTTP {result.httpStatus} · {result.latencyMs}ms
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {result.rows.length} row{result.rows.length === 1 ? "" : "s"}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                  {[
                    { id: "table", label: "Table", icon: Table2 },
                    { id: "json", label: "JSON", icon: Code2 },
                    { id: "raw", label: "Raw Pipe", icon: FileText },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setViewMode(m.id as "table" | "json" | "raw")}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer",
                          viewMode === m.id ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                        )}
                      >
                        <Icon className="h-3 w-3" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
                {result && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    {copied ? <Check className="h-3 w-3 text-[#0d9488]" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                )}
              </div>
            </div>

            {running ? (
              <div className="flex h-44 items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#3366cc]" />
                Querying ViciDial API...
              </div>
            ) : !result ? (
              <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-center">
                <Database className="h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs font-medium text-slate-600">
                  {selectedSpec?.requiresDynamicId
                    ? "Enter a lookup parameter above (e.g. lead_id or agent_user) and click Fetch Live Data."
                    : "Click Fetch Live Data to inspect the latest response."}
                </p>
              </div>
            ) : !result.ok && viewMode === "table" ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 font-mono text-xs text-amber-900">
                {result.message || result.raw}
              </div>
            ) : viewMode === "table" ? (
              <DataTable
                columns={columns.length > 0 ? columns : [{ key: "value", label: "Output" }]}
                rows={result.rows}
                searchable
                compact
                maxHeightClass="max-h-[480px]"
                emptyMessage={result.message || "0 rows returned."}
              />
            ) : viewMode === "json" ? (
              <pre className="max-h-[480px] overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-[11.5px] leading-relaxed text-slate-100">
                {JSON.stringify(result.structured ?? result.rows, null, 2)}
              </pre>
            ) : (
              <pre className="max-h-[480px] overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-[11.5px] leading-relaxed text-teal-200 whitespace-pre">
                {result.raw || "(empty response)"}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ExplorerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#3366cc]" />
        </div>
      }
    >
      <ExplorerInner />
    </Suspense>
  );
}
