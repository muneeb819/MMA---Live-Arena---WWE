"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { useVicidialStats, type VicidialStatsState } from "@/hooks/useVicidialStats";
import { CompactSalesScoreBug } from "./CompactSalesScoreBug";
import { DealClosedBanner } from "./DealClosedBanner";
import { LiveEventTicker } from "./LiveEventTicker";
import { MilestoneOverlay } from "./MilestoneOverlay";
import { SaleSpotlightTakeover } from "./SaleSpotlightTakeover";
import { SaleTakeover } from "./SaleTakeover";
import { unlockAudio } from "./sound";

interface WallboardContextValue {
  stats: VicidialStatsState;
  tickerCollapsed: boolean;
  setTickerCollapsed: (v: boolean) => void;
  scoreBugVisible: boolean;
  setScoreBugVisible: (v: boolean) => void;
  tvMode: boolean;
  setTvMode: (v: boolean) => void;
  toggleTvMode: () => void;
  simulatorVisible: boolean;
  setSimulatorVisible: (v: boolean) => void;
  isWallboardPage: boolean;
}

const WallboardContext = createContext<WallboardContextValue | null>(null);

export function WallboardProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { activeConnection } = useApp();
  const isWallboardPage = pathname === "/wallboard" || pathname.startsWith("/wallboard/");

  const stats = useVicidialStats({
    endpoint: "/api/vicidial/live-wallboard",
    intervalMs: 3000,
    enabled: Boolean(activeConnection),
    connectionId: activeConnection?.id ?? null,
    celebrationMs: 7000,
  });

  // Browsers require a user gesture before audio can play — unlock on first interaction
  useEffect(() => {
    const handleGesture = () => unlockAudio();
    window.addEventListener("pointerdown", handleGesture, { once: true });
    window.addEventListener("keydown", handleGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };
  }, []);

  const [tickerCollapsed, setTickerCollapsed] = useState(false);
  const [scoreBugVisible, setScoreBugVisible] = useState(true);
  const [tvMode, setTvMode] = useState(false);
  const [localSimOverride, setLocalSimOverride] = useState<boolean | null>(null);

  const simulatorVisible = localSimOverride ?? stats.showSimulatorConfig;

  const setSimulatorVisible = useCallback(
    (visible: boolean) => {
      setLocalSimOverride(visible);
      void stats.updateSimulatorVisibility(visible);
    },
    [stats]
  );

  const toggleTvMode = useCallback(() => {
    setTvMode((prev) => {
      const next = !prev;
      if (typeof document !== "undefined") {
        if (next && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {
            // Iframes may disallow native fullscreen; fixed overlay handles TV mode seamlessly
          });
        } else if (!next && document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      }
      return next;
    });
  }, []);

  // Escape key exits TV mode (the SaleTakeover captures Escape first while an announcement is live)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setTvMode(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const value = useMemo<WallboardContextValue>(
    () => ({
      stats,
      tickerCollapsed,
      setTickerCollapsed,
      scoreBugVisible,
      setScoreBugVisible,
      tvMode,
      setTvMode,
      toggleTvMode,
      simulatorVisible,
      setSimulatorVisible,
      isWallboardPage,
    }),
    [
      stats,
      tickerCollapsed,
      scoreBugVisible,
      tvMode,
      toggleTvMode,
      simulatorVisible,
      setSimulatorVisible,
      isWallboardPage,
    ]
  );

  return (
    <WallboardContext.Provider value={value}>
      {children}

      {/* Global Sale Announcement Layer — fires on every page (wallboard, overview, reports…) */}
      {activeConnection && (
        <>
          {!isWallboardPage && scoreBugVisible && (
            <CompactSalesScoreBug
              stats={stats.campaignStats}
              topCloser={stats.topCloser}
              onUpdateTarget={(n) => void stats.updateDailyTarget(n)}
              onClose={() => setScoreBugVisible(false)}
            />
          )}

          {/* Milestone + leader-change broadcast overlay */}
          <MilestoneOverlay
            milestone={stats.activeMilestone}
            onDismiss={stats.dismissMilestone}
          />

          {/* Bottom live event ticker tape (hidden while a full-screen takeover is live) */}
          {!stats.activeCelebration && <LiveEventTicker events={stats.liveEvents} />}

          {stats.celebrationMode === "spotlight" ? (
            <SaleSpotlightTakeover
              event={stats.activeCelebration}
              style={stats.activeCelebrationStyle}
              pack={stats.activeCelebrationPack}
              durationMs={stats.celebrationDurationMs}
              onDismiss={stats.dismissCelebration}
              connectionName={stats.connection?.name ?? null}
              source={stats.source}
              soundEnabled={stats.soundEnabled}
            />
          ) : stats.celebrationMode === "takeover" ? (
            <SaleTakeover
              event={stats.activeCelebration}
              durationMs={stats.celebrationDurationMs}
              onDismiss={stats.dismissCelebration}
              connectionName={stats.connection?.name ?? null}
              source={stats.source}
            />
          ) : (
            <DealClosedBanner
              event={stats.activeCelebration}
              durationMs={stats.celebrationDurationMs}
              onDismiss={stats.dismissCelebration}
              placement="fixed"
            />
          )}
        </>
      )}
    </WallboardContext.Provider>
  );
}

export function useWallboard() {
  const ctx = useContext(WallboardContext);
  if (!ctx) throw new Error("useWallboard must be used inside WallboardProvider");
  return ctx;
}
