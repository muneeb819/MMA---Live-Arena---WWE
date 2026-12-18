"use client";

import Image from "next/image";
import { useState } from "react";
import { Plus, FlaskConical, ShieldCheck, Radar, Code2, Loader2 } from "lucide-react";
import { useApp } from "./AppProvider";

export function EmptyConnectionState() {
  const { openAttachModal, refreshConnections, notify } = useApp();
  const [creatingSandbox, setCreatingSandbox] = useState(false);

  async function handleLaunchSandbox() {
    setCreatingSandbox(true);
    try {
      const res = await fetch("/api/sandbox", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify({ type: "error", title: "Sandbox failed", message: data.error || "Could not create sandbox." });
        return;
      }
      await refreshConnections();
      notify({
        type: "success",
        title: "Sandbox dialer ready",
        message: "Probed 24 Non-Agent API functions and synced live telemetry snapshots.",
      });
    } catch {
      notify({ type: "error", title: "Network error", message: "Could not reach backend API." });
    } finally {
      setCreatingSandbox(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl py-8">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="grid items-center gap-8 p-8 md:grid-cols-12 md:p-10">
          <div className="md:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-[#eef4ff] px-3 py-1 text-xs font-semibold text-[#3366cc]">
              <Radar className="h-3.5 w-3.5" />
              Zero-Config ViciDial Connector
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Attach any ViciDial server in seconds
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Enter your ViciDial URL along with a username and password that has authorized API
              access. ViciPulse encrypts credentials server-side, automatically discovers every{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                non_agent_api.php
              </code>{" "}
              function your account is permitted to call, and streams analytics, live agents,
              reports, and a unified JSON API.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openAttachModal()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#3366cc] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#274f9e] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Attach ViciDial Server
              </button>
              <button
                type="button"
                onClick={handleLaunchSandbox}
                disabled={creatingSandbox}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                {creatingSandbox ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FlaskConical className="h-4 w-4 text-indigo-600" />
                )}
                Launch Sandbox Demo
              </button>
            </div>
          </div>

          <div className="flex justify-center md:col-span-5">
            <div className="relative aspect-[3/2] w-full max-w-[340px] overflow-hidden rounded-2xl border border-slate-100 bg-white">
              <Image
                src="/images/vicipulse-empty-node.png"
                alt="ViciPulse telephony bridge node"
                fill
                className="object-contain p-1"
                priority
              />
            </div>
          </div>
        </div>

        <div className="grid divide-y divide-slate-200 border-t border-slate-200 bg-slate-50/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#3366cc]" />
              1. URL + API Credentials
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Passwords are encrypted with AES-256-GCM at rest and sent over POST bodies—never
              exposed to browser state.
            </p>
          </div>
          <div className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Radar className="h-4 w-4 text-[#0d9488]" />
              2. Auto-Discover Access
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Probes 24 read-only endpoints and renders every dataset your ViciDial account can
              access while flagging restricted calls.
            </p>
          </div>
          <div className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Code2 className="h-4 w-4 text-indigo-600" />
              3. Dashboard + REST API
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Track KPIs, download CSV/JSON reports, or issue scoped API keys to pull clean JSON
              from <code className="font-mono text-[11px]">/api/v1/*</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
