"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/** WAVE 2.0 brand palette, sampled from the official logo. */
export const WAVE_BRAND = {
  sky: "#7FD6FF",
  azure: "#2AA9FF",
  blue: "#1E88E5",
  deep: "#0B4FA8",
  navy: "#0A3D91",
  ink: "#04070F",
} as const;

/**
 * Ribbon-wave brand mark (recreated from the WAVE 2.0 logo) with an optional wordmark.
 * `tone` controls the wordmark colour so it reads on both the broadcast-dark and classic-light themes.
 */
export function BrandLogo({
  size = 34,
  showWordmark = true,
  tone = "auto",
  className,
}: {
  size?: number;
  showWordmark?: boolean;
  tone?: "auto" | "light" | "dark";
  className?: string;
}) {
  // Unique gradient id per instance (safe for multiple logos on one page)
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  const wordmarkColor =
    tone === "light"
      ? "text-white"
      : tone === "dark"
        ? "text-[#1E88E5]"
        : "text-[#1E88E5] [.vp-broadcast_&]:text-[#2AA9FF]";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width={size}
        height={Math.round((size * 140) / 200)}
        viewBox="0 0 200 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={WAVE_BRAND.sky} />
            <stop offset="45%" stopColor={WAVE_BRAND.blue} />
            <stop offset="100%" stopColor={WAVE_BRAND.navy} />
          </linearGradient>
        </defs>
        <path
          d="M8 20 C 26 20, 26 112, 52 112 C 78 112, 74 28, 96 28 C 118 28, 114 112, 140 112 C 166 112, 166 20, 184 20"
          stroke={`url(#${uid})`}
          strokeWidth="26"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8 15 C 26 15, 26 107, 52 107 C 78 107, 74 23, 96 23 C 118 23, 114 107, 140 107 C 166 107, 166 15, 184 15"
          stroke="#FFFFFF"
          strokeOpacity="0.3"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>

      {showWordmark && (
        <span className="min-w-0 leading-none">
          <span
            className={cn(
              "flex items-start font-black italic tracking-tight",
              wordmarkColor
            )}
            style={{ fontSize: Math.max(14, Math.round(size * 0.5)) }}
          >
            WAVE
            <span
              className="ml-0.5 font-black italic text-slate-500 [.vp-broadcast_&]:text-slate-400"
              style={{ fontSize: Math.max(8, Math.round(size * 0.2)) }}
            >
              2.0
            </span>
          </span>
          <span className="mt-1 block text-[10px] font-medium text-slate-500 [.vp-broadcast_&]:text-slate-400 whitespace-nowrap">
            ViciDial API &amp; Analytics
          </span>
        </span>
      )}
    </span>
  );
}
