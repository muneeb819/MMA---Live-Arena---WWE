"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Headphones,
  BarChart3,
  Database,
  Terminal,
  Server,
  ChevronDown,
  RefreshCw,
  Plus,
  Check,
  Menu,
  X,
  ShieldCheck,
  Trophy,
  Music,
  Users,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Radio,
} from "lucide-react";
import { cn, extractHostname, formatRelativeTime } from "@/lib/utils";
import { useApp } from "./AppProvider";
import { useTheme } from "./ThemeProvider";
import { BrandLogo } from "./BrandLogo";
import { ModeBadge } from "./StatusBadges";
import { LiveCampaignTickerRibbon, useWallboard } from "./wallboard";
import { MagneticButton, PageTransition, ParticleField } from "./motion";
import { motion } from "framer-motion";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/wallboard", label: "Sales Wallboard", icon: Trophy },
  { href: "/sound-studio", label: "Sound Studio", icon: Music },
  { href: "/directory", label: "Teams & Agents", icon: Users },
  { href: "/agents", label: "Live Floor", icon: Headphones },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/explorer", label: "Data Explorer", icon: Database },
  { href: "/api-console", label: "API Gateway", icon: Terminal },
  { href: "/connections", label: "Connections", icon: Server },
];

function ViciPulseLogo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="WAVE 2.0 home">
      <BrandLogo size={40} />
    </Link>
  );
}

function BroadcastClock() {
  const [label, setLabel] = useState("--:--:--");
  useEffect(() => {
    const tick = () =>
      setLabel(
        new Date().toLocaleTimeString("en-US", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    const init = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, []);
  return (
    <span className="hidden font-mono text-[11px] font-bold tabular-nums text-slate-300 xl:inline">
      {label}
    </span>
  );
}

function FloorPulseEqualizer({ activity }: { activity: number }) {
  const bars = [0.5, 0.8, 1, 0.65, 0.9, 0.55, 0.75];
  return (
    <span
      className="hidden items-end gap-[2px] lg:inline-flex"
      aria-hidden="true"
      title="Live floor activity"
    >
      {bars.map((h, i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-gradient-to-t from-[#1E88E5] to-[#7FD6FF] vp-equip-bar"
          style={{
            height: `${Math.max(6, Math.round(h * 16))}px`,
            animationDelay: `${i * 0.13}s`,
            animationDuration: `${Math.max(0.6, 1.5 - activity * 0.7)}s`,
          }}
        />
      ))}
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    connections,
    activeConnection,
    syncing,
    syncActive,
    activateConnection,
    openAttachModal,
  } = useApp();

  const { broadcast, toggleTheme } = useTheme();

  const {
    stats: wallboardStats,
    tickerCollapsed,
    setTickerCollapsed,
    scoreBugVisible,
    setScoreBugVisible,
    tvMode,
    toggleTvMode,
    isWallboardPage,
  } = useWallboard();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const statusDotColor = (status?: string) => {
    if (status === "connected") return "bg-emerald-400";
    if (status === "auth_error" || status === "unreachable") return "bg-rose-400";
    return "bg-amber-400";
  };

  const floorActivity = Math.min(
    1,
    wallboardStats.campaignStats.logged_in_agents > 0
      ? wallboardStats.campaignStats.incall_count /
          wallboardStats.campaignStats.logged_in_agents
      : 0
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#070b16]/95 backdrop-blur-2xl">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <ViciPulseLogo />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors",
                active ? "text-white" : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
              )}
            >
              {active && (
                <motion.span
                  layoutId="vp-nav-active"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#2AA9FF]/22 via-[#1E88E5]/12 to-transparent shadow-[inset_0_0_0_1px_rgba(42,169,255,0.35)]"
                >
                  <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-gradient-to-b from-[#7FD6FF] to-[#1E88E5] shadow-[0_0_10px_rgba(42,169,255,0.95)]" />
                </motion.span>
              )}
              <Icon
                className={cn(
                  "relative z-10 h-4 w-4 shrink-0 transition-transform duration-300 group-hover:scale-110",
                  active ? "text-[#7FD6FF]" : "text-slate-500"
                )}
              />
              <span className="relative z-10 whitespace-nowrap">{item.label}</span>
              {item.href === "/wallboard" && (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              )}
              {item.href === "/connections" && connections.length > 0 && (
                <span
                  className={cn(
                    "ml-auto rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                    active
                      ? "bg-emerald-400/20 text-emerald-200"
                      : "bg-white/8 text-slate-400"
                  )}
                >
                  {connections.length}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Active Instance Status Card */}
      <div className="border-t border-white/10 p-3">
        {activeConnection ? (
          <Link
            href="/connections"
            className="block rounded-xl border border-white/12 bg-white/[0.04] p-3 transition hover:border-white/25 hover:bg-white/[0.07]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white truncate">
                <span className={cn("h-2 w-2 rounded-full shrink-0", statusDotColor(activeConnection.status))} />
                <span className="truncate">{activeConnection.name}</span>
              </span>
              <ModeBadge mode={activeConnection.mode} />
            </div>
            <p className="mt-1 truncate font-mono text-[10.5px] text-slate-400">
              {extractHostname(activeConnection.baseUrl)}
            </p>
            <div className="mt-2.5 flex items-center justify-between text-[10.5px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-emerald-400" />
                API Access
              </span>
              <span className="font-mono font-semibold tabular-nums text-white">
                {activeConnection.capabilityCounts.allowed +
                  activeConnection.capabilityCounts.paramRequired}
                /{activeConnection.capabilityCounts.total || 24}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7FD6FF] via-[#2AA9FF] to-[#1E88E5] transition-all"
                style={{
                  width: `${
                    activeConnection.capabilityCounts.total > 0
                      ? Math.round(
                          ((activeConnection.capabilityCounts.allowed +
                            activeConnection.capabilityCounts.paramRequired) /
                            activeConnection.capabilityCounts.total) *
                            100
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => openAttachModal()}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/20 bg-white/[0.03] px-3 py-3 text-xs font-medium text-slate-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-emerald-200 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Attach ViciDial Server
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen w-full bg-[#f6f8fb]">
      {/* Broadcast stadium ambience (visible in broadcast dark theme) */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-0 transition-opacity duration-500 [.vp-broadcast_&]:opacity-100"
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-[#050811]" />
        <div className="absolute inset-0 broadcast-grid-bg opacity-60" />
        <div className="absolute -left-32 -top-32 h-[520px] w-[520px] rounded-full bg-[#1E88E5]/16 blur-[130px] vp-float-slow" />
        <div
          className="absolute right-0 top-10 h-[460px] w-[460px] rounded-full bg-[#2AA9FF]/14 blur-[140px] vp-float-slow"
          style={{ animationDelay: "-6s" }}
        />
        <div
          className="absolute bottom-0 left-1/3 h-[420px] w-[560px] rounded-full bg-[#0B4FA8]/18 blur-[150px] vp-float-slow"
          style={{ animationDelay: "-11s" }}
        />
        <div className="absolute -inset-y-24 left-0 w-1/5 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent vp-beam" />
        <ParticleField density={42} className="pointer-events-none absolute inset-0 h-full w-full opacity-70" />
      </div>

      {/* Desktop Sidebar */}
      <aside className="relative z-20 hidden w-[248px] shrink-0 border-r border-white/10 lg:fixed lg:inset-y-0 lg:left-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-[264px] border-r border-white/10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col lg:pl-[248px]">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#070b16]/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-white/12 bg-white/5 p-2 text-slate-300 hover:bg-white/10 lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Instance Switcher Dropdown */}
            <div className="relative" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen((o) => !o)}
                className="flex items-center gap-2.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-left transition hover:border-white/25 hover:bg-white/[0.08] cursor-pointer"
              >
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    activeConnection ? statusDotColor(activeConnection.status) : "bg-slate-500"
                  )}
                />
                <div className="min-w-0 max-w-[170px] sm:max-w-[260px]">
                  <p className="truncate text-xs font-semibold text-white">
                    {activeConnection ? activeConnection.name : "No ViciDial Attached"}
                  </p>
                  <p className="hidden truncate font-mono text-[10px] text-slate-400 sm:block">
                    {activeConnection
                      ? `${activeConnection.username}@${extractHostname(activeConnection.baseUrl)}${activeConnection.viciVersion ? ` · v${activeConnection.viciVersion}` : ""}`
                      : "Click to connect a server"}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>

              {switcherOpen && (
                <div className="absolute left-0 mt-1.5 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-white/15 bg-[#0a0f1d]/95 shadow-2xl backdrop-blur-2xl">
                  <div className="border-b border-white/10 bg-white/[0.03] px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Attached ViciDial Instances
                    </p>
                  </div>
                  <div className="max-h-64 overflow-y-auto py-1">
                    {connections.length === 0 ? (
                      <p className="px-3 py-4 text-center text-xs text-slate-400">
                        No instances configured yet.
                      </p>
                    ) : (
                      connections.map((conn) => (
                        <button
                          key={conn.id}
                          type="button"
                          onClick={() => {
                            setSwitcherOpen(false);
                            if (conn.id !== activeConnection?.id) {
                              activateConnection(conn.id);
                            }
                          }}
                          className={cn(
                            "flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-white/[0.06] cursor-pointer",
                            conn.id === activeConnection?.id && "bg-emerald-500/10"
                          )}
                        >
                          <span className={cn("h-2 w-2 shrink-0 rounded-full", statusDotColor(conn.status))} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-white">
                                {conn.name}
                              </span>
                              <ModeBadge mode={conn.mode} />
                            </div>
                            <p className="truncate font-mono text-[10.5px] text-slate-400">
                              {conn.username}@{extractHostname(conn.baseUrl)}
                            </p>
                          </div>
                          {conn.id === activeConnection?.id && (
                            <Check className="h-4 w-4 shrink-0 text-[#2AA9FF]" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                  <div className="border-t border-white/10 p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        openAttachModal();
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/[0.05] px-3 py-2 text-xs font-medium text-[#7FD6FF] transition hover:bg-[#2AA9FF]/15 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Attach Another ViciDial
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Broadcast LIVE bug */}
            {activeConnection && (
              <div className="hidden items-center gap-2 md:flex">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2 py-0.5 font-mono text-[9.5px] font-black uppercase tracking-[0.2em] text-white shadow-[0_0_14px_rgba(244,63,94,0.65)]">
                  <Radio className="h-2.5 w-2.5 animate-pulse" />
                  LIVE
                </span>
                <FloorPulseEqualizer activity={floorActivity} />
                <BroadcastClock />
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeConnection && (
              <>
                <span className="hidden text-[11px] text-slate-400 2xl:inline whitespace-nowrap">
                  Synced{" "}
                  <span className="font-mono font-medium text-slate-200">
                    {formatRelativeTime(activeConnection.lastSyncedAt)}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() =>
                    wallboardStats.setSoundEnabled(!wallboardStats.soundEnabled)
                  }
                  className={cn(
                    "hidden rounded-lg border p-1.5 transition sm:inline-flex cursor-pointer",
                    wallboardStats.soundEnabled
                      ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-300"
                      : "border-white/12 bg-white/5 text-slate-400 hover:text-white"
                  )}
                  title={
                    wallboardStats.soundEnabled
                      ? "Sale celebration sound ON"
                      : "Sale celebration sound muted"
                  }
                  aria-label="Toggle sale celebration sound"
                >
                  {wallboardStats.soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => syncActive()}
                  disabled={syncing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={cn("h-3.5 w-3.5 text-slate-400", syncing && "animate-spin text-emerald-300")} />
                  <span className="hidden sm:inline">{syncing ? "Syncing..." : "Sync Now"}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 whitespace-nowrap cursor-pointer"
              title={
                broadcast
                  ? "Switch to classic light theme"
                  : "Switch to broadcast dark theme"
              }
              aria-label="Toggle theme"
            >
              {broadcast ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden lg:inline">{broadcast ? "Classic" : "Broadcast"}</span>
            </button>

            <MagneticButton>
              <button
                type="button"
                onClick={() => openAttachModal()}
                className="vp-shine inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#2AA9FF] to-[#1E88E5] px-3 py-1.5 text-xs font-bold text-white shadow-[0_0_18px_rgba(42,169,255,0.4)] transition hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Attach ViciDial</span>
              </button>
            </MagneticButton>
          </div>
        </header>

        {/* Persistent Live Campaign Ticker Ribbon (Broadcast Glassmorphism Top Bar) */}
        {activeConnection && !tvMode && (
          <div className="sticky top-16 z-[15]">
            <LiveCampaignTickerRibbon
              stats={wallboardStats.campaignStats}
              syncState={wallboardStats.syncState}
              paused={wallboardStats.paused}
              source={wallboardStats.source}
              hasSimulation={wallboardStats.hasSimulation}
              pollIntervalMs={wallboardStats.pollIntervalMs}
              isWallboardPage={isWallboardPage}
              scoreBugVisible={scoreBugVisible}
              onToggleScoreBug={() => setScoreBugVisible(!scoreBugVisible)}
              onEnterTvMode={toggleTvMode}
              collapsed={tickerCollapsed}
              onToggleCollapsed={() => setTickerCollapsed(!tickerCollapsed)}
            />
          </div>
        )}

        {/* Page Content */}
        <main
          className={cn(
            "min-w-0 flex-1",
            isWallboardPage
              ? "flex flex-col bg-[#050811] p-0"
              : cn(
                  "px-4 py-6 sm:px-6 lg:px-8",
                  activeConnection && scoreBugVisible && "pb-28"
                )
          )}
        >
          {isWallboardPage ? (
            <PageTransition className="flex min-h-full flex-1 flex-col">{children}</PageTransition>
          ) : (
            <PageTransition>
              <div className="mx-auto w-full max-w-[1440px] min-w-0">{children}</div>
            </PageTransition>
          )}
        </main>
      </div>
    </div>
  );
}
