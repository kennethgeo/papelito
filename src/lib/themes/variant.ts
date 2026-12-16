import type { ThemeKey } from "@/types";

export const THEME_VARIANT_COUNT = 3 as const;

export type ThemeVariant = 0 | 1 | 2;

/**
 * Deterministic 32-bit FNV-1a hash mapped to a composition variant (0 | 1 | 2).
 * Stable across reloads, devices, and demo/real accounts without persisting to DB.
 */
export function themeVariantForId(exchangeId?: string | null): ThemeVariant {
  if (!exchangeId) {
    return 0;
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < exchangeId.length; i += 1) {
    hash ^= exchangeId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0) % THEME_VARIANT_COUNT) as ThemeVariant;
}

export function themeClassNames(theme: ThemeKey, exchangeId?: string | null): string {
  const variant = themeVariantForId(exchangeId);
  return `occasion-${theme} theme-variant-${variant}`;
}
