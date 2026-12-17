import assert from "node:assert/strict";
import { register } from "node:module";
register("./ts-loader.mjs", import.meta.url);
const {
  isCalendarDate,
  costaRicaDate,
  addCalendarDays,
  suggestedEventDates,
  validateExchangeDraft,
} = await import("../src/lib/event-dates.ts");
const {
  inferThemeFromDate,
  resolveExchangeTheme,
  THEME_CONFIG,
  THEME_KEYS,
  isThemeKey,
  getThemeMeta,
  getThemeVariant,
  themeVariantForId,
  themeClassNames,
} = await import("../src/lib/theme.ts");
const {
  availableThemeKeys,
  areExtraThemesEnabled,
  isAllowedThemeKey,
} = await import("../src/lib/themes/index.ts");
const { callServerAction, callServerRead } = await import("../src/lib/client-actions.ts");

assert.equal(isCalendarDate("2028-02-29"), true);
for (const date of [
  "2027-02-29",
  "2026-02-30",
  "2026-13-01",
  "2026-2-01",
  "",
  "not-a-date",
])
  assert.equal(isCalendarDate(date), false, date);
assert.equal(costaRicaDate(new Date("2027-01-01T05:59:59Z")), "2026-12-31");
assert.equal(costaRicaDate(new Date("2027-01-01T06:00:00Z")), "2027-01-01");
assert.equal(addCalendarDays("2028-03-01", -1), "2028-02-29");
assert.equal(addCalendarDays("2026-12-31", 14), "2027-01-14");
assert.equal(addCalendarDays("", -7), "");
for (const today of [
  "2026-10-17",
  "2027-02-13",
  "2027-02-14",
  "2027-02-15",
  "2027-12-24",
  "2027-12-25",
  "2027-12-31",
  "2028-02-29",
]) {
  const dates = suggestedEventDates(today);
  assert.ok(dates.registrationDeadline >= today);
  assert.ok(dates.eventDate >= dates.registrationDeadline);
  assert.ok(isCalendarDate(dates.eventDate));
}
assert.equal(suggestedEventDates("2029-10-17").eventDate, "2029-12-24");
assert.equal(suggestedEventDates("2029-12-25").eventDate, "2030-01-08");
assert.equal(inferThemeFromDate("2032-12-01").theme, "navidad");
assert.equal(inferThemeFromDate("2032-02-01").theme, "amistad");
assert.equal(inferThemeFromDate("2032-02-30").theme, "general");
assert.equal(resolveExchangeTheme("2032-12-01", "cumpleanos"), "cumpleanos");
const draft = {
  name: "En familia",
  eventDate: "2027-12-24",
  registrationDeadline: "2027-12-17",
  budgetAmount: 15000,
};
assert.deepEqual(validateExchangeDraft(draft, "2027-10-01"), {});
assert.ok(validateExchangeDraft({ ...draft, name: " " }).name);
assert.ok(validateExchangeDraft({ ...draft, budgetAmount: NaN }).budgetAmount);
assert.ok(
  validateExchangeDraft({ ...draft, registrationDeadline: "2027-12-25" })
    .registrationDeadline,
);
assert.ok(validateExchangeDraft(draft, "2028-01-01").eventDate);
console.log(
  "PASS fechas: calendario real, años futuros, cambio de año, zona horaria CR, tema manual y validación",
);

const descriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
let calls = 0;
try {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { onLine: false },
  });
  const offline = await callServerAction(async () => {
    calls++;
    return { success: true };
  });
  assert.equal(offline.success, false);
  assert.equal(calls, 0);
  assert.match(offline.error, /no se envió/);
  const offlineRead = await callServerRead(async () => { calls++; return { success: true }; });
  assert.equal(calls, 0);
  assert.match(offlineRead.error, /cargar tus intercambios/);
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { onLine: true },
  });
  const unknown = await callServerAction(async () => {
    calls++;
    throw new Error("Network interrupted");
  });
  assert.equal(unknown.success, false);
  assert.equal(calls, 1);
  assert.match(unknown.error, /antes de repetirlo/);
  const readFailure = await callServerRead(async () => { throw new Error('Connection lost'); });
  assert.match(readFailure.error, /cargar tus intercambios/);
  assert.doesNotMatch(readFailure.error, /confirmar el cambio|repetirlo/);
  assert.deepEqual(
    await callServerAction(async () => ({ success: true, data: 42 })),
    { success: true, data: 42 },
  );
} finally {
  if (descriptor) Object.defineProperty(globalThis, "navigator", descriptor);
  else delete globalThis.navigator;
}
console.log(
  "PASS conexión: offline no envía, excepción no reintenta una mutación y éxito conserva la respuesta",
);

// Where a new wish goes: every eligible group starts chosen; later changes never add one unseen.
const dest = await import("../src/lib/wish-destinations.ts");
const destGroup = (id, name, extra = {}) => ({ id, name, status: "inscripcion_abierta", currentUserMemberStatus: "approved", settings: { ideas: true, ideasPublic: false, ideasNote: "" }, ...extra });
const futbol = destGroup("g-futbol", "Fútbol ficticio");
const oficina = destGroup("g-oficina", "Oficina ficticia");
const soporte = destGroup("g-soporte", "Soporte ficticio", { status: "sorteado", settings: { ideas: true, ideasPublic: true, ideasNote: "" } });
const cerrado = destGroup("g-cerrado", "Cerrado ficticio", { status: "finalizado" });
const sinIdeas = destGroup("g-sin-ideas", "Sin ideas ficticio", { settings: { ideas: false, ideasPublic: false, ideasNote: "el chat" } });
const enEspera = destGroup("g-espera", "En espera ficticio", { currentUserMemberStatus: "pending" });
const all = [futbol, oficina, soporte, cerrado, sinIdeas, enEspera];
assert.deepEqual(dest.eligibleDestinations(all).map((g) => g.id), ["g-futbol", "g-oficina", "g-soporte"]);
assert.match(dest.notAccepting(cerrado), /cerró/);
assert.match(dest.notAccepting(sinIdeas), /el chat/);
assert.match(dest.notAccepting(enEspera), /aprobaron/);
const choice = dest.initialChoice(dest.eligibleDestinations(all));
assert.deepEqual(dest.chosenDestinations(dest.eligibleDestinations(all), choice).map((g) => g.id), ["g-futbol", "g-oficina", "g-soporte"]);
// A group approved later shows up unticked; one that turns ideas off drops out of what is saved.
const nuevo = destGroup("g-nuevo", "Nuevo ficticio");
const later = [futbol, { ...oficina, settings: { ideas: false, ideasPublic: false, ideasNote: "" } }, soporte, nuevo];
assert.deepEqual(dest.eligibleDestinations(later).map((g) => g.id), ["g-futbol", "g-soporte", "g-nuevo"]);
assert.deepEqual(dest.chosenDestinations(dest.eligibleDestinations(later), choice).map((g) => g.id), ["g-futbol", "g-soporte"]);
// Texts before saving.
const three = [futbol, oficina, soporte];
assert.equal(dest.destinationSummary(three, three), "Se compartirá en tus 3 intercambios disponibles. Podés quitar los que querás aquí.");
assert.equal(dest.destinationSummary([futbol, soporte], three), "Se compartirá en 2 de tus 3 intercambios disponibles. Podés cambiarlos aquí.");
assert.equal(dest.destinationSummary([futbol], [futbol]), "Se compartirá en Fútbol ficticio.");
assert.equal(dest.destinationSummary([], three), "No se compartirá en ningún intercambio: quedará solo en Mis deseos.");
assert.equal(dest.destinationSummary([], []), "Por ahora no tenés intercambios que acepten ideas: se guardará solo en Mis deseos.");
assert.equal(dest.publicNotice(three), "En Soporte ficticio la ve todo el grupo.");
assert.equal(dest.publicNotice([futbol, oficina]), null);
assert.equal(dest.saveLabel(0), "Guardar solo en Mis deseos");
assert.equal(dest.saveLabel(1), "Guardar y compartir");
assert.equal(dest.saveLabel(3), "Guardar y compartir en 3 intercambios");
assert.equal(dest.namesList(["A", "B", "C"]), "A, B y C");
// One group at a time; a failure or a lost answer leaves only that group pending; repeated ids go once.
const shareCalls = [];
const outcome = await dest.shareInEach(["g-futbol", "g-oficina", "g-soporte", "g-futbol"], async (id) => {
  shareCalls.push(id);
  if (id === "g-oficina") return { success: false, error: "Sin conexión ficticia." };
  if (id === "g-soporte") throw new Error("respuesta perdida");
  return { success: true };
});
assert.deepEqual(shareCalls, ["g-futbol", "g-oficina", "g-soporte"]);
assert.deepEqual(outcome, { shared: ["g-futbol"], failed: [{ exchangeId: "g-oficina", error: "Sin conexión ficticia." }, { exchangeId: "g-soporte", error: "Se perdió la conexión." }] });
console.log("PASS destinos de un deseo nuevo: elegibles marcados, ninguno agregado sin verse, avisos, botón y reparto por grupo con pendientes");

// --- Deterministic theme variants, modular catalog & WCAG contrast ---
function hexLum(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map((p) => {
    const v = parseInt(p, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function hexContrast(a, b) {
  const l1 = hexLum(a);
  const l2 = hexLum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

assert.equal(themeVariantForId(undefined), 0);
assert.equal(themeVariantForId(null), 0);
assert.equal(themeVariantForId(""), 0);
assert.equal(themeVariantForId("exc-navidad-2026"), themeVariantForId("exc-navidad-2026"));

const probeIds = Array.from({ length: 24 }, (_, idx) => `exc-grupo-${idx + 1}`);
const seenVariants = new Set(probeIds.map((id) => themeVariantForId(id)));
assert.deepEqual([...seenVariants].sort(), [0, 1, 2], "FNV-1a debe repartir en las 3 variantes");
assert.equal(
  themeClassNames("navidad", "exc-navidad-2026"),
  `occasion-navidad theme-variant-${themeVariantForId("exc-navidad-2026")}`,
);
assert.equal(isThemeKey("inexistente"), false);
assert.equal(getThemeMeta("inexistente").key, "general");

for (const key of THEME_KEYS) {
  const meta = THEME_CONFIG[key];
  assert.ok(isThemeKey(key));
  assert.ok(meta.motifs.length >= 4, `${key} debe tener al menos 4 motivos`);
  assert.equal(meta.variants.length, 3, `${key} debe tener 3 variantes`);
  assert.equal(new Set(meta.variants.map((v) => v.name)).size, 3, `${key} variantes con nombre propio`);
  for (const colorKey of ["paper", "accent", "ribbon", "seal", "detail"]) {
    assert.ok(meta.palette[colorKey].name.trim().length > 0, `${key}.palette.${colorKey}.name`);
    assert.match(meta.palette[colorKey].hex, /^#[0-9A-Fa-f]{6}$/);
  }
  for (const phrase of Object.values(meta.phrases)) {
    assert.ok(phrase.trim().length > 0, `${key} frases no vacías`);
  }
  assert.ok(hexContrast("#46245D", meta.palette.paper.hex) >= 4.5, `${key} tinta #46245D sobre paper`);
  assert.ok(hexContrast(meta.palette.accent.hex, meta.palette.paper.hex) >= 4.5, `${key} accent sobre paper`);
  assert.ok(hexContrast(meta.badgeText, meta.badgeBg) >= 4.5, `${key} badgeText sobre badgeBg`);
  for (const variantSpec of meta.variants) {
    assert.ok(hexContrast("#46245D", variantSpec.paper) >= 4.5, `${key} v${variantSpec.id} ink sobre paper`);
    assert.ok(hexContrast(variantSpec.sealInk, variantSpec.seal) >= 4.5, `${key} v${variantSpec.id} seal contrast`);
    assert.ok(hexContrast("#FFFEFC", variantSpec.ribbon) >= 4.5, `${key} v${variantSpec.id} ribbon contrast`);
  }
  assert.equal(getThemeVariant(key, "exc-navidad-2026").id, themeVariantForId("exc-navidad-2026"));
}
assert.equal(THEME_KEYS.length, 8, "Deben existir los 8 temas activos en catálogo");

// Reglas por defecto (interruptor apagado): no sugiere temas nuevos y limita selector a 4
const prevExtraFlag = process.env.PAPELITO_EXTRA_THEMES;
delete process.env.PAPELITO_EXTRA_THEMES;
assert.equal(areExtraThemesEnabled(), false, "PAPELITO_EXTRA_THEMES debe estar apagado por defecto");
assert.deepEqual(availableThemeKeys(false), ["navidad", "amistad", "cumpleanos", "general"]);
assert.equal(isAllowedThemeKey("navidad", false), true);
assert.equal(isAllowedThemeKey("ano_nuevo", false), false);
assert.equal(inferThemeFromDate("2032-11-20").theme, "navidad");
assert.equal(inferThemeFromDate("2032-12-25").theme, "navidad");
assert.equal(inferThemeFromDate("2032-12-26").theme, "navidad");
assert.equal(inferThemeFromDate("2032-12-31").theme, "navidad");
assert.equal(inferThemeFromDate("2033-01-03").theme, "general");
assert.equal(inferThemeFromDate("2032-02-14").theme, "amistad");
assert.equal(inferThemeFromDate("2032-08-15").theme, "general");
assert.equal(inferThemeFromDate("2032-09-15").theme, "general");

// Cuando PAPELITO_EXTRA_THEMES=1 (o extraThemesEnabled: true), sugiere y habilita los 8 temas
process.env.PAPELITO_EXTRA_THEMES = "1";
assert.equal(areExtraThemesEnabled(), true, "PAPELITO_EXTRA_THEMES=1 debe activar temas nuevos");
assert.equal(availableThemeKeys(true).length, 8);
assert.equal(isAllowedThemeKey("ano_nuevo", true), true);
assert.equal(inferThemeFromDate("2032-11-20", { extraThemesEnabled: true }).theme, "navidad");
assert.equal(inferThemeFromDate("2032-12-25", { extraThemesEnabled: true }).theme, "navidad");
assert.equal(inferThemeFromDate("2032-12-26", { extraThemesEnabled: true }).theme, "ano_nuevo");
assert.equal(inferThemeFromDate("2033-01-10", { extraThemesEnabled: true }).theme, "ano_nuevo");
assert.equal(inferThemeFromDate("2033-01-11", { extraThemesEnabled: true }).theme, "general");
assert.equal(inferThemeFromDate("2032-08-15", { extraThemesEnabled: true }).theme, "dia_madre");
assert.equal(inferThemeFromDate("2032-08-16", { extraThemesEnabled: true }).theme, "general");
assert.equal(inferThemeFromDate("2032-09-10", { extraThemesEnabled: true }).theme, "fiestas_patrias");
assert.equal(inferThemeFromDate("2032-09-15", { extraThemesEnabled: true }).theme, "fiestas_patrias");
assert.equal(inferThemeFromDate("2032-09-17", { extraThemesEnabled: true }).theme, "general");

// Un intercambio guardado con tema nuevo sigue resolviéndose visualmente aun con flag apagado
delete process.env.PAPELITO_EXTRA_THEMES;
assert.equal(resolveExchangeTheme("2027-01-03", "ano_nuevo"), "ano_nuevo");
assert.equal(resolveExchangeTheme("2026-08-15", "dia_madre"), "dia_madre");

if (prevExtraFlag === undefined) delete process.env.PAPELITO_EXTRA_THEMES;
else process.env.PAPELITO_EXTRA_THEMES = prevExtraFlag;

console.log(`PASS temas visuales: ${THEME_KEYS.length} temas x 3 variantes estables, paleta nombrada, interruptor PAPELITO_EXTRA_THEMES y contraste >= 4.5:1`);

