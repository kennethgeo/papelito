
/**
 * Browser history for the in-app views, so Android's back gesture and reloads
 * keep the person where they were. URLs only carry the view name, the
 * exchange id (useless without membership) and, in administration, the open
 * section; never assignments, names or wishes. Other parameters (such as
 * ?mode=demo) are preserved.
 */
export type AppView =
  | "intercambios_lista"
  | "intercambio_crear"
  | "intercambio_detalle"
  | "intercambio_administrar"
  | "intercambio_deseo"
  | "asignacion_revelar"
  | "deseos_lista"
  | "cuenta_perfil";

/** Sections of «Administrar intercambio»; none means its short menu. */
export type AdminSection = "datos" | "personas" | "sorteo" | "funciones" | "edicion" | "cierre";
export const ADMIN_SECTIONS: readonly AdminSection[] = ["datos", "personas", "sorteo", "funciones", "edicion", "cierre"];

const SLUGS: Record<AppView, string> = {
  intercambios_lista: "",
  intercambio_crear: "crear",
  intercambio_detalle: "intercambio",
  intercambio_administrar: "administrar",
  intercambio_deseo: "agregar-deseo",
  asignacion_revelar: "papelito",
  deseos_lista: "deseos",
  cuenta_perfil: "cuenta",
};
const VIEWS = Object.fromEntries(Object.entries(SLUGS).filter(([, slug]) => slug).map(([view, slug]) => [slug, view])) as Record<string, AppView>;
const EXCHANGE_ID = /^[A-Za-z0-9-]{1,64}$/;
const NEEDS_EXCHANGE = new Set<AppView>(["intercambio_detalle", "intercambio_administrar", "intercambio_deseo", "asignacion_revelar"]);

export const VIEW_TITLES: Record<AppView, string> = {
  intercambios_lista: "Mis intercambios",
  intercambio_crear: "Crear intercambio",
  intercambio_detalle: "Intercambio",
  intercambio_administrar: "Administrar intercambio",
  intercambio_deseo: "Agregar un deseo",
  asignacion_revelar: "Mi papelito",
  deseos_lista: "Mis deseos",
  cuenta_perfil: "Mi cuenta",
};

function sectionFrom(params: URLSearchParams): AdminSection | null {
  const raw = params.get("seccion");
  return raw && (ADMIN_SECTIONS as readonly string[]).includes(raw) ? (raw as AdminSection) : null;
}

export function readViewFromUrl(search: string): { view: AppView; exchangeId: string | null; section: AdminSection | null } {
  const params = new URLSearchParams(search);
  const raw = params.get("intercambio");
  const exchangeId = raw && EXCHANGE_ID.test(raw) ? raw : null;
  const view = VIEWS[params.get("vista") ?? ""] ?? (exchangeId ? "intercambio_detalle" : "intercambios_lista");
  if (NEEDS_EXCHANGE.has(view) && !exchangeId) return { view: "intercambios_lista", exchangeId: null, section: null };
  return {
    view,
    exchangeId: NEEDS_EXCHANGE.has(view) ? exchangeId : null,
    section: view === "intercambio_administrar" ? sectionFrom(params) : null,
  };
}

function urlFor(view: AppView, exchangeId: string | null, section: AdminSection | null = null) {
  const url = new URL(window.location.href);
  url.searchParams.delete("vista");
  url.searchParams.delete("intercambio");
  url.searchParams.delete("seccion");
  if (SLUGS[view]) url.searchParams.set("vista", SLUGS[view]);
  if (NEEDS_EXCHANGE.has(view) && exchangeId) url.searchParams.set("intercambio", exchangeId);
  if (view === "intercambio_administrar" && section) url.searchParams.set("seccion", section);
  return `${url.pathname}${url.search}${url.hash}`;
}

function depth(): number {
  const value = (window.history.state as { papelitoDepth?: unknown } | null)?.papelitoDepth;
  return typeof value === "number" ? value : 0;
}

/** Event fired after the app changes the URL itself (pushState does not fire popstate). */
export const NAVIGATION_EVENT = "papelito:navigate";
function announce() {
  window.dispatchEvent(new Event(NAVIGATION_EVENT));
}

/**
 * Records a new view as a history entry (no-op if it is already current).
 * `fromMenu` marks an administration section opened from its own menu, so
 * «Volver al menú» can step back instead of stacking entries.
 */
export function pushView(view: AppView, exchangeId: string | null = null, section: AdminSection | null = null, fromMenu = false) {
  if (typeof window === "undefined") return;
  const next = urlFor(view, exchangeId, section);
  if (next === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
  window.history.pushState({ papelitoDepth: depth() + 1, ...(fromMenu ? { papelitoFromMenu: true } : {}) }, "", next);
  announce();
}

/** Normalizes the current entry (first load) without adding history. */
export function replaceView(view: AppView, exchangeId: string | null = null, section: AdminSection | null = null) {
  if (typeof window === "undefined") return;
  const next = urlFor(view, exchangeId, section);
  // Reloading the same entry keeps its «opened from the menu» mark, so «Volver al menú» still steps back.
  const same = next === `${window.location.pathname}${window.location.search}${window.location.hash}`;
  window.history.replaceState({ papelitoDepth: depth(), ...(same && openedFromMenu() ? { papelitoFromMenu: true } : {}) }, "", next);
  announce();
}

/** True when the current entry is an administration section opened from its menu. */
export function openedFromMenu(): boolean {
  return (window.history.state as { papelitoFromMenu?: unknown } | null)?.papelitoFromMenu === true;
}

/**
 * «Volver»: return to the previous in-app entry when there is one; otherwise
 * go to the fallback view replacing the current entry (no loop of entries).
 */
export function goBackOr(fallback: () => void) {
  if (typeof window !== "undefined" && depth() > 0) window.history.back();
  else fallback();
}

/**
 * `?abrir=<section>` reopens a section after re-authentication. Returns true
 * once for the matching section and removes the parameter from the URL.
 */
export function consumeOpenSection(section: string): boolean {
  if (typeof window === "undefined") return false;
  const url = new URL(window.location.href);
  if (url.searchParams.get("abrir") !== section) return false;
  url.searchParams.delete("abrir");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  return true;
}
