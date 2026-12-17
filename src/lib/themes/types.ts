import type { ThemeKey } from "@/types";
import type { ThemeVariant } from "./variant";

export interface NamedColor {
  name: string;
  hex: string;
}

/** Five named theme colors covering paper background, accent ink, ribbon, seal, and detail. */
export interface ThemePalette {
  paper: NamedColor;
  accent: NamedColor;
  ribbon: NamedColor;
  seal: NamedColor;
  detail: NamedColor;
}

export type MotifPlacement = "corners" | "top-band" | "diagonal";

export interface ThemeVariantSpec {
  id: ThemeVariant;
  name: string;
  composition: MotifPlacement;
  paper: string;
  paperAlt: string;
  ribbon: string;
  ribbonAlt: string;
  seal: string;
  sealInk: string;
  detail: string;
  pattern: string;
}

export interface ThemePhrases {
  detailKickerOpen: string;
  detailKickerDrawn: string;
  detailKickerClosed: string;
  revealClosedLead: string;
  revealActionCta: string;
  revealOpenLead: string;
  personalClosedLead: string;
  personalOpenLead: string;
  joinLead: string;
}

export type ThemeStampStyle =
  | "wax"
  | "postmark"
  | "ticket"
  | "bookmark"
  | "floral"
  | "civic"
  | "memo"
  | "spark";

export interface ThemeMeta {
  key: ThemeKey;
  label: string;
  shortLabel: string;
  tagline: string;
  accentColor: string;
  bgSubtle: string;
  badgeBg: string;
  badgeText: string;
  description: string;
  palette: ThemePalette;
  stampStyle: ThemeStampStyle;
  motifs: readonly [string, string, string, string, ...string[]];
  variants: readonly [ThemeVariantSpec, ThemeVariantSpec, ThemeVariantSpec];
  phrases: ThemePhrases;
}
