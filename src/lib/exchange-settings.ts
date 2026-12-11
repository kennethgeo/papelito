/**
 * What an exchange includes, chosen by its organizer. Shared by the server
 * (which enforces it) and the browser (which shows it). Every exchange that
 * existed before these settings behaves as «Completo».
 *
 * Turning a part off hides it; nothing is deleted. Turning it back on shows
 * again what people had shared.
 */
export type ExchangeLevel = 'solo_sorteo' | 'con_ideas' | 'completo' | 'a_medida';

export interface ExchangeParts {
  /** Gift ideas (with photos) shared for this exchange. */
  ideas: boolean;
  /** Everyone approved in the exchange sees everyone's ideas, not only the giver. */
  ideasPublic: boolean;
  /** The receiver's tastes and preferences on the papelito. */
  tastes: boolean;
  /** Anonymous messages between giver and receiver. */
  messages: boolean;
  /** Budget poll and «¿Nos vemos en la entrega?». */
  gathering: boolean;
}

export interface ExchangeSettings extends ExchangeParts {
  level: ExchangeLevel;
  /** Where ideas are shared when they are not shared in Papelito. */
  ideasNote: string;
  revision: number;
}

export const IDEAS_NOTE_MAX = 160;

export const LEVEL_PRESETS: Record<Exclude<ExchangeLevel, 'a_medida'>, Omit<ExchangeParts, 'ideasPublic'>> = {
  solo_sorteo: { ideas: false, tastes: false, messages: false, gathering: false },
  con_ideas: { ideas: true, tastes: true, messages: false, gathering: false },
  completo: { ideas: true, tastes: true, messages: true, gathering: true },
};

export const DEFAULT_EXCHANGE_SETTINGS: ExchangeSettings = {
  level: 'completo',
  ideas: true,
  ideasPublic: false,
  ideasNote: '',
  tastes: true,
  messages: true,
  gathering: true,
  revision: 0,
};

export const LEVELS: Array<{ key: ExchangeLevel; title: string; summary: string }> = [
  { key: 'solo_sorteo', title: 'Solo el sorteo', summary: 'Cada persona ve a quién le toca, el presupuesto y la fecha. Nada más.' },
  { key: 'con_ideas', title: 'Con ideas', summary: 'Suma ideas de regalo con fotos y los gustos de cada persona.' },
  { key: 'completo', title: 'Completo', summary: 'Todo: ideas, gustos, mensajes anónimos, encuesta de presupuesto y asistencia.' },
  { key: 'a_medida', title: 'A medida', summary: 'Elegís cada parte por separado.' },
];

export const PART_LABELS: Record<keyof Omit<ExchangeParts, 'ideasPublic'>, string> = {
  ideas: 'Ideas de regalo (con fotos)',
  tastes: 'Gustos y preferencias',
  messages: 'Mensajes anónimos',
  gathering: 'Encuesta de presupuesto y asistencia',
};

export const LEVEL_KEYS = LEVELS.map((level) => level.key);

/** Parts that follow from a level (a preset), or the custom choice for «A medida». */
export function resolveParts(level: ExchangeLevel, custom: Omit<ExchangeParts, 'ideasPublic'>) {
  return level === 'a_medida' ? custom : LEVEL_PRESETS[level];
}

/** The level whose preset matches these parts, or «A medida». */
export function levelFor(parts: Omit<ExchangeParts, 'ideasPublic'>): ExchangeLevel {
  for (const [key, preset] of Object.entries(LEVEL_PRESETS) as Array<[Exclude<ExchangeLevel, 'a_medida'>, Omit<ExchangeParts, 'ideasPublic'>]>) {
    if (preset.ideas === parts.ideas && preset.tastes === parts.tastes && preset.messages === parts.messages && preset.gathering === parts.gathering) return key;
  }
  return 'a_medida';
}

export type SettingsInput = {
  level: ExchangeLevel;
  ideas: boolean;
  ideasPublic: boolean;
  ideasNote: string;
  tastes: boolean;
  messages: boolean;
  gathering: boolean;
  revision: number;
};

/** Validates what the browser sends. Throws a plain message for the person. */
export function parseSettingsInput(raw: unknown): SettingsInput {
  const value = raw as Partial<Record<keyof SettingsInput, unknown>> | null;
  const bools = ['ideas', 'ideasPublic', 'tastes', 'messages', 'gathering'] as const;
  if (!value || typeof value !== 'object' || !LEVEL_KEYS.includes(value.level as ExchangeLevel) || bools.some((key) => typeof value[key] !== 'boolean') ||
    typeof value.ideasNote !== 'string' || !Number.isInteger(value.revision) || (value.revision as number) < 0) {
    throw new Error('Revisá las opciones del intercambio e intentá de nuevo.');
  }
  const ideasNote = value.ideasNote.replace(/\s+/g, ' ').trim();
  if (ideasNote.length > IDEAS_NOTE_MAX) throw new Error(`Escribí dónde se comparten las ideas en ${IDEAS_NOTE_MAX} caracteres o menos.`);
  const level = value.level as ExchangeLevel;
  const parts = resolveParts(level, { ideas: value.ideas as boolean, tastes: value.tastes as boolean, messages: value.messages as boolean, gathering: value.gathering as boolean });
  return { level, ...parts, ideasPublic: value.ideasPublic as boolean, ideasNote, revision: value.revision as number };
}

/** Ends free text written by the organizer with a period unless it already closes a sentence. */
export function endSentence(text: string) {
  const trimmed = text.trim();
  return /[.!?…)»"]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** Where the gift ideas are shared when they are off in Papelito, as a full sentence. */
export function ideasElsewhere(note: string) {
  return `Las ideas de regalo se comparten fuera de Papelito: ${endSentence(note)}`;
}

/** One sentence per change, for the notice participants see after the draw. */
export function describeChanges(before: ExchangeSettings, after: Omit<ExchangeSettings, 'revision'>): string[] {
  const changes: string[] = [];
  const turned = (on: boolean, what: string) => changes.push(`${on ? 'Se activaron' : 'Se apagaron'} ${what}.`);
  if (before.ideas !== after.ideas) turned(after.ideas, 'las ideas de regalo en Papelito');
  if (after.ideas && before.ideasPublic !== after.ideasPublic) changes.push(after.ideasPublic ? 'Ahora todo el grupo ve las ideas de regalo.' : 'Las ideas de regalo vuelven a verse solo por quien regala.');
  if (!after.ideas && after.ideasNote && before.ideasNote !== after.ideasNote) changes.push(`Dónde se comparten las ideas: ${endSentence(after.ideasNote)}`);
  if (before.tastes !== after.tastes) turned(after.tastes, 'los gustos y preferencias en el papelito');
  if (before.messages !== after.messages) turned(after.messages, 'los mensajes anónimos');
  if (before.gathering !== after.gathering) turned(after.gathering, 'la encuesta de presupuesto y la asistencia');
  return changes;
}

/** What the exchange includes, in a sentence or two (the level name is shown apart). */
export function settingsSummary(settings: Omit<ExchangeSettings, 'revision'>) {
  const base = settings.level === 'a_medida'
    ? (() => {
        const on = (Object.keys(PART_LABELS) as Array<keyof typeof PART_LABELS>).filter((key) => settings[key]).map((key) => PART_LABELS[key].toLowerCase());
        return on.length ? `Incluye: ${on.join(', ')}.` : 'Cada persona ve a quién le toca, el presupuesto y la fecha.';
      })()
    : LEVELS.find((item) => item.key === settings.level)?.summary ?? '';
  if (!settings.ideas) return settings.ideasNote ? `${base} ${ideasElsewhere(settings.ideasNote)}` : `${base} Este intercambio no usa ideas de regalo en Papelito.`;
  return settings.ideasPublic ? `${base} Todo el grupo ve las ideas de regalo.` : base;
}
