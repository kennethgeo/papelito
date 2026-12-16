import type { ThemeKey } from "@/types";
import { isCalendarDate } from "./event-dates";
import { getThemeMeta } from "./themes";

export * from "./themes";

/**
 * Infers an initial theme suggestion based on the event date (Costa Rica calendar).
 */
export function inferThemeFromDate(dateString: string): {
  theme: ThemeKey;
  reason: string;
} {
  if (!isCalendarDate(dateString)) {
    return {
      theme: "general",
      reason: "Sin fecha seleccionada: se aplica la identidad general base.",
    };
  }

  const parts = dateString.split("-");
  if (parts.length < 2) {
    return {
      theme: "general",
      reason: "Fecha no estándar: tema general sugerido.",
    };
  }

  const month = parseInt(parts[1], 10);
  const day = parts[2] ? parseInt(parts[2], 10) : 1;

  if (month === 12 || (month === 11 && day >= 20)) {
    return {
      theme: "navidad",
      reason:
        "Fecha en época navideña / fin de año: sugerimos el tema Navidad.",
    };
  }

  if (month === 2) {
    return {
      theme: "amistad",
      reason:
        "Fecha en febrero (mes de la amistad): sugerimos el tema Amistad.",
    };
  }

  return {
    theme: "general",
    reason:
      "Fecha en calendario regular: sugerimos el tema General (o elegí Cumpleaños si aplica).",
  };
}

/**
 * Resolves the effective theme for an exchange:
 * Explicit manual override has priority, otherwise the date-inferred theme is used.
 */
export function resolveExchangeTheme(
  eventDate: string,
  manualOverride?: ThemeKey
): ThemeKey {
  if (manualOverride && getThemeMeta(manualOverride).key === manualOverride) {
    return manualOverride;
  }
  return inferThemeFromDate(eventDate).theme;
}
