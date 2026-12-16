import React from "react";
import type { ThemeKey } from "@/types";
import {
  getThemeVariant,
  normalizeThemeKey,
  themeVariantForId,
  type ThemeVariant,
} from "@/lib/theme";
import { ThemeEnvelopeOverlay, ThemeSealEmblem } from "./themes";

export function PaperIllustration({
  theme = "general",
  variant,
  exchangeId,
  className = "",
}: {
  theme?: ThemeKey;
  variant?: ThemeVariant;
  exchangeId?: string;
  className?: string;
}) {
  const key = normalizeThemeKey(theme);
  const resolvedVariant = variant ?? themeVariantForId(exchangeId);
  const spec = getThemeVariant(key, exchangeId, resolvedVariant);

  return (
    <svg
      className={`paper-illustration occasion-${key} theme-variant-${resolvedVariant} ${className}`.trim()}
      viewBox="0 0 400 330"
      fill="none"
      aria-hidden="true"
      data-theme={key}
      data-theme-variant={resolvedVariant}
    >
      {/* Envelope ground shadow */}
      <path d="m63 120 278-30 20 204-281 15z" fill="#46245D" opacity=".09" />
      {/* Envelope back */}
      <path
        d="m54 107 275-25 24 208-277 20z"
        fill={spec.paperAlt}
        stroke="#46245D"
        strokeWidth="2.5"
      />
      <path d="m54 107 154 100L329 82" stroke="#46245D" strokeWidth="2.5" />

      {/* Peeking stationery card (pure graphic strokes, zero SVG text) */}
      <g transform="rotate(-9 200 145)">
        <path
          d="M95 54h202v196l-12-5-13 7-13-6-13 7-13-6-13 7-13-6-13 7-13-6-13 7-13-6-13 7-13-6-13 7-13-6-10 4z"
          fill="#FFFEFC"
          stroke="#46245D"
          strokeWidth="2.5"
        />
        <rect x="115" y="74" width="162" height="10" rx="5" fill={spec.ribbon} opacity="0.88" />
        <path d="M118 106h126" stroke="#46245D" strokeWidth="5" strokeLinecap="round" />
        <path d="M118 128h96" stroke="#46245D" strokeWidth="5" strokeLinecap="round" />
        <path
          d="M118 154c42-7 82-4 134-10"
          stroke={spec.ribbonAlt}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M118 178h112"
          stroke="#B8A4C7"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />
      </g>

      {/* Envelope pocket & lower fold */}
      <path
        d="m54 107 155 106L329 82l24 208-277 20z"
        fill={spec.paper}
        stroke="#46245D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="m76 310 121-126c7-7 15-8 23-2l133 108"
        fill={spec.paperAlt}
        stroke="#46245D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Variant-distinct ribbon wrapping */}
      {resolvedVariant === 0 && (
        <g>
          <path
            d="M68 214 L344 192 L346 216 L70 238 Z"
            fill={spec.ribbon}
            stroke="#46245D"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M74 226 L340 204" stroke={spec.detail} strokeWidth="1.8" strokeDasharray="6 5" />
        </g>
      )}
      {resolvedVariant === 1 && (
        <g>
          <path
            d="M202 108 L226 106 L236 298 L212 300 Z"
            fill={spec.ribbonAlt}
            stroke="#46245D"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M68 210 L344 188 L346 212 L70 234 Z"
            fill={spec.ribbon}
            stroke="#46245D"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      )}
      {resolvedVariant === 2 && (
        <g>
          <path
            d="M62 152 L349 246 L352 272 L65 178 Z"
            fill={spec.ribbon}
            stroke="#46245D"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M68 164 L345 256" stroke={spec.detail} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {/* Scalloped wax seal with theme emblem */}
      <g transform="rotate(-8 214 212)">
        <path
          d="m213 177 7 7 10-3 3 10 10 3-3 10 7 8-7 7 3 10-10 3-3 10-10-3-7 7-8-7-10 3-3-10-10-3 3-10-7-7 7-8-3-10 10-3 3-10 10 3z"
          fill={spec.seal}
          stroke="#46245D"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <g transform="translate(201 199) scale(1.45)">
          <ThemeSealEmblem theme={key} ink={spec.sealInk} />
        </g>
      </g>

      {/* Modular theme SVG motifs */}
      <ThemeEnvelopeOverlay theme={key} variant={resolvedVariant} exchangeId={exchangeId} />
    </svg>
  );
}
