import type { ThemeKey } from "@/types";
import { isCalendarDate } from "./event-dates";
import { getThemeMeta } from "./themes";

export * from "./themes";

/**
 * Infers an initial theme suggestion based on the event date (Costa Rica calendar).
 * When `extraThemesEnabled` is false (default before SQL migration & flag rollout):
 * - Nov 20 - Dec 31: Navidad y Fin de Año
 * - Feb 1 - Feb 29: Amistad y Compañerismo
 * - Remainder: General
 *
 * When `extraThemesEnabled` is true:
 * - Nov 20 - Dec 25: Navidad y Fin de Año
 * - Dec 26 - Jan 10: Año Nuevo
 * - Feb 1 - Feb 29: Amistad y Compañerismo
 * - Aug 1 - Aug 15: Día de la Madre (CR holiday Aug 15)
 * - Sep 10 - Sep 16: Fiestas Patrias (CR Independence Sep 15)
 */
export function inferThemeFromDate(
  dateString: string,
  options?: { extraThemesEnabled?: boolean }
): {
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

  const extra = options?.extraThemesEnabled ?? false;
  const month = parseInt(parts[1], 10);
  const day = parts[2] ? parseInt(parts[2], 10) : 1;

  if (!extra) {
    if ((month === 11 && day >= 20) || month === 12) {
      return {
        theme: "navidad",
        reason:
          "Fecha de época navideña (20 nov – 31 dic): sugerimos Navidad.",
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

  if ((month === 11 && day >= 20) || (month === 12 && day <= 25)) {
    return {
      theme: "navidad",
      reason:
        "Fecha de época navideña (20 nov – 25 dic): sugerimos Navidad.",
    };
  }

  if ((month === 12 && day >= 26) || (month === 1 && day <= 10)) {
    return {
      theme: "ano_nuevo",
      reason:
        "Fecha entre despedida y arranque de año (26 dic – 10 ene): sugerimos Año Nuevo.",
    };
  }

  if (month === 2) {
    return {
      theme: "amistad",
      reason:
        "Fecha en febrero (mes de la amistad): sugerimos el tema Amistad.",
    };
  }

  if (month === 8 && day <= 15) {
    return {
      theme: "dia_madre",
      reason:
        "Fecha cercana al 15 de agosto en Costa Rica: sugerimos Día de la Madre.",
    };
  }

  if (month === 9 && day >= 10 && day <= 16) {
    return {
      theme: "fiestas_patrias",
      reason:
        "Semana de Independencia en Costa Rica (10 – 16 set): sugerimos Fiestas Patrias.",
    };
  }

  return {
    theme: "general",
    reason:
      "Fecha en calendario regular: sugerimos el tema General (o elegí Cumpleaños u Oficina si aplica).",
  };
}

/**
 * Resolves the effective theme for an exchange:
 * Explicit manual override has priority, otherwise the date-inferred theme is used.
 */
export function resolveExchangeTheme(
  eventDate: string,
  manualOverride?: ThemeKey,
  options?: { extraThemesEnabled?: boolean }
): ThemeKey {
  if (manualOverride && getThemeMeta(manualOverride).key === manualOverride) {
    return manualOverride;
  }
  return inferThemeFromDate(eventDate, options).theme;
}
