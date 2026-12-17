"use client";

import React from "react";
import type { ThemeKey } from "@/types";
import { getThemeVariant, type ThemeVariant } from "@/lib/theme";
import { ThemeCardMotif, ThemeRevealObject, ThemeSealEmblem } from "./themes";

export const REVEAL_ANIMATION_MS = 680;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.reducedMotion === "true"
  );
}

interface SealedPapelitoEnvelopeProps {
  theme: ThemeKey;
  variant: ThemeVariant;
  exchangeId?: string;
  style?: "envelope" | "fold";
  opening?: boolean;
  onOpen?: () => void;
}

/**
 * Decorative closed envelope/folded papelito shared between RibbonReveal and
 * PersonalPapelito. Keeps aria-hidden="true" so the primary button remains the
 * single accessible control while allowing sighted users to tap the paper.
 */
export function SealedPapelitoEnvelope({
  theme,
  variant,
  exchangeId,
  style = "envelope",
  opening = false,
  onOpen,
}: SealedPapelitoEnvelopeProps) {
  const spec = getThemeVariant(theme, exchangeId, variant);

  if (style === "fold") {
    return (
      <div
        className={`reveal-letter letter-fold${onOpen ? " is-interactive" : ""}${opening ? " is-opening" : ""}`}
        aria-hidden="true"
        onClick={onOpen}
      >
        <div className="reveal-fold-corner" />
        <div className="reveal-fold-crease-h" />
        <div className="reveal-fold-crease-v" />
        <div className="reveal-fold-motif">
          <ThemeCardMotif
            theme={theme}
            variant={variant}
            exchangeId={exchangeId}
          />
        </div>
        <div className="reveal-fold-stamp">
          <ThemeSealEmblem theme={theme} ink={spec.sealInk} />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`reveal-letter letter-envelope${onOpen ? " is-interactive" : ""}${opening ? " is-opening" : ""}`}
      aria-hidden="true"
      onClick={onOpen}
    >
      <div className="reveal-inner-card" />
      <svg
        className="reveal-flap"
        viewBox="0 0 286 84"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon points="0,0 143,74 286,0" className="reveal-flap-fill" />
        <polyline
          points="0,0 143,74 286,0"
          fill="none"
          className="reveal-flap-stroke"
        />
      </svg>
      <div className="reveal-ribbon-v" />
      <div className="reveal-ribbon-h" />
      <div className="reveal-theme-object">
        <ThemeRevealObject
          theme={theme}
          variant={variant}
          exchangeId={exchangeId}
        />
      </div>
      <div className="reveal-seal">
        <ThemeSealEmblem theme={theme} ink={spec.sealInk} />
      </div>
    </div>
  );
}
