"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Download,
  FileJson,
  Loader2,
  RefreshCw,
  Users,
  BarChart3,
  PieChart as PieIcon,
  PhoneIncoming,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { DispositionBadge } from "@/components/StatusBadges";
import {
  AgentLeaderboardChart,
  CampaignCallsBarChart,
  DispositionDonutChart,
} from "@/components/OverviewCharts";
import {
  cn,
  formatDuration,
  formatDurationLong,
  formatNumber,
  formatPercent,
  getOffsetDateIso,
  getTodayIso,
} from "@/lib/utils";
import type {
  AgentStatRow,
  DispositionRow,
  GenericTablePayload,
  OverviewPayload,
} from "@/lib/vicidial/types";

type ReportTab = "agents" | "campaigns" | "dispositions" | "did_logs";

const TABS: Array<{ id: ReportTab; label: string; dataset: string; icon: typeof Users }> = [
  { id: "agents", label: "Agent Performance", dataset: "agent_stats_export", icon: Users },
  { id: "campaigns", label: "Campaign & Status", dataset: "call_status_stats", icon: BarChart3 },
  { id: "dispositions", label: "Dispositions", dataset: "call_dispo_report", icon: PieIcon },
  { id: "did_logs", label: "DID Call Logs", dataset: "did_log_export", icon: PhoneIncoming },
];

export default function ReportsPage() {
  const { activeConnection, loadingConnections, syncVersion } = useApp();
  const [tab, setTab] = useState<ReportTab>("agents");
  const [startDate, setStartDate] = useState(getTodayIso());
  const [endDate, setEndDate] = useState(getTodayIso());
  const [loading, setLoading] = useState(false);

  const [agentStats, setAgentStats] = useState<AgentStatRow[]>([]);
  const [dispositions, setDispositions] = useState<DispositionRow[]>([]);
  const [didLogs, setDidLogs] = useState<GenericTablePayload>({ headers: [], rows: [] });
  const [overview, setOverview] = useState<OverviewPayload | null>(null);

  const loadReports = useCallback(
    async (refresh = false) => {
      if (!activeConnection) return;
      setLoading(true);
      try {
        const qs = new URLSearchParams({ startDate, endDate });
        if (refresh) qs.set("refresh", "1");
        const res = await fetch(
          `/api/connections/${activeConnection.id}/analytics?${qs.toString()}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (data.ok) {
          setAgentStats(data.agentStats ?? []);
          setDispositions(data.dispositions ?? []);
          setDidLogs(data.didLogs ?? { headers: [], rows: [] });
          setOverview(data.overview ?? null);
        }
      } finally {
        setLoading(false);
      }
    },
    [activeConnection, startDate, endDate]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadReports(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadReports, syncVersion]);

  if (loadingConnections) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#3366cc]" />
      </div>
    );
  }

  if (!activeConnection) return <EmptyConnectionState />;

  const currentTabSpec = TABS.find((t) => t.id === tab)!;
  const exportBase = `/api/connections/${activeConnection.id}/export?dataset=${currentTabSpec.dataset}&startDate=${startDate}&endDate=${endDate}`;

  const agentColumns: ColumnDef<AgentStatRow & Record<string, unknown>>[] = [
    {
      key: "fullName",
      label: "Agent",
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.fullName}</p>
          <p className="font-mono text-[10.5px] text-slate-500">
            {r.user} · {r.userGroup}
          </p>
        </div>
      ),
    },
    { key: "calls", label: "Calls", align: "right", sortable: true, mono: true, render: (r) => <span className="font-semibold text-slate-900">{formatNumber(r.calls)}</span> },
    {
      key: "sales",
      label: "Sales / Conv",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => <span className="font-semibold text-[#0d9488]">{formatNumber(r.sales)}</span>,
    },
    { key: "convRate", label: "Conv %", align: "right", sortable: true, mono: true, render: (r) => formatPercent(r.convRate) },
    { key: "talkSec", label: "Talk Time", align: "right", sortable: true, mono: true, render: (r) => formatDurationLong(r.talkSec) },
    { key: "avgTalkSec", label: "Avg Talk", align: "right", sortable: true, mono: true, render: (r) => formatDuration(r.avgTalkSec) },
    { key: "avgHandleSec", label: "AHT", align: "right", sortable: true, mono: true, render: (r) => formatDuration(r.avgHandleSec) },
    { key: "pauseSec", label: "Pause", align: "right", sortable: true, mono: true, render: (r) => formatDurationLong(r.pauseSec) },
    { key: "waitSec", label: "Wait", align: "right", sortable: true, mono: true, render: (r) => formatDurationLong(r.waitSec) },
    { key: "dispoSec", label: "Dispo", align: "right", sortable: true, mono: true, render: (r) => formatDurationLong(r.dispoSec) },
    { key: "deadSec", label: "Dead", align: "right", sortable: true, mono: true, render: (r) => formatDurationLong(r.deadSec) },
  ];

  type CampRow = OverviewPayload["campaignPerformance"][number] & Record<string, unknown>;
  const campColumns: ColumnDef<CampRow>[] = [
    { key: "campaignId", label: "Campaign / Entity", sortable: true, mono: true },
    { key: "campaignName", label: "Description", sortable: true },
    { key: "dialMethod", label: "Dial Method", sortable: true, mono: true },
    { key: "totalCalls", label: "Total Calls", align: "right", sortable: true, mono: true, render: (r) => formatNumber(r.totalCalls) },
    { key: "answered", label: "Answered", align: "right", sortable: true, mono: true, render: (r) => formatNumber(r.answered) },
    { key: "answerRate", label: "Answer %", align: "right", sortable: true, mono: true, render: (r) => formatPercent(r.answerRate) },
    { key: "sales", label: "Sales / Xfer", align: "right", sortable: true, mono: true, render: (r) => <span className="font-semibold text-[#0d9488]">{formatNumber(r.sales)}</span> },
    { key: "convRate", label: "Conv %", align: "right", sortable: true, mono: true, render: (r) => formatPercent(r.convRate) },
    { key: "drops", label: "Drops", align: "right", sortable: true, mono: true, render: (r) => formatNumber(r.drops) },
    { key: "dropRate", label: "Drop %", align: "right", sortable: true, mono: true, render: (r) => formatPercent(r.dropRate) },
  ];

  const dispoColumns: ColumnDef<DispositionRow & Record<string, unknown>>[] = [
    {
      key: "status",
      label: "Status Code",
      sortable: true,
      render: (r) => <DispositionBadge category={r.category} label={r.status} />,
    },
    { key: "statusName", label: "Description", sortable: true },
    {
      key: "category",
      label: "Category",
      sortable: true,
      render: (r) => <span className="capitalize text-slate-600">{r.category.replace("_", " ")}</span>,
    },
    { key: "count", label: "Count", align: "right", sortable: true, mono: true, render: (r) => <span className="font-semibold text-slate-900">{formatNumber(r.count)}</span> },
    { key: "pct", label: "Share %", align: "right", sortable: true, mono: true, render: (r) => formatPercent(r.pct) },
    { key: "talkSec", label: "Total Talk", align: "right", sortable: true, mono: true, render: (r) => formatDurationLong(r.talkSec) },
    { key: "avgSec", label: "Avg Talk", align: "right", sortable: true, mono: true, render: (r) => formatDuration(r.avgSec) },
  ];

  const didColumns: ColumnDef<Record<string, string>>[] = didLogs.headers.map((h) => ({
    key: h,
    label: h.replace(/_/g, " "),
    sortable: true,
    mono: /date|time|phone|did|caller|id|ip|ext/i.test(h),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Reports &amp; Performance Exports
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Historical reports queried directly from ViciDial and cached locally for fast CSV &amp; JSON export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {[
              { label: "Today", s: getTodayIso(), e: getTodayIso() },
              { label: "7D", s: getOffsetDateIso(-6), e: getTodayIso() },
              { label: "30D", s: getOffsetDateIso(-29), e: getTodayIso() },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setStartDate(p.s);
                  setEndDate(p.e);
                }}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium cursor-pointer",
                  startDate === p.s && endDate === p.e
                    ? "bg-[#eef4ff] text-[#274f9e]"
                    : "text-slate-600 hover:bg-slate-100"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent font-mono text-[11px] text-slate-800 focus:outline-none"
            />
            <span className="text-slate-300">→</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent font-mono text-[11px] text-slate-800 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => loadReports(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin text-[#3366cc]")} />
            Refresh
          </button>

          <a
            href={`${exportBase}&format=csv`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3366cc] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#274f9e]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <a
            href={`${exportBase}&format=json`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileJson className="h-3.5 w-3.5 text-slate-500" />
            JSON
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-px">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-t-lg border border-b-0 px-4 py-2 text-xs font-medium transition cursor-pointer whitespace-nowrap",
                active
                  ? "border-slate-200 bg-white text-[#274f9e] -mb-px"
                  : "border-transparent bg-transparent text-slate-500 hover:text-slate-900"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", active ? "text-[#3366cc]" : "text-slate-400")} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === "agents" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Conversions by Agent (<code className="font-mono text-[11px] font-normal text-slate-500">agent_stats_export</code>)
            </h2>
            <AgentLeaderboardChart data={agentStats} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <DataTable
              columns={agentColumns}
              rows={agentStats as Array<AgentStatRow & Record<string, unknown>>}
              rowKey={(r) => r.user}
              searchable
              searchPlaceholder="Search agent name, ID, or group..."
              defaultSortKey="sales"
              emptyMessage="No agent performance rows returned for this date range."
            />
          </div>
        </div>
      )}

      {tab === "campaigns" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Volume Comparison (<code className="font-mono text-[11px] font-normal text-slate-500">call_status_stats</code>)
            </h2>
            <CampaignCallsBarChart data={overview?.campaignPerformance ?? []} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <DataTable
              columns={campColumns}
              rows={(overview?.campaignPerformance ?? []) as CampRow[]}
              rowKey={(r) => r.campaignId}
              searchable
              defaultSortKey="totalCalls"
              emptyMessage="No campaign stats returned."
            />
          </div>
        </div>
      )}

      {tab === "dispositions" && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Status Distribution</h2>
            <DispositionDonutChart data={dispositions} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              All Dispositions (<code className="font-mono text-[11px] font-normal text-slate-500">call_dispo_report</code>)
            </h2>
            <DataTable
              columns={dispoColumns}
              rows={dispositions as Array<DispositionRow & Record<string, unknown>>}
              rowKey={(r) => r.status}
              searchable
              defaultSortKey="count"
              emptyMessage="No disposition records returned."
            />
          </div>
        </div>
      )}

      {tab === "did_logs" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Inbound DID Call Logs (<code className="font-mono text-[11px] font-normal text-slate-500">did_log_export</code>)
          </h2>
          <DataTable
            columns={didColumns.length > 0 ? didColumns : [{ key: "info", label: "Log" }]}
            rows={didLogs.rows}
            searchable
            searchPlaceholder="Search caller ID, DID pattern, in-group..."
            emptyMessage="No DID call logs returned for this date."
          />
        </div>
      )}
    </div>
  );
}
