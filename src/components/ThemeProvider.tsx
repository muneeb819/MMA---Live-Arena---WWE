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

export type ViciTheme = "broadcast" | "classic";

const STORAGE_KEY = "vicipulse-theme";

interface ThemeContextValue {
  theme: ViciTheme;
  broadcast: boolean;
  setTheme: (theme: ViciTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ViciTheme>("broadcast");

  // Hydrate persisted preference without a synchronous setState inside an effect
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === "classic" || stored === "broadcast") {
          setThemeState(stored);
        }
      } catch {
        // ignore storage access errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Keep <html> class in sync with the active theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "broadcast") {
      root.classList.add("vp-broadcast");
    } else {
      root.classList.remove("vp-broadcast");
    }
  }, [theme]);

  const setTheme = useCallback((next: ViciTheme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "broadcast" ? "classic" : "broadcast");
  }, [theme, setTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      broadcast: theme === "broadcast",
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
