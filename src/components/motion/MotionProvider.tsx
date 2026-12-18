"use client";

import type { ReactNode } from "react";
import { SpotlightCursor } from "./SpotlightCursor";

/**
 * Global premium-motion layer: pointer spotlight, film grain and cinematic vignette.
 * Purely decorative — pointer-events are disabled on every overlay.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <SpotlightCursor />
      {/* Film grain */}
      <div className="vp-grain pointer-events-none fixed inset-0 z-[60] opacity-[0.045]" aria-hidden="true" />
      {/* Cinematic vignette */}
      <div
        className="vp-vignette pointer-events-none fixed inset-0 z-[59] opacity-0 transition-opacity duration-700 [.vp-broadcast_&]:opacity-100"
        aria-hidden="true"
      />
    </>
  );
}
