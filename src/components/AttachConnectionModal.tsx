"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  X,
  Server,
  FlaskConical,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Lock,
  Sparkles,
  Wifi,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ConnectionSummary } from "@/lib/vicidial/types";
import { useApp } from "./AppProvider";

function previewNormalizedUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return "https://your-dialer.com/vicidial/non_agent_api.php";
  const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withProto);
    const p = u.pathname.replace(/\/+$/, "");
    let apiPath = "/vicidial/non_agent_api.php";
    if (p.endsWith("non_agent_api.php")) apiPath = p;
    else if (/\/vicidial\/.+\.php$/i.test(p)) apiPath = p.replace(/\/[^/]+\.php$/i, "/non_agent_api.php");
    else if (p.endsWith("/vicidial")) apiPath = `${p}/non_agent_api.php`;
    else if (p && !p.endsWith(".php")) apiPath = `${p}/vicidial/non_agent_api.php`;
    return `${u.origin}${apiPath}`;
  } catch {
    return "Enter a valid http:// or https:// ViciDial host";
  }
}

export function AttachConnectionModal({
  editing,
  onClose,
  onSaved,
}: {
  editing: ConnectionSummary | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const { notify } = useApp();
  const isEdit = Boolean(editing);

  const [mode, setMode] = useState<"live" | "sandbox">(editing?.mode ?? "live");
  const [name, setName] = useState(editing?.name ?? "");
  const [baseUrl, setBaseUrl] = useState(
    editing ? `${editing.baseUrl}${editing.apiPath === "/vicidial/non_agent_api.php" ? "" : editing.apiPath}` : ""
  );
  const [username, setUsername] = useState(editing?.username ?? "");
  const [password, setPassword] = useState("");
  const [sourceTag, setSourceTag] = useState(editing?.sourceTag ?? "ViciPulse");
  const [showPassword, setShowPassword] = useState(false);
  const [saveOnFailure, setSaveOnFailure] = useState(false);

  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs?: number;
    version?: string | null;
    build?: string | null;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const endpointPreview = useMemo(() => previewNormalizedUrl(baseUrl), [baseUrl]);

  function handleModeSwitch(next: "live" | "sandbox") {
    setMode(next);
    setTestResult(null);
    setErrorMsg(null);
    if (next === "sandbox" && !isEdit) {
      if (!name) setName("Demo ViciDial Sandbox");
      if (!baseUrl) setBaseUrl("https://sandbox-dialer.vicipulse.local");
      if (!username) setUsername("api_analyst_6666");
      if (!password) setPassword("sandbox-demo-token");
    } else if (next === "live" && !isEdit && baseUrl.includes("vicipulse.local")) {
      setName("");
      setBaseUrl("");
      setUsername("");
      setPassword("");
    }
  }

  async function handleTest() {
    setErrorMsg(null);
    setTestResult(null);
    if (!baseUrl.trim() || !username.trim() || (!password && !isEdit)) {
      setErrorMsg("Enter ViciDial URL, API username, and API password before testing.");
      return;
    }
    if (isEdit && !password) {
      setErrorMsg("Enter the API password to re-test credentials, or click Re-Probe on the Connections page.");
      return;
    }
    setTesting(true);
    try {
      const res = await fetch("/api/connections/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: baseUrl.trim(),
          username: username.trim(),
          password,
          sourceTag: sourceTag.trim() || "ViciPulse",
          mode,
        }),
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message: data.message || data.error || "Test finished.",
        latencyMs: data.latencyMs,
        version: data.version?.version,
        build: data.version?.build,
      });
    } catch {
      setTestResult({ ok: false, message: "Network error contacting ViciPulse test endpoint." });
    } finally {
      setTesting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim() || !baseUrl.trim() || !username.trim()) {
      setErrorMsg("Label, ViciDial URL, and API Username are required.");
      return;
    }
    if (!isEdit && !password) {
      setErrorMsg("API Password is required.");
      return;
    }

    setSaving(true);
    try {
      if (isEdit && editing) {
        const res = await fetch(`/api/connections/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            baseUrl: baseUrl.trim(),
            username: username.trim(),
            password: password || undefined,
            sourceTag: sourceTag.trim() || "ViciPulse",
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setErrorMsg(data.error || "Could not update connection.");
          return;
        }
        notify({
          type: "success",
          title: "Connection updated",
          message: `Saved changes for ${data.connection.name}.`,
        });
        await onSaved();
      } else {
        const res = await fetch("/api/connections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            baseUrl: baseUrl.trim(),
            username: username.trim(),
            password,
            sourceTag: sourceTag.trim() || "ViciPulse",
            mode,
            autoProbe: true,
            setActive: true,
            saveOnFailure,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setErrorMsg(data.error || "Failed to connect to ViciDial.");
          return;
        }
        const caps = data.connection.capabilityCounts;
        notify({
          type: "success",
          title: `Attached ${data.connection.name}`,
          message:
            data.connection.status === "connected"
              ? `Discovered ${caps.allowed + caps.paramRequired} accessible API functions and synced initial snapshots.`
              : `Saved with status: ${data.connection.status}.`,
        });
        await onSaved();
      }
    } catch {
      setErrorMsg("Network error while saving connection.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={saving ? undefined : onClose}
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 bg-[#f6f8fb] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isEdit ? `Edit ${editing?.name}` : "Attach ViciDial Server"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Add your ViciDial URL and API-authorized user credentials.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[82vh] overflow-y-auto px-6 py-5 space-y-4">
          {/* Mode Switcher */}
          {!isEdit && (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => handleModeSwitch("live")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition cursor-pointer",
                  mode === "live"
                    ? "bg-white text-[#274f9e] shadow-xs ring-1 ring-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Server className="h-3.5 w-3.5" />
                Live ViciDial Server
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch("sandbox")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition cursor-pointer",
                  mode === "sandbox"
                    ? "bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Built-in Sandbox
              </button>
            </div>
          )}

          {mode === "sandbox" && (
            <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-900">
              Simulates an authentic ViciDial 2.14-891a <code className="font-mono text-[11px]">non_agent_api.php</code>{" "}
              server locally with realistic partial permissions (2 restricted endpoints) so you can test the
              full discovery &amp; dashboard workflow.
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Connection Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. US-East Production Dialer"
              required
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              ViciDial Server URL
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setTestResult(null);
              }}
              placeholder="https://dialer.company.com"
              required
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
            />
            <p className="mt-1 truncate font-mono text-[10.5px] text-slate-500">
              API target: <span className="text-slate-700">{endpointPreview}</span>
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                API Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setTestResult(null);
                }}
                placeholder="e.g. 6666 or api_user"
                autoComplete="off"
                required
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                API Password {isEdit && <span className="font-normal text-slate-400">(optional)</span>}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setTestResult(null);
                  }}
                  placeholder={isEdit ? "Leave blank to keep current" : "Enter API password"}
                  autoComplete="new-password"
                  required={!isEdit}
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-9 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              API Source Tag <span className="font-normal text-slate-400">(sent as &amp;source= for ViciDial logs)</span>
            </label>
            <input
              type="text"
              value={sourceTag}
              onChange={(e) => setSourceTag(e.target.value)}
              placeholder="ViciPulse"
              maxLength={40}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
            />
          </div>

          {!isEdit && mode === "live" && (
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveOnFailure}
                onChange={(e) => setSaveOnFailure(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#3366cc] focus:ring-[#3366cc]"
              />
              Save connection even if the server is currently unreachable
            </label>
          )}

          {/* Test Result Banner */}
          {testResult && (
            <div
              className={cn(
                "flex items-start gap-2.5 rounded-xl border p-3 text-xs",
                testResult.ok
                  ? "border-teal-200 bg-teal-50 text-teal-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              )}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0d9488]" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d48]" />
              )}
              <div className="min-w-0">
                <p className="font-semibold">
                  {testResult.ok ? "Connection verified" : "Connection test failed"}
                  {typeof testResult.latencyMs === "number" && (
                    <span className="ml-2 font-mono text-[11px] font-normal opacity-80">
                      {testResult.latencyMs}ms
                    </span>
                  )}
                </p>
                <p className="mt-0.5 leading-relaxed opacity-90">{testResult.message}</p>
                {testResult.version && (
                  <p className="mt-1 font-mono text-[11px]">
                    ViciDial {testResult.version} {testResult.build ? `· Build ${testResult.build}` : ""}
                  </p>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d48]" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              Encrypted server-side with AES-256-GCM. Passwords are transmitted via POST body and never returned to the browser.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
              Test Connection
            </button>
            <button
              type="submit"
              disabled={saving || testing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3366cc] px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-[#274f9e] disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {saving
                ? isEdit
                  ? "Saving..."
                  : "Connecting & Probing..."
                : isEdit
                  ? "Save Changes"
                  : "Connect & Discover APIs"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
