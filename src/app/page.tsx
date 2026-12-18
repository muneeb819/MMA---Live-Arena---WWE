"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  PhoneOutgoing,
  PhoneIncoming,
  CheckCircle2,
  AlertTriangle,
  Headphones,
  Clock,
  Layers,
  ShieldCheck,
  ArrowUpRight,
  Lock,
  Loader2,
  Calendar,
  Filter,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { Reveal, TiltCard } from "@/components/motion";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import {
  AgentLeaderboardChart,
  DispositionDonutChart,
  HourlyVolumeChart,
} from "@/components/OverviewCharts";
import { ConnectionStatusBadge, ModeBadge } from "@/components/StatusBadges";
import {
  AgentOfTheMatch,
  MatchScoreboard,
  RunRateGauge,
  useWallboard,
} from "@/components/wallboard";
import {
  cn,
  formatDuration,
  formatNumber,
  formatPercent,
  getOffsetDateIso,
  getTodayIso,
} from "@/lib/utils";
import type { CapabilityItem, OverviewPayload } from "@/lib/vicidial/types";

type CampaignPerfRow = OverviewPayload["campaignPerformance"][number];

const PRESETS = [
  { id: "today", label: "Today", start: () => getTodayIso(), end: () => getTodayIso() },
  { id: "yesterday", label: "Yesterday", start: () => getOffsetDateIso(-1), end: () => getOffsetDateIso(-1) },
  { id: "7d", label: "Last 7 Days", start: () => getOffsetDateIso(-6), end: () => getTodayIso() },
  { id: "30d", label: "Last 30 Days", start: () => getOffsetDateIso(-29), end: () => getTodayIso() },
];

export default function OverviewPage() {
  const { activeConnection, loadingConnections, syncVersion } = useApp();
  const { stats: wbStats } = useWallboard();
  const [preset, setPreset] = useState("today");
  const [startDate, setStartDate] = useState(getTodayIso());
  const [endDate, setEndDate] = useState(getTodayIso());
  const [campaign, setCampaign] = useState("ALL");

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [capabilities, setCapabilities] = useState<CapabilityItem[]>([]);
  const [loading, setLoading] = useState(false);

  const connId = activeConnection?.id;
  useEffect(() => {
    if (!connId) return;
    let active = true;
    const qs = new URLSearchParams({ startDate, endDate, campaign });
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return fetch(`/api/connections/${connId}/analytics?${qs.toString()}`, { cache: "no-store" });
      })
      .then((res) => res.json())
      .then((data) => {
        if (active && data.ok) {
          setOverview(data.overview);
          setCapabilities(data.capabilities ?? []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [connId, startDate, endDate, campaign, syncVersion]);

  function applyPreset(id: string) {
    const found = PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPreset(id);
    setStartDate(found.start());
    setEndDate(found.end());
  }

  if (loadingConnections) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#3366cc]" />
      </div>
    );
  }

  if (!activeConnection) {
    return <EmptyConnectionState />;
  }

  const k = overview?.kpis;
  const deniedCaps = capabilities.filter((c) => c.status === "denied");
  const accessibleCount = capabilities.filter(
    (c) => c.status === "allowed" || c.status === "param_required"
  ).length;

  const campaignColumns: ColumnDef<CampaignPerfRow>[] = [
    {
      key: "campaignId",
      label: "Campaign",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", r.active ? "bg-[#0d9488]" : "bg-slate-300")} />
            <span className="font-mono text-xs font-semibold text-slate-900">{r.campaignId}</span>
          </div>
          <p className="truncate pl-3.5 text-[11px] text-slate-500 max-w-[200px]">{r.campaignName}</p>
        </div>
      ),
    },
    {
      key: "dialMethod",
      label: "Dial Mode",
      sortable: true,
      render: (r) => (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10.5px] text-slate-700">
          {r.dialMethod}
          {r.dialLevel !== "—" ? ` · ${r.dialLevel}` : ""}
        </span>
      ),
    },
    {
      key: "activeAgents",
      label: "Agents",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => (
        <span className="font-medium text-slate-900">{formatNumber(r.activeAgents)}</span>
      ),
    },
    {
      key: "totalCalls",
      label: "Total Calls",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => <span className="font-semibold text-slate-900">{formatNumber(r.totalCalls)}</span>,
    },
    {
      key: "answerRate",
      label: "Answer %",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => formatPercent(r.answerRate),
    },
    {
      key: "sales",
      label: "Conv / Sales",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => (
        <span className="font-semibold text-[#0d9488]">
          {formatNumber(r.sales)}{" "}
          <span className="text-[10.5px] font-normal text-slate-400">({formatPercent(r.convRate)})</span>
        </span>
      ),
    },
    {
      key: "dropRate",
      label: "Drop %",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => (
        <span className={cn("font-medium", r.dropRate >= 3 ? "text-[#e11d48]" : "text-slate-700")}>
          {formatPercent(r.dropRate)}
        </span>
      ),
    },
    {
      key: "leadsInHopper",
      label: "Hopper",
      align: "right",
      sortable: true,
      mono: true,
      render: (r) => formatNumber(r.leadsInHopper),
    },
  ];

  const kpiCards = [
    {
      label: "Total Calls",
      value: formatNumber(k?.totalCalls),
      sub: `${formatNumber(k?.answeredCalls)} answered · ${formatPercent(k?.answerRate)}`,
      icon: PhoneOutgoing,
      accent: "text-[#3366cc] bg-[#eef4ff]",
    },
    {
      label: "Conversions / Sales",
      value: formatNumber(k?.salesCount),
      sub: `${formatPercent(k?.conversionRate)} of total dials`,
      icon: CheckCircle2,
      accent: "text-[#0d9488] bg-teal-50",
    },
    {
      label: "Drop Rate",
      value: formatPercent(k?.dropRate),
      sub: `${formatNumber(k?.dropCount)} dropped calls`,
      icon: AlertTriangle,
      accent: (k?.dropRate ?? 0) >= 3 ? "text-[#e11d48] bg-rose-50" : "text-[#d97706] bg-amber-50",
    },
    {
      label: "Active Agents",
      value: formatNumber(k?.activeAgents),
      sub: `${k?.incallAgents ?? 0} in call · ${k?.readyAgents ?? 0} ready · ${k?.pausedAgents ?? 0} paused`,
      icon: Headphones,
      accent: "text-indigo-600 bg-indigo-50",
    },
    {
      label: "Avg Talk / Handle",
      value: formatDuration(k?.avgTalkSec),
      sub: `AHT ${formatDuration(k?.avgHandleSec)}`,
      icon: Clock,
      accent: "text-slate-700 bg-slate-100",
    },
    {
      label: "Queue & Hopper",
      value: formatNumber(k?.callsInQueue),
      sub: `waiting · ${formatNumber(k?.hopperTotal)} hopper leads`,
      icon: Layers,
      accent: "text-[#3366cc] bg-[#eef4ff]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header & Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Analytics Overview
            </h1>
            <ConnectionStatusBadge status={activeConnection.status} compact />
            <ModeBadge mode={activeConnection.mode} />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Real-time telemetry &amp; aggregated statistics pulled from{" "}
            <span className="font-mono text-slate-700">{activeConnection.baseUrl}</span>
            {activeConnection.viciVersion ? ` (ViciDial ${activeConnection.viciVersion})` : ""}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition cursor-pointer",
                  preset === p.id
                    ? "bg-[#3366cc] text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset("custom");
                setStartDate(e.target.value);
                if (e.target.value > endDate) setEndDate(e.target.value);
              }}
              className="bg-transparent font-mono text-[11px] text-slate-800 focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
              className="bg-transparent font-mono text-[11px] font-medium text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Campaigns</option>
              {(overview?.availableCampaigns ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Live Broadcast Match Scoreboard */}
      <MatchScoreboard
        stats={wbStats.campaignStats}
        topCloser={wbStats.topCloser}
        syncState={wbStats.syncState}
        source={wbStats.source}
        hasSimulation={wbStats.hasSimulation}
        pollIntervalMs={wbStats.pollIntervalMs}
        saleFlash={Boolean(wbStats.lastSaleAgentId)}
        connectionName={activeConnection.name}
      />

      {/* Broadcast Gadgets: Man of the Match + Run Rate Radar */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <AgentOfTheMatch agent={wbStats.topCloser} />
        </div>
        <div className="lg:col-span-4">
          <RunRateGauge stats={wbStats.campaignStats} />
        </div>
      </div>

      {/* Warning banner if connection is offline / auth error */}
      {activeConnection.status !== "connected" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#e11d48]" />
            <span>
              <strong>{activeConnection.name}</strong> is currently{" "}
              <span className="font-semibold">{activeConnection.status.replace("_", " ")}</span>.{" "}
              {activeConnection.statusMessage}
            </span>
          </div>
          <Link
            href="/connections"
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 font-medium text-rose-800 hover:bg-rose-100"
          >
            Inspect Connection
          </Link>
        </div>
      )}

      {/* KPI Bento Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <TiltCard key={card.label} intensity={9} className="rounded-xl">
              <Reveal delay={idx * 0.05} y={14}>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500">{card.label}</span>
                <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", card.accent)}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
                  <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {loading && !overview ? "—" : card.value}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-slate-500">{card.sub}</p>
                </div>
              </Reveal>
            </TiltCard>
          );
        })}
      </div>

      {/* Primary Charts Row */}
      <Reveal delay={0.08}>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Hourly Call Volume</h2>
              <p className="text-xs text-slate-500">
                Total dials, answered contacts, and dropped calls across 24 hours (
                <code className="font-mono text-[10.5px]">call_status_stats</code>)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#3366cc]" /> Total
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0d9488]" /> Answered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 bg-[#e11d48]" /> Dropped
              </span>
            </div>
          </div>
          <HourlyVolumeChart data={overview?.hourlyVolume ?? []} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Disposition Breakdown</h2>
              <p className="text-xs text-slate-500">
                Outcome share from <code className="font-mono text-[10.5px]">call_dispo_report</code>
              </p>
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[#3366cc] hover:text-[#274f9e]"
            >
              Full report <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <DispositionDonutChart data={overview?.dispositions ?? []} />
        </div>
      </div>
      </Reveal>

      {/* Campaign Performance Table */}
      <Reveal delay={0.14}>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Campaign &amp; Queue Performance</h2>
            <p className="text-xs text-slate-500">
              Unified metrics joining <code className="font-mono text-[10.5px]">campaigns_list</code>,{" "}
              <code className="font-mono text-[10.5px]">call_status_stats</code>, and{" "}
              <code className="font-mono text-[10.5px]">logged_in_agents</code> ({k?.activeCampaigns ?? 0} active)
            </p>
          </div>
          <Link
            href="/explorer?fn=campaigns_list"
            className="inline-flex items-center gap-0.5 text-xs font-medium text-[#3366cc] hover:text-[#274f9e]"
          >
            Explore raw fields <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <DataTable
          columns={campaignColumns}
          rows={overview?.campaignPerformance ?? []}
          rowKey={(r) => r.campaignId}
          searchable
          searchPlaceholder="Search campaigns..."
          defaultSortKey="totalCalls"
          emptyMessage="No campaigns accessible for this API account."
        />
      </div>
      </Reveal>

      {/* Bottom Bento: Top Agents + Inbound Queues + API Access Card */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Top Performing Agents</h2>
              <p className="text-xs text-slate-500">Sales, appointments &amp; transfers today</p>
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[#3366cc] hover:text-[#274f9e]"
            >
              All agents <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <AgentLeaderboardChart data={overview?.topAgents ?? []} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Inbound Groups</h2>
              <p className="text-xs text-slate-500">Live waiting calls &amp; service level</p>
            </div>
            <Link
              href="/agents"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[#3366cc] hover:text-[#274f9e]"
            >
              Live floor <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {(overview?.inGroups ?? []).length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No inbound groups reported.</p>
            ) : (
              (overview?.inGroups ?? []).slice(0, 5).map((g) => (
                <div
                  key={g.groupId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <PhoneIncoming className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                      <span className="truncate font-mono text-xs font-semibold text-slate-800">
                        {g.groupId}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {formatNumber(g.callsToday)} today · {formatPercent(g.answerPct)} answered ·{" "}
                      {formatDuration(g.avgHoldSec)} avg hold
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={cn(
                        "inline-block rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                        g.callsWaiting > 2
                          ? "bg-rose-100 text-rose-700"
                          : g.callsWaiting > 0
                            ? "bg-amber-100 text-amber-800"
                            : "bg-teal-100 text-teal-800"
                      )}
                    >
                      {g.callsWaiting} wait
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0d9488]" />
            <h2 className="text-sm font-semibold text-slate-900">Discovered Access</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Auto-probed permissions for <span className="font-mono text-slate-700">{activeConnection.username}</span>
          </p>

          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
              {accessibleCount}
            </span>
            <span className="text-xs text-slate-500">/ {capabilities.length || 24} endpoints callable</span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-lg border border-teal-200/70 bg-teal-50/70 px-2 py-2">
              <p className="font-mono text-sm font-semibold text-teal-800">
                {capabilities.filter((c) => c.status === "allowed").length}
              </p>
              <p className="text-[10px] font-medium text-teal-700">Auto-Sync Allowed</p>
            </div>
            <div className="rounded-lg border border-amber-200/70 bg-amber-50/70 px-2 py-2">
              <p className="font-mono text-sm font-semibold text-amber-800">
                {capabilities.filter((c) => c.status === "param_required").length}
              </p>
              <p className="text-[10px] font-medium text-amber-700">Lookup Ready</p>
            </div>
          </div>

          {deniedCaps.length > 0 && (
            <div className="mt-3 rounded-lg border border-rose-200/70 bg-rose-50/60 p-2.5">
              <p className="flex items-center gap-1 text-[10.5px] font-semibold text-rose-800">
                <Lock className="h-3 w-3" /> {deniedCaps.length} Restricted by ViciDial
              </p>
              <p className="mt-1 truncate font-mono text-[10px] text-rose-700">
                {deniedCaps.map((c) => c.functionName).join(", ")}
              </p>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-1.5">
            <Link
              href="/explorer"
              className="flex items-center justify-center rounded-lg bg-[#f6f8fb] px-3 py-2 text-xs font-medium text-[#274f9e] transition hover:bg-[#eef4ff]"
            >
              Open Data Explorer
            </Link>
            <Link
              href="/connections"
              className="flex items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
            >
              View Permission Matrix
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
