"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";
import { useTheme } from "@/components/ThemeProvider";
import { formatNumber, formatPercent } from "@/lib/utils";
import type { AgentStatRow, DispositionRow, HourlyBucket } from "@/lib/vicidial/types";

interface ChartPalette {
  grid: string;
  axis: string;
  axisLine: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  label: string;
  total: string;
  answered: string;
  dropped: string;
  sales: string;
}

function useChartPalette(): ChartPalette {
  const { broadcast } = useTheme();
  if (broadcast) {
    return {
      grid: "rgba(148,163,184,0.16)",
      axis: "#94a3b8",
      axisLine: "rgba(148,163,184,0.28)",
      tooltipBg: "#0b1220",
      tooltipBorder: "rgba(148,163,184,0.32)",
      tooltipText: "#f8fafc",
      label: "#e2e8f0",
      total: "#2aa9ff",
      answered: "#22d3ee",
      dropped: "#fb7185",
      sales: "#7fd6ff",
    };
  }
  return {
    grid: "#e2e8f0",
    axis: "#64748b",
    axisLine: "#e2e8f0",
    tooltipBg: "#ffffff",
    tooltipBorder: "#e2e8f0",
    tooltipText: "#0f172a",
    label: "#334155",
    total: "#3366cc",
    answered: "#0d9488",
    dropped: "#e11d48",
    sales: "#0d9488",
  };
}

export function HourlyVolumeChart({ data }: { data: HourlyBucket[] }) {
  const p = useChartPalette();
  const hasAny = data.some((d) => d.total > 0);
  if (!hasAny) {
    return (
      <div className="flex h-[260px] items-center justify-center text-xs text-slate-400">
        No hourly call volume returned for this period.
      </div>
    );
  }

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="vpTotalGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={p.total} stopOpacity={0.32} />
              <stop offset="95%" stopColor={p.total} stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="vpAnsweredGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={p.answered} stopOpacity={0.26} />
              <stop offset="95%" stopColor={p.answered} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={p.grid} />
          <XAxis
            dataKey="hour"
            tick={{ fontSize: 10, fill: p.axis }}
            tickLine={false}
            axisLine={{ stroke: p.axisLine }}
            interval={2}
          />
          <YAxis
            tick={{ fontSize: 10, fill: p.axis }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatNumber(v)}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: p.tooltipBg,
              border: `1px solid ${p.tooltipBorder}`,
              borderRadius: "10px",
              fontSize: "12px",
              color: p.tooltipText,
              boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.35)",
            }}
            itemStyle={{ color: p.tooltipText }}
            labelStyle={{ color: p.axis }}
            formatter={(value, name) => {
              const label =
                name === "total"
                  ? "Total Dials"
                  : name === "answered"
                    ? "Answered / Contact"
                    : name === "sales"
                      ? "Sales / XFER"
                      : "Dropped";
              return [formatNumber(Number(value ?? 0)), label];
            }}
          />
          <Area
            type="monotone"
            dataKey="total"
            stroke={p.total}
            strokeWidth={2}
            fill="url(#vpTotalGrad)"
            activeDot={{ r: 4, fill: p.total }}
          />
          <Area
            type="monotone"
            dataKey="answered"
            stroke={p.answered}
            strokeWidth={2}
            fill="url(#vpAnsweredGrad)"
            activeDot={{ r: 4, fill: p.answered }}
          />
          <Area
            type="monotone"
            dataKey="dropped"
            stroke={p.dropped}
            strokeWidth={1.5}
            fill="none"
            strokeDasharray="4 3"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const CATEGORY_COLORS: Record<DispositionRow["category"], string> = {
  sale: "#10b981",
  contact: "#3b82f6",
  callback: "#6366f1",
  no_contact: "#94a3b8",
  drop: "#f43f5e",
  dnc: "#f59e0b",
  other: "#cbd5e1",
};

const SLICE_PALETTE = [
  "#3b82f6",
  "#10b981",
  "#6366f1",
  "#64748b",
  "#f59e0b",
  "#f43f5e",
  "#06b6d4",
  "#94a3b8",
];

export function DispositionDonutChart({ data }: { data: DispositionRow[] }) {
  const p = useChartPalette();
  const total = data.reduce((s, d) => s + d.count, 0);
  if (total === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center text-xs text-slate-400">
        No disposition breakdown available.
      </div>
    );
  }

  const top = data.slice(0, 6);
  const rest = data.slice(6);
  const slices =
    rest.length > 0
      ? [
          ...top,
          {
            status: "OTHER",
            statusName: `${rest.length} other statuses`,
            category: "other" as const,
            count: rest.reduce((s, d) => s + d.count, 0),
            pct: rest.reduce((s, d) => s + d.pct, 0),
            talkSec: 0,
            avgSec: 0,
          },
        ]
      : top;

  return (
    <div className="flex h-[260px] flex-col justify-between gap-2 sm:flex-row sm:items-center">
      <div className="relative h-[180px] w-full sm:h-[220px] sm:w-[190px] sm:shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="count"
              nameKey="status"
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={80}
              paddingAngle={2}
              stroke="transparent"
              strokeWidth={2}
            >
              {slices.map((entry, idx) => (
                <Cell
                  key={entry.status}
                  fill={CATEGORY_COLORS[entry.category] ?? SLICE_PALETTE[idx % SLICE_PALETTE.length]}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: p.tooltipBg,
                border: `1px solid ${p.tooltipBorder}`,
                borderRadius: "10px",
                fontSize: "12px",
                color: p.tooltipText,
              }}
              itemStyle={{ color: p.tooltipText }}
              formatter={(value, _name, item) => [
                `${formatNumber(Number(value ?? 0))} (${formatPercent((item?.payload as DispositionRow)?.pct ?? 0)})`,
                (item?.payload as DispositionRow)?.statusName ?? "",
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-lg font-semibold tabular-nums text-slate-900">
            {formatNumber(total)}
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Total
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
        {slices.map((s, idx) => (
          <div key={s.status} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-xs"
                style={{
                  backgroundColor:
                    CATEGORY_COLORS[s.category] ?? SLICE_PALETTE[idx % SLICE_PALETTE.length],
                }}
              />
              <span className="truncate font-mono text-[11px] font-semibold text-slate-800">
                {s.status}
              </span>
              <span className="hidden truncate text-[11px] text-slate-500 xl:inline">
                {s.statusName}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums">
              <span className="font-medium text-slate-800">{formatNumber(s.count)}</span>
              <span className="w-10 text-right text-slate-400">{formatPercent(s.pct, 0)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AgentLeaderboardChart({ data }: { data: AgentStatRow[] }) {
  const p = useChartPalette();
  const top = [...data].sort((a, b) => b.sales - a.sales || b.calls - a.calls).slice(0, 8);
  if (top.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-xs text-slate-400">
        No agent export stats available for this range.
      </div>
    );
  }

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={top} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={p.grid} />
          <XAxis type="number" tick={{ fontSize: 10, fill: p.axis }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="fullName"
            width={110}
            tick={{ fontSize: 11, fill: p.label }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: p.tooltipBg,
              border: `1px solid ${p.tooltipBorder}`,
              borderRadius: "10px",
              fontSize: "12px",
              color: p.tooltipText,
            }}
            itemStyle={{ color: p.tooltipText }}
            formatter={(value, name) => [
              formatNumber(Number(value ?? 0)),
              name === "sales" ? "Conversions (Sale/Appt/Xfer)" : "Total Calls",
            ]}
          />
          <Bar dataKey="sales" fill={p.sales} radius={[0, 5, 5, 0]} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CampaignCallsBarChart({
  data,
}: {
  data: Array<{ campaignId: string; totalCalls: number; answered: number; sales: number }>;
}) {
  const p = useChartPalette();
  if (data.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-xs text-slate-400">
        No campaign volume data available.
      </div>
    );
  }
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.slice(0, 8)} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={p.grid} />
          <XAxis
            dataKey="campaignId"
            tick={{ fontSize: 10, fill: p.axis }}
            axisLine={{ stroke: p.axisLine }}
            tickLine={false}
          />
          <YAxis tick={{ fontSize: 10, fill: p.axis }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: p.tooltipBg,
              border: `1px solid ${p.tooltipBorder}`,
              borderRadius: "10px",
              fontSize: "12px",
              color: p.tooltipText,
            }}
            itemStyle={{ color: p.tooltipText }}
          />
          <Bar dataKey="totalCalls" name="Total Calls" fill={p.total} radius={[5, 5, 0, 0]} barSize={22} />
          <Bar dataKey="answered" name="Answered" fill={p.answered} radius={[5, 5, 0, 0]} barSize={22} />
          <Bar dataKey="sales" name="Sales / Xfer" fill="#6366f1" radius={[5, 5, 0, 0]} barSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
