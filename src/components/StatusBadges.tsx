"use client";

import {
  CheckCircle2,
  XCircle,
  KeyRound,
  AlertTriangle,
  HelpCircle,
  PhoneCall,
  PauseCircle,
  Clock,
  Headphones,
  Radio,
  WifiOff,
  Lock,
  FlaskConical,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CapabilityStatus, ConnectionMode, ConnectionStatus, DispositionRow } from "@/lib/vicidial/types";

export function ConnectionStatusBadge({
  status,
  compact = false,
}: {
  status: ConnectionStatus;
  compact?: boolean;
}) {
  const styles: Record<ConnectionStatus, { bg: string; dot: string; text: string; label: string }> = {
    connected: {
      bg: "bg-teal-50 border-teal-200/80",
      dot: "bg-[#0d9488]",
      text: "text-teal-800",
      label: "Connected",
    },
    auth_error: {
      bg: "bg-rose-50 border-rose-200/80",
      dot: "bg-[#e11d48]",
      text: "text-rose-800",
      label: "Auth Failed",
    },
    unreachable: {
      bg: "bg-rose-50 border-rose-200/80",
      dot: "bg-[#e11d48]",
      text: "text-rose-800",
      label: "Unreachable",
    },
    pending: {
      bg: "bg-amber-50 border-amber-200/80",
      dot: "bg-[#d97706]",
      text: "text-amber-800",
      label: "Pending",
    },
  };
  const s = styles[status] ?? styles.pending;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap",
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs",
        s.bg,
        s.text
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", s.dot)} />
      {s.label}
    </span>
  );
}

export function ModeBadge({ mode }: { mode: ConnectionMode }) {
  if (mode === "sandbox") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700 whitespace-nowrap">
        <FlaskConical className="h-3 w-3" />
        Sandbox
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-blue-200/80 bg-[#eef4ff] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#3366cc] whitespace-nowrap">
      <Radio className="h-3 w-3" />
      Live
    </span>
  );
}

export function CapabilityStatusBadge({ status }: { status: CapabilityStatus | "missing" }) {
  switch (status) {
    case "allowed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200/80 bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-800 whitespace-nowrap">
          <CheckCircle2 className="h-3 w-3 text-[#0d9488]" />
          Allowed
        </span>
      );
    case "param_required":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 whitespace-nowrap">
          <KeyRound className="h-3 w-3 text-[#d97706]" />
          Lookup Ready
        </span>
      );
    case "denied":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-800 whitespace-nowrap">
          <Lock className="h-3 w-3 text-[#e11d48]" />
          Denied
        </span>
      );
    case "unsupported":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 whitespace-nowrap">
          <HelpCircle className="h-3 w-3 text-slate-500" />
          Unsupported
        </span>
      );
    case "error":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 whitespace-nowrap">
          <AlertTriangle className="h-3 w-3 text-[#e11d48]" />
          Error
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-500 whitespace-nowrap">
          <WifiOff className="h-3 w-3" />
          Not Probed
        </span>
      );
  }
}

export function AgentStatusBadge({ status, pauseCode }: { status: string; pauseCode?: string }) {
  const st = status.toUpperCase();
  if (st === "INCALL") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 whitespace-nowrap">
        <PhoneCall className="h-3 w-3 text-[#0d9488]" />
        IN CALL
      </span>
    );
  }
  if (st === "CLOSER") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800 whitespace-nowrap">
        <Headphones className="h-3 w-3 text-indigo-600" />
        CLOSER
      </span>
    );
  }
  if (st === "READY") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-[#eef4ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#274f9e] whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-[#3366cc]" />
        READY
      </span>
    );
  }
  if (st === "DISPO") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-800 whitespace-nowrap">
        <Clock className="h-3 w-3 text-violet-600" />
        DISPO
      </span>
    );
  }
  if (st === "PAUSED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
        <PauseCircle className="h-3 w-3 text-[#d97706]" />
        PAUSED{pauseCode ? ` · ${pauseCode}` : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
      {st}
    </span>
  );
}

export function DispositionBadge({ category, label }: { category: DispositionRow["category"]; label: string }) {
  const map: Record<DispositionRow["category"], string> = {
    sale: "bg-teal-50 text-teal-800 border-teal-200",
    contact: "bg-[#eef4ff] text-[#274f9e] border-blue-200",
    callback: "bg-indigo-50 text-indigo-800 border-indigo-200",
    no_contact: "bg-slate-100 text-slate-700 border-slate-200",
    drop: "bg-rose-50 text-rose-800 border-rose-200",
    dnc: "bg-amber-50 text-amber-800 border-amber-200",
    other: "bg-slate-50 text-slate-600 border-slate-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap",
        map[category] ?? map.other
      )}
    >
      {label}
    </span>
  );
}

export function OutcomeIcon({ outcome }: { outcome: string }) {
  if (outcome === "ok") return <CheckCircle2 className="h-4 w-4 text-[#0d9488]" />;
  if (outcome === "denied") return <Lock className="h-4 w-4 text-[#e11d48]" />;
  return <XCircle className="h-4 w-4 text-[#e11d48]" />;
}
