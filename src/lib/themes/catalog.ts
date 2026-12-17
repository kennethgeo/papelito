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
        "Guardá bien el secreto hasta el día de la entrega.",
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
        "Rompé el sello y descubrí a quién le vas a llevar un detalle.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Ya tenés nombre: prepará un buen detalle para celebrar su día.",
      personalClosedLead:
        "Tu papelito de cumpleaños viene con cinta y sorpresa adentro.",
      personalOpenLead:
        "Acá tenés a quien le vas a llevar un detalle para que no se te olvide.",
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
  dia_madre: {
    key: "dia_madre",
    label: "Día de la Madre",
    shortLabel: "Día de la Madre",
    tagline: "Un detalle con cariño para mamá en su día",
    accentColor: "#8B2246",
    bgSubtle: "#FDF5F1",
    badgeBg: "#FAE2E8",
    badgeText: "#8B2246",
    description:
      "Guarias moradas, hojas salvia y cinta borgoña para celebrar el 15 de agosto.",
    palette: {
      paper: { name: "Crema cálido", hex: "#FDF5F1" },
      accent: { name: "Borgoña floral", hex: "#8B2246" },
      ribbon: { name: "Guaria profunda", hex: "#9B2D52" },
      seal: { name: "Salvia bosque", hex: "#2C5E44" },
      detail: { name: "Oro tibio", hex: "#C58822" },
    },
    stampStyle: "floral",
    motifs: [
      "Guarias moradas",
      "Ramas de salvia",
      "Lazo de regalo",
      "Detalles florales",
    ],
    variants: [
      {
        id: 0,
        name: "Guaria y crema",
        composition: "corners",
        paper: "#FDF5F1",
        paperAlt: "#FAE2E8",
        ribbon: "#9B2D52",
        ribbonAlt: "#2C5E44",
        seal: "#8B2246",
        sealInk: "#FFFEFC",
        detail: "#C58822",
        pattern: "guaria-bloom",
      },
      {
        id: 1,
        name: "Botánico violeta",
        composition: "top-band",
        paper: "#FAF2F6",
        paperAlt: "#EFE2F5",
        ribbon: "#7B3455",
        ribbonAlt: "#2C5E44",
        seal: "#9B2D52",
        sealInk: "#FFFEFC",
        detail: "#D881A5",
        pattern: "petal-wash",
      },
      {
        id: 2,
        name: "Salvia de agosto",
        composition: "diagonal",
        paper: "#F4F7F2",
        paperAlt: "#E3EFE5",
        ribbon: "#2C5E44",
        ribbonAlt: "#8B2246",
        seal: "#2C5E44",
        sealInk: "#FFFEFC",
        detail: "#C58822",
        pattern: "leaf-stripes",
      },
    ],
    phrases: {
      detailKickerOpen: "Preparando el cariño para agosto",
      detailKickerDrawn: "Cada detalle ya tiene su papelito",
      detailKickerClosed: "Un recuerdo de Día de la Madre",
      revealClosedLead:
        "Abrí el sobre y descubrí a quién vas a chinear este 15 de agosto.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Buscá un detalle pensado desde el corazón para su día.",
      personalClosedLead:
        "Tenés listo un papelito especial de Día de la Madre.",
      personalOpenLead:
        "Acá podés revisar a quién te tocó sorprender este 15 de agosto.",
      joinLead:
        "Te invitaron a sumarte a este intercambio del Día de la Madre.",
    },
  },
  fiestas_patrias: {
    key: "fiestas_patrias",
    label: "Fiestas Patrias",
    shortLabel: "Fiestas Patrias",
    tagline: "Faroles, carretas y celebración de setiembre",
    accentColor: "#143B7B",
    bgSubtle: "#F6F8FC",
    badgeBg: "#E2EAF8",
    badgeText: "#143B7B",
    description:
      "Azul, blanco y rojo con faroles y rosetas típicas para celebrar setiembre en Costa Rica.",
    palette: {
      paper: { name: "Pergamino celeste", hex: "#F6F8FC" },
      accent: { name: "Azul patrio", hex: "#143B7B" },
      ribbon: { name: "Rojo antorcha", hex: "#9E1B28" },
      seal: { name: "Azul emblema", hex: "#143B7B" },
      detail: { name: "Dorado farol", hex: "#B87A14" },
    },
    stampStyle: "civic",
    motifs: [
      "Farol de independencia",
      "Roseta de carreta",
      "Banderines tricolores",
      "Destellos de antorcha",
    ],
    variants: [
      {
        id: 0,
        name: "Carreta y farol",
        composition: "corners",
        paper: "#F6F8FC",
        paperAlt: "#E2EAF8",
        ribbon: "#143B7B",
        ribbonAlt: "#9E1B28",
        seal: "#143B7B",
        sealInk: "#FFFEFC",
        detail: "#B87A14",
        pattern: "tricolor-check",
      },
      {
        id: 1,
        name: "Guirnalda tricolor",
        composition: "top-band",
        paper: "#FDF6F7",
        paperAlt: "#FADEE1",
        ribbon: "#9E1B28",
        ribbonAlt: "#143B7B",
        seal: "#9E1B28",
        sealInk: "#FFFEFC",
        detail: "#E5A01D",
        pattern: "civic-bunting",
      },
      {
        id: 2,
        name: "Luz de farol",
        composition: "diagonal",
        paper: "#F5F7FA",
        paperAlt: "#F6EAD2",
        ribbon: "#7A4F0B",
        ribbonAlt: "#143B7B",
        seal: "#143B7B",
        sealInk: "#FFFEFC",
        detail: "#B87A14",
        pattern: "lantern-glow",
      },
    ],
    phrases: {
      detailKickerOpen: "Alistando los faroles de setiembre",
      detailKickerDrawn: "Ya repartimos los papelitos de setiembre",
      detailKickerClosed: "Un recuerdo de Fiestas Patrias",
      revealClosedLead:
        "Encendé el farol y mirá a quién te toca regalar en estas Fiestas Patrias.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Ya tenés tu papelito tricolor listo para la celebración.",
      personalClosedLead:
        "Tu papelito de Fiestas Patrias te espera con sello patrio.",
      personalOpenLead:
        "Consultá acá a quién sorprendés en esta celebración de setiembre.",
      joinLead:
        "Te invitaron a compartir este intercambio de Fiestas Patrias.",
    },
  },
  oficina: {
    key: "oficina",
    label: "Oficina y Equipo",
    shortLabel: "Oficina",
    tagline: "Para compartir entre compas de brete y equipo",
    accentColor: "#1B4D5C",
    bgSubtle: "#F2F7F8",
    badgeBg: "#DDECEF",
    badgeText: "#1B4D5C",
    description:
      "Pizarra azul petróleo, café chorreado y notas adhesivas para grupos de trabajo.",
    palette: {
      paper: { name: "Papel pizarra", hex: "#F2F7F8" },
      accent: { name: "Petróleo sobrio", hex: "#1B4D5C" },
      ribbon: { name: "Café tostado", hex: "#7A3E12" },
      seal: { name: "Pino oficina", hex: "#2A4D3E" },
      detail: { name: "Mostaza nota", hex: "#D69A1E" },
    },
    stampStyle: "memo",
    motifs: [
      "Taza de café",
      "Nota adhesiva",
      "Clip de escritorio",
      "Líneas de libreta",
    ],
    variants: [
      {
        id: 0,
        name: "Café de la mañana",
        composition: "corners",
        paper: "#F2F7F8",
        paperAlt: "#DDECEF",
        ribbon: "#1B4D5C",
        ribbonAlt: "#7A3E12",
        seal: "#1B4D5C",
        sealInk: "#FFFEFC",
        detail: "#D69A1E",
        pattern: "desk-grid",
      },
      {
        id: 1,
        name: "Carpeta y café",
        composition: "diagonal",
        paper: "#F9F5EE",
        paperAlt: "#F6E7D5",
        ribbon: "#7A3E12",
        ribbonAlt: "#1B4D5C",
        seal: "#7A3E12",
        sealInk: "#FFFEFC",
        detail: "#D69A1E",
        pattern: "ledger-lines",
      },
      {
        id: 2,
        name: "Nota de equipo",
        composition: "top-band",
        paper: "#F4F6F9",
        paperAlt: "#E1ECE5",
        ribbon: "#2A4D3E",
        ribbonAlt: "#1B4D5C",
        seal: "#2A4D3E",
        sealInk: "#FFFEFC",
        detail: "#F7D85B",
        pattern: "memo-dots",
      },
    ],
    phrases: {
      detailKickerOpen: "Organizando el intercambio del equipo",
      detailKickerDrawn: "Ya cada compa del equipo tiene su sobre",
      detailKickerClosed: "Un recuerdo de equipo",
      revealClosedLead:
        "Tomate un cafecito y abrí el sobre de tu equipo.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Mirá sus gustos e ideas para acertar con el detalle de equipo.",
      personalClosedLead:
        "Tu papelito de equipo está listo y guardado en este enlace.",
      personalOpenLead:
        "Tenés a mano a tu compi asignado para organizar el regalo.",
      joinLead:
        "Te invitaron al intercambio del equipo.",
    },
  },
  ano_nuevo: {
    key: "ano_nuevo",
    label: "Año Nuevo",
    shortLabel: "Año Nuevo",
    tagline: "Brindis, buenos deseos y arranque de año",
    accentColor: "#232B66",
    bgSubtle: "#FAF7EE",
    badgeBg: "#E5E8FA",
    badgeText: "#232B66",
    description:
      "Índigo nocturno y champán dorado con reloj a medianoche, copas y destellos.",
    palette: {
      paper: { name: "Champán crema", hex: "#FAF7EE" },
      accent: { name: "Índigo noche", hex: "#232B66" },
      ribbon: { name: "Oro antiguo", hex: "#704C04" },
      seal: { name: "Ciruela gala", hex: "#5B2B78" },
      detail: { name: "Destello dorado", hex: "#D99D1E" },
    },
    stampStyle: "spark",
    motifs: [
      "Reloj a medianoche",
      "Copas de brindis",
      "Destellos dorados",
      "Confeti nocturno",
    ],
    variants: [
      {
        id: 0,
        name: "Champán y medianoche",
        composition: "corners",
        paper: "#FAF7EE",
        paperAlt: "#F4E9CC",
        ribbon: "#232B66",
        ribbonAlt: "#704C04",
        seal: "#232B66",
        sealInk: "#FFFEFC",
        detail: "#D99D1E",
        pattern: "midnight-stars",
      },
      {
        id: 1,
        name: "Índigo estelar",
        composition: "top-band",
        paper: "#F3F4FB",
        paperAlt: "#E5E8FA",
        ribbon: "#5B2B78",
        ribbonAlt: "#232B66",
        seal: "#5B2B78",
        sealInk: "#FFFEFC",
        detail: "#D99D1E",
        pattern: "spark-confetti",
      },
      {
        id: 2,
        name: "Brindis dorado",
        composition: "diagonal",
        paper: "#F7F3FB",
        paperAlt: "#ECE2F8",
        ribbon: "#704C04",
        ribbonAlt: "#5B2B78",
        seal: "#704C04",
        sealInk: "#FFFEFC",
        detail: "#D99D1E",
        pattern: "champagne-stripes",
      },
    ],
    phrases: {
      detailKickerOpen: "Alistando los buenos deseos de año nuevo",
      detailKickerDrawn: "Cada papelito de Año Nuevo ya está sellado",
      detailKickerClosed: "Un recuerdo de inicio de año",
      revealClosedLead:
        "Brindá y desatá el listón para ver a quién empezás el año chineando.",
      revealActionCta: "Abrir mi papelito",
      revealOpenLead:
        "Arranquemos el año con un detalle bien pensado para esta persona.",
      personalClosedLead:
        "Tu papelito de Año Nuevo ya viene con brindis incluido.",
      personalOpenLead:
        "Acá quedó guardado tu secreto para celebrar el año nuevo.",
      joinLead:
        "Te invitaron a empezar el año con este intercambio.",
    },
  },
};

export const BASE_THEME_KEYS = [
  "navidad",
  "amistad",
  "cumpleanos",
  "general",
] as const satisfies readonly ThemeKey[];

export const EXTRA_THEME_KEYS = [
  "dia_madre",
  "fiestas_patrias",
  "oficina",
  "ano_nuevo",
] as const satisfies readonly ThemeKey[];

const BASE_THEME_SET = new Set<string>(BASE_THEME_KEYS);
const EXTRA_THEME_SET = new Set<string>(EXTRA_THEME_KEYS);

export const THEME_KEYS = Object.keys(THEME_CONFIG) as ThemeKey[];

export function isThemeKey(value: unknown): value is ThemeKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(THEME_CONFIG, value);
}

export function isBaseThemeKey(value: unknown): value is ThemeKey {
  return typeof value === "string" && BASE_THEME_SET.has(value);
}

export function isExtraThemeKey(value: unknown): value is ThemeKey {
  return typeof value === "string" && EXTRA_THEME_SET.has(value);
}

export function availableThemeKeys(extraThemesEnabled: boolean): readonly ThemeKey[] {
  return extraThemesEnabled ? THEME_KEYS : BASE_THEME_KEYS;
}

export function isAllowedThemeKey(
  value: unknown,
  extraThemesEnabled: boolean
): value is ThemeKey {
  if (!isThemeKey(value)) return false;
  return extraThemesEnabled ? true : isBaseThemeKey(value);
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
