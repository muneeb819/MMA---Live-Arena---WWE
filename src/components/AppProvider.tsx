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
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import type { ConnectionSummary } from "@/lib/vicidial/types";
import { AttachConnectionModal } from "./AttachConnectionModal";

export interface ToastItem {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  message?: string;
}

interface AppContextValue {
  connections: ConnectionSummary[];
  activeConnection: ConnectionSummary | null;
  loadingConnections: boolean;
  syncing: boolean;
  syncVersion: number;
  refreshConnections: () => Promise<ConnectionSummary[]>;
  activateConnection: (id: string) => Promise<void>;
  syncActive: (opts?: { startDate?: string; endDate?: string; silent?: boolean }) => Promise<void>;
  openAttachModal: (editing?: ConnectionSummary | null) => void;
  closeAttachModal: () => void;
  notify: (toast: Omit<ToastItem, "id">) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [connections, setConnections] = useState<ConnectionSummary[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingConn, setEditingConn] = useState<ConnectionSummary | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshConnections = useCallback(async () => {
    try {
      const res = await fetch("/api/connections", { cache: "no-store" });
      const data = await res.json();
      if (data.ok && Array.isArray(data.connections)) {
        setConnections(data.connections);
        return data.connections as ConnectionSummary[];
      }
    } catch {
      // handled gracefully
    } finally {
      setLoadingConnections(false);
    }
    return [];
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/connections", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data.ok && Array.isArray(data.connections)) {
          setConnections(data.connections);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingConnections(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeConnection = useMemo(() => {
    return connections.find((c) => c.isActive) ?? connections[0] ?? null;
  }, [connections]);

  const activateConnection = useCallback(
    async (id: string) => {
      try {
        const res = await fetch(`/api/connections/${id}/activate`, { method: "POST" });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          notify({ type: "error", title: "Switch failed", message: data.error || "Could not activate instance." });
          return;
        }
        await refreshConnections();
        setSyncVersion((v) => v + 1);
        notify({
          type: "info",
          title: `Switched to ${data.connection.name}`,
          message: `Active endpoint: ${data.connection.baseUrl}`,
        });
      } catch {
        notify({ type: "error", title: "Network error", message: "Could not switch connection." });
      }
    },
    [notify, refreshConnections]
  );

  const syncActive = useCallback(
    async (opts?: { startDate?: string; endDate?: string; silent?: boolean }) => {
      if (!activeConnection || syncing) return;
      setSyncing(true);
      try {
        const res = await fetch(`/api/connections/${activeConnection.id}/sync`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startDate: opts?.startDate,
            endDate: opts?.endDate,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          if (!opts?.silent) {
            notify({ type: "error", title: "Sync failed", message: data.error || "Unable to fetch ViciDial snapshots." });
          }
          return;
        }
        await refreshConnections();
        setSyncVersion((v) => v + 1);
        if (!opts?.silent) {
          notify({
            type: "success",
            title: "Telemetry synced",
            message: `Updated ${data.syncedKeys?.length ?? 0} allowed ViciDial datasets.`,
          });
        }
      } catch {
        if (!opts?.silent) {
          notify({ type: "error", title: "Sync error", message: "Network failure while syncing." });
        }
      } finally {
        setSyncing(false);
      }
    },
    [activeConnection, syncing, notify, refreshConnections]
  );

  const openAttachModal = useCallback((editing?: ConnectionSummary | null) => {
    setEditingConn(editing ?? null);
    setModalOpen(true);
  }, []);

  const closeAttachModal = useCallback(() => {
    setModalOpen(false);
    setEditingConn(null);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      connections,
      activeConnection,
      loadingConnections,
      syncing,
      syncVersion,
      refreshConnections,
      activateConnection,
      syncActive,
      openAttachModal,
      closeAttachModal,
      notify,
    }),
    [
      connections,
      activeConnection,
      loadingConnections,
      syncing,
      syncVersion,
      refreshConnections,
      activateConnection,
      syncActive,
      openAttachModal,
      closeAttachModal,
      notify,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {modalOpen && (
        <AttachConnectionModal
          editing={editingConn}
          onClose={closeAttachModal}
          onSaved={async () => {
            await refreshConnections();
            setSyncVersion((v) => v + 1);
            closeAttachModal();
          }}
        />
      )}
      {/* Toast Notification Stack (positioned below header + live ticker so it clears Score Bug HUD) */}
      <div className="pointer-events-none fixed top-[118px] right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg shadow-slate-900/5"
          >
            {t.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0d9488]" />
            ) : t.type === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d48]" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#3366cc]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900">{t.title}</p>
              {t.message && <p className="mt-0.5 text-xs text-slate-600">{t.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
