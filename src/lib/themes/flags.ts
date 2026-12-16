export const EXTRA_THEME_DISABLED_MESSAGE =
  "Ese tema todavía no está habilitado en este entorno. Elegí Navidad, Amistad, Cumpleaños o General.";

/**
 * Gates newly added Costa Rica themes (dia_madre, fiestas_patrias, oficina, ano_nuevo)
 * behind PAPELITO_EXTRA_THEMES=1 (off by default) so deploying before applying
 * neon/migrations/20261216_exchange_themes.sql never triggers Postgres CHECK errors.
 */
export function areExtraThemesEnabled(): boolean {
  const raw =
    typeof process !== "undefined"
      ? process.env?.PAPELITO_EXTRA_THEMES
      : undefined;
  if (typeof raw !== "string") return false;
  const normalized = raw.trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}
