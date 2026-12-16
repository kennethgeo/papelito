import type { ThemeKey } from "@/types";
import type { ThemeMeta, ThemeVariantSpec } from "./types";
import { themeVariantForId, type ThemeVariant } from "./variant";

export const THEME_CONFIG: Record<ThemeKey, ThemeMeta> = {
  navidad: {
    key: "navidad",
    label: "Navidad y Fin de Año",
    shortLabel: "Navidad",
    tagline: "Un secreto para compartir en diciembre",
    accentColor: "#921D1D",
    bgSubtle: "#FBF4E4",
    badgeBg: "#F8E1DA",
    badgeText: "#921D1D",
    description:
      "Papel kraft, verde ciprés, lacre rojo y luces cálidas para diciembre en Costa Rica.",
    palette: {
      paper: { name: "Kraft cálido", hex: "#FBF4E4" },
      accent: { name: "Rojo lacre", hex: "#921D1D" },
      ribbon: { name: "Verde ciprés", hex: "#1E5338" },
      seal: { name: "Carmín navideño", hex: "#A12323" },
      detail: { name: "Dorado estrella", hex: "#B97D10" },
    },
    stampStyle: "wax",
    motifs: [
      "Ramas de ciprés",
      "Esferas navideñas",
      "Estrella dorada",
      "Luces de colores",
      "Sello de lacre",
    ],
    variants: [
      {
        id: 0,
        name: "Kraft y lacre",
        composition: "corners",
        paper: "#FBF4E4",
        paperAlt: "#F1E4CA",
        ribbon: "#A12323",
        ribbonAlt: "#1E5338",
        seal: "#921D1D",
        sealInk: "#FFFEFC",
        detail: "#B97D10",
        pattern: "kraft-sprigs",
      },
      {
        id: 1,
        name: "Ciprés y luces",
        composition: "top-band",
        paper: "#F5EFE1",
        paperAlt: "#DCEAD8",
        ribbon: "#1E5338",
        ribbonAlt: "#A12323",
        seal: "#921D1D",
        sealInk: "#FFFEFC",
        detail: "#D99B26",
        pattern: "lights-garland",
      },
      {
        id: 2,
        name: "Dorado diciembre",
        composition: "diagonal",
        paper: "#F7F3E8",
        paperAlt: "#F4E9C9",
        ribbon: "#7B4E16",
        ribbonAlt: "#921D1D",
        seal: "#1E5338",
        sealInk: "#FFFEFC",
        detail: "#C5891B",
        pattern: "cypress-stripes",
      },
    ],
    phrases: {
      detailKickerOpen: "Armando la lista navideña",
      detailKickerDrawn: "El secreto navideño ya está en tu sobre",
      detailKickerClosed: "Un recuerdo de diciembre",
      revealClosedLead:
        "Desatá el listón y descubrí a quién vas a chinear esta Navidad.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Guardá bien el secreto hasta la entrega bajo el ciprés.",
      personalClosedLead:
        "Tenés un papelito navideño esperándote con el lacre intacto.",
      personalOpenLead:
        "Acá está tu papelito de Navidad para revisarlo cuando ocupés.",
      joinLead:
        "Te invitaron a sumarte a este intercambio navideño.",
    },
  },
  amistad: {
    key: "amistad",
    label: "Amistad y Compañerismo",
    shortLabel: "Amistad",
    tagline: "Un buen detalle entre gente querida",
    accentColor: "#8C2353",
    bgSubtle: "#FDF3F6",
    badgeBg: "#F9E1EB",
    badgeText: "#8C2353",
    description:
      "Corazones de papel, sobres cruzados, flores suaves y listón ciruela con rosa.",
    palette: {
      paper: { name: "Rosa papel", hex: "#FDF3F6" },
      accent: { name: "Frambuesa ciruela", hex: "#8C2353" },
      ribbon: { name: "Ciruela festivo", hex: "#703087" },
      seal: { name: "Rosa carmín", hex: "#9C2B5E" },
      detail: { name: "Coral suave", hex: "#D65D7A" },
    },
    stampStyle: "postmark",
    motifs: [
      "Corazones de papel",
      "Sobres cruzados",
      "Flores silvestres",
      "Confeti suave",
    ],
    variants: [
      {
        id: 0,
        name: "Sobres y corazones",
        composition: "corners",
        paper: "#FDF3F6",
        paperAlt: "#F9E1EB",
        ribbon: "#9C2B5E",
        ribbonAlt: "#703087",
        seal: "#8C2353",
        sealInk: "#FFFEFC",
        detail: "#D65D7A",
        pattern: "hearts-scatter",
      },
      {
        id: 1,
        name: "Ciruela postal",
        composition: "top-band",
        paper: "#F8EFF9",
        paperAlt: "#EDE2F6",
        ribbon: "#703087",
        ribbonAlt: "#9C2B5E",
        seal: "#703087",
        sealInk: "#FFFEFC",
        detail: "#C45D9C",
        pattern: "envelopes-grid",
      },
      {
        id: 2,
        name: "Flores de papel",
        composition: "diagonal",
        paper: "#FDF4EE",
        paperAlt: "#FAE5E0",
        ribbon: "#A23B4B",
        ribbonAlt: "#703087",
        seal: "#8C2353",
        sealInk: "#FFFEFC",
        detail: "#E07A8D",
        pattern: "petals-soft",
      },
    ],
    phrases: {
      detailKickerOpen: "Reuniendo a tu gente",
      detailKickerDrawn: "Cada amistad ya tiene su papelito",
      detailKickerClosed: "Un recuerdo entre amistades",
      revealClosedLead:
        "Soltá el listón y mirá a quién te tocó sorprender con un detalle.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Ya sabés a quién chinear; ahora revisá sus gustos e ideas.",
      personalClosedLead:
        "Este sobre trae tu papelito secreto entre amistades.",
      personalOpenLead:
        "Tenés a mano a tu persona asignada para lucirte con el regalo.",
      joinLead:
        "Te invitaron a compartir este intercambio entre amistades.",
    },
  },
  cumpleanos: {
    key: "cumpleanos",
    label: "Cumpleaños",
    shortLabel: "Cumpleaños",
    tagline: "Celebremos con ganas y un buen detalle",
    accentColor: "#A33418",
    bgSubtle: "#FFF7E4",
    badgeBg: "#FFE8C2",
    badgeText: "#8A4E00",
    description:
      "Banderines, velas, globos, confeti y papel a rayas en amarillo sol y coral.",
    palette: {
      paper: { name: "Crema fiesta", hex: "#FFF7E4" },
      accent: { name: "Coral tostado", hex: "#A33418" },
      ribbon: { name: "Mandarina alegre", hex: "#9E5306" },
      seal: { name: "Coral brillante", hex: "#B83C1C" },
      detail: { name: "Sol amarillo", hex: "#E5A01D" },
    },
    stampStyle: "ticket",
    motifs: [
      "Banderines de fiesta",
      "Velas encendidas",
      "Globos festivos",
      "Confeti de colores",
      "Papel a rayas",
    ],
    variants: [
      {
        id: 0,
        name: "Banderines y velas",
        composition: "top-band",
        paper: "#FFF7E4",
        paperAlt: "#FFE8C2",
        ribbon: "#B83C1C",
        ribbonAlt: "#9E5306",
        seal: "#A33418",
        sealInk: "#FFFEFC",
        detail: "#E5A01D",
        pattern: "bunting-arch",
      },
      {
        id: 1,
        name: "Papel a rayas",
        composition: "diagonal",
        paper: "#FFF1EE",
        paperAlt: "#FFE2D9",
        ribbon: "#9E5306",
        ribbonAlt: "#B83C1C",
        seal: "#B83C1C",
        sealInk: "#FFFEFC",
        detail: "#EA8C38",
        pattern: "candy-stripes",
      },
      {
        id: 2,
        name: "Globos y confeti",
        composition: "corners",
        paper: "#F4F7FF",
        paperAlt: "#E3EEFF",
        ribbon: "#205B7A",
        ribbonAlt: "#B83C1C",
        seal: "#A33418",
        sealInk: "#FFFEFC",
        detail: "#E5A01D",
        pattern: "confetti-pop",
      },
    ],
    phrases: {
      detailKickerOpen: "Preparando la celebración",
      detailKickerDrawn: "Los papelitos de cumpleaños ya están listos",
      detailKickerClosed: "Así quedó la celebración",
      revealClosedLead:
        "Rompé el sello festivo y descubrí a quién vas a festejar.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Ya tenés nombre: prepará un buen detalle para celebrar su día.",
      personalClosedLead:
        "Tu papelito de cumpleaños viene con cinta y sorpresa adentro.",
      personalOpenLead:
        "Acá guardamos a tu persona festejada para que no se te olvide.",
      joinLead:
        "Sumate a esta celebración de cumpleaños y dejá tus ideas.",
    },
  },
  general: {
    key: "general",
    label: "General",
    shortLabel: "General",
    tagline: "El Papelito clásico, lila y sobrio",
    accentColor: "#46245D",
    bgSubtle: "#F6F1FB",
    badgeBg: "#EDE5F5",
    badgeText: "#46245D",
    description:
      "La papelería clásica de Papelito en lila suave, sobres doblados y tinta morada.",
    palette: {
      paper: { name: "Lila papel", hex: "#F6F1FB" },
      accent: { name: "Tinta morada", hex: "#46245D" },
      ribbon: { name: "Violeta sobre", hex: "#5A317A" },
      seal: { name: "Morado clásico", hex: "#46245D" },
      detail: { name: "Sol Papelito", hex: "#E6B830" },
    },
    stampStyle: "bookmark",
    motifs: [
      "Sobres doblados",
      "Papelitos de color",
      "Sellos clásicos",
      "Destellos suaves",
    ],
    variants: [
      {
        id: 0,
        name: "Sobre lila clásico",
        composition: "corners",
        paper: "#F6F1FB",
        paperAlt: "#EDE5F5",
        ribbon: "#5A317A",
        ribbonAlt: "#46245D",
        seal: "#46245D",
        sealInk: "#FFFEFC",
        detail: "#E6B830",
        pattern: "classic-grid",
      },
      {
        id: 1,
        name: "Pliegos suaves",
        composition: "top-band",
        paper: "#FBF9FF",
        paperAlt: "#EDE5F5",
        ribbon: "#46245D",
        ribbonAlt: "#7043A2",
        seal: "#5A317A",
        sealInk: "#FFFEFC",
        detail: "#C5A059",
        pattern: "paper-folds",
      },
      {
        id: 2,
        name: "Notas de papel",
        composition: "diagonal",
        paper: "#F2F5EC",
        paperAlt: "#E6F0DF",
        ribbon: "#46245D",
        ribbonAlt: "#6D478E",
        seal: "#46245D",
        sealInk: "#FFFEFC",
        detail: "#E6B830",
        pattern: "notebook-dots",
      },
    ],
    phrases: {
      detailKickerOpen: "Reuní a tu gente",
      detailKickerDrawn: "El secreto ya está repartido",
      detailKickerClosed: "Un recuerdo compartido",
      revealClosedLead:
        "Abrí el sobre y descubrí a quién te asignó el sorteo.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Guardá el secreto y revisá qué le gustaría recibir.",
      personalClosedLead:
        "Tu papelito ya está doblado y listo en este enlace.",
      personalOpenLead:
        "Consultá acá tu papelito secreto cuando lo ocupés.",
      joinLead:
        "Te invitaron a participar en este intercambio.",
    },
  },
};

export const THEME_KEYS = Object.keys(THEME_CONFIG) as ThemeKey[];

export function isThemeKey(value: unknown): value is ThemeKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(THEME_CONFIG, value);
}

export function normalizeThemeKey(value: unknown, fallback: ThemeKey = "general"): ThemeKey {
  return isThemeKey(value) ? value : fallback;
}

export function getThemeMeta(theme: unknown): ThemeMeta {
  return THEME_CONFIG[normalizeThemeKey(theme)];
}

export function getThemeVariant(
  theme: unknown,
  exchangeId?: string | null,
  explicitVariant?: ThemeVariant
): ThemeVariantSpec {
  const meta = getThemeMeta(theme);
  const variantIndex = explicitVariant ?? themeVariantForId(exchangeId);
  return meta.variants[variantIndex] ?? meta.variants[0];
}
