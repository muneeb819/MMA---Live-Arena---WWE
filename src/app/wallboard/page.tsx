"use client";

import { Loader2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyConnectionState } from "@/components/EmptyConnectionState";
import { DynamicSalesCommandCenter, useWallboard } from "@/components/wallboard";

export default function WallboardPage() {
  const { activeConnection, loadingConnections } = useApp();
  const { stats, tvMode, toggleTvMode, simulatorVisible, setSimulatorVisible } = useWallboard();

  if (loadingConnections) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#050811]">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (!activeConnection) {
    return (
      <div className="min-h-full bg-[#f6f8fb] px-4 py-6 sm:px-6 lg:px-8">
        <EmptyConnectionState />
      </div>
    );
  }

  return (
    <DynamicSalesCommandCenter
      stats={stats}
      tvMode={tvMode}
      onToggleTvMode={toggleTvMode}
      simulatorVisible={simulatorVisible}
      onToggleSimulatorVisible={setSimulatorVisible}
    />
  );
}
