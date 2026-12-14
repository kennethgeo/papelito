import 'server-only';
import { dbQuery, dbTransaction, type DbClient } from '@/lib/db/client';
import { PublicError } from '@/lib/data/errors';
import {
  DEFAULT_EXCHANGE_SETTINGS,
  LEVEL_PRESETS,
  describeChanges,
  parseSettingsInput,
  type ExchangeLevel,
  type ExchangeSettings,
} from '@/lib/exchange-settings';
import type { Currency } from '@/types';

export const IDEAS_OFF_MESSAGE = 'Quien organiza eligió que las ideas de regalo de este intercambio se compartan por otro lado.';

export type SettingsRow = {
  settings_level: ExchangeLevel;
  settings_ideas: boolean;
  settings_ideas_public: boolean;
  settings_ideas_note: string;
  settings_tastes: boolean;
  settings_messages: boolean;
  settings_gathering: boolean;
  settings_revision: number;
};

/**
 * Columns for a `LEFT JOIN exchange_settings <alias>`: an exchange without a
 * row reads as «Completo», exactly as before the settings existed.
 */
export function settingsColumns(alias = 's') {
  return `COALESCE(${alias}.level, 'completo') AS settings_level,
    COALESCE(${alias}.ideas_enabled, true) AS settings_ideas,
    COALESCE(${alias}.ideas_public, false) AS settings_ideas_public,
    COALESCE(${alias}.ideas_note, '') AS settings_ideas_note,
    COALESCE(${alias}.tastes_enabled, true) AS settings_tastes,
    COALESCE(${alias}.messages_enabled, true) AS settings_messages,
    COALESCE(${alias}.gathering_enabled, true) AS settings_gathering,
    COALESCE(${alias}.revision, 0) AS settings_revision`;
}

export function settingsFromRow(row: SettingsRow): ExchangeSettings {
  return {
    level: row.settings_level,
    ideas: row.settings_ideas,
    ideasPublic: row.settings_ideas_public,
    ideasNote: row.settings_ideas_note,
    tastes: row.settings_tastes,
    messages: row.settings_messages,
    gathering: row.settings_gathering,
    revision: row.settings_revision,
  };
}

export async function getExchangeSettings(exchangeId: string, client: DbClient = { query: dbQuery }): Promise<ExchangeSettings> {
  const res = await client.query<SettingsRow>(
    `SELECT ${settingsColumns('s')} FROM exchanges e LEFT JOIN exchange_settings s ON s.exchange_id = e.id WHERE e.id = $1`,
    [exchangeId],
  );
  return res.rows[0] ? settingsFromRow(res.rows[0]) : { ...DEFAULT_EXCHANGE_SETTINGS };
}

export const PART_OFF_MESSAGES = {
  ideas: IDEAS_OFF_MESSAGE,
  tastes: 'Quien organiza apagó los gustos y preferencias en este intercambio.',
  messages: 'Quien organiza apagó los mensajes anónimos en este intercambio.',
  gathering: 'Quien organiza apagó la encuesta de presupuesto y la asistencia en este intercambio.',
} as const;

export type ExchangePart = keyof typeof PART_OFF_MESSAGES;

/** Rejects a write to a part the organizer turned off. What is stored stays. */
export async function assertPartEnabled(exchangeId: string, part: ExchangePart, client: DbClient = { query: dbQuery }) {
  if (!(await getExchangeSettings(exchangeId, client))[part]) throw new PublicError(PART_OFF_MESSAGES[part]);
}

export async function assertIdeasEnabled(exchangeId: string, client: DbClient = { query: dbQuery }) {
  await assertPartEnabled(exchangeId, 'ideas', client);
}

/** Level chosen when the exchange is created (inside its creation transaction). */
export async function insertInitialSettings(client: DbClient, exchangeId: string, level: unknown) {
  if (level === undefined || level === null || level === 'completo') return;
  if (level !== 'solo_sorteo' && level !== 'con_ideas') throw new PublicError('Elegí cómo querés el intercambio: solo el sorteo, con ideas o completo.');
  const parts = LEVEL_PRESETS[level];
  await client.query(
    `INSERT INTO exchange_settings (exchange_id, level, ideas_enabled, tastes_enabled, messages_enabled, gathering_enabled)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [exchangeId, level, parts.ideas, parts.tastes, parts.messages, parts.gathering],
  );
}

/**
 * Only the organizer changes the settings, while the exchange is open or
 * drawn. Optimistic concurrency through `revision`, like the rules. A change
 * after the draw leaves a notice for the group until the next draw.
 */
export async function saveExchangeSettings(exchangeId: string, userId: string, raw: unknown) {
  let input;
  try { input = parseSettingsInput(raw); } catch (error) { throw new PublicError(error instanceof Error ? error.message : 'Revisá las opciones del intercambio.'); }
  return dbTransaction(async (client) => {
    await client.query('SELECT id FROM exchanges WHERE id = $1 FOR UPDATE', [exchangeId]);
    const access = await client.query<{ organizer_id: string; status: string }>(
      `SELECT e.organizer_id, e.status FROM exchanges e
       JOIN memberships m ON m.exchange_id = e.id AND m.user_id = $2 AND m.status = 'approved'
       WHERE e.id = $1`,
      [exchangeId, userId],
    );
    const exchange = access.rows[0];
    if (!exchange) throw new PublicError('Este intercambio no está disponible para tu cuenta.');
    if (exchange.organizer_id !== userId) throw new PublicError('Solo quien organiza puede cambiar cómo funciona el intercambio.');
    if (['finalizado', 'cancelado'].includes(exchange.status)) throw new PublicError('Este intercambio ya cerró; su configuración no cambia.');
    const before = await getExchangeSettings(exchangeId, client);
    if (before.revision !== input.revision) throw new PublicError('Alguien cambió la configuración mientras la editabas. Actualizá el intercambio y revisala de nuevo.');
    const next = { level: input.level, ideas: input.ideas, ideasPublic: input.ideasPublic, ideasNote: input.ideasNote, tastes: input.tastes, messages: input.messages, gathering: input.gathering };
    const changes = describeChanges(before, next);
    const notice = exchange.status === 'sorteado' && changes.length ? `Quien organiza cambió el intercambio. ${changes.join(' ')}`.slice(0, 600) : null;
    await client.query(
      `INSERT INTO exchange_settings (exchange_id, level, ideas_enabled, ideas_public, ideas_note, tastes_enabled, messages_enabled, gathering_enabled, revision, change_notice, change_notice_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CASE WHEN $10::text IS NULL THEN NULL ELSE now() END)
       ON CONFLICT (exchange_id) DO UPDATE SET
         level = EXCLUDED.level, ideas_enabled = EXCLUDED.ideas_enabled, ideas_public = EXCLUDED.ideas_public,
         ideas_note = EXCLUDED.ideas_note, tastes_enabled = EXCLUDED.tastes_enabled, messages_enabled = EXCLUDED.messages_enabled,
         gathering_enabled = EXCLUDED.gathering_enabled, revision = EXCLUDED.revision,
         change_notice = COALESCE(EXCLUDED.change_notice, exchange_settings.change_notice),
         change_notice_at = COALESCE(EXCLUDED.change_notice_at, exchange_settings.change_notice_at),
         updated_at = now()`,
      [exchangeId, next.level, next.ideas, next.ideasPublic, next.ideasNote, next.tastes, next.messages, next.gathering, before.revision + 1, notice],
    );
    return { revision: before.revision + 1, notice };
  });
}

/** SQL for the latest notice, cleared by a subsequent draw. */
export function settingsNoticeColumn(settingsAlias = 's', exchangeAlias = 'e') {
  return `CASE WHEN ${settingsAlias}.change_notice_at IS NOT NULL AND (${exchangeAlias}.current_draw_version = 0 OR ${settingsAlias}.change_notice_at > (
      SELECT dv.created_at FROM draw_versions dv
      WHERE dv.exchange_id = ${exchangeAlias}.id AND dv.version_number = ${exchangeAlias}.current_draw_version))
    THEN ${settingsAlias}.change_notice END`;
}

export type GroupIdea = {
  id: string;
  title: string;
  description: string;
  url: string;
  approximatePrice?: number;
  currency: Currency;
  priority: 'alta' | 'media' | 'baja';
  hasPhoto: boolean;
};
export type GroupIdeas = Array<{ userId: string; alias: string; ideas: GroupIdea[] }>;

/**
 * Everyone's ideas, for exchanges whose organizer made them visible to the
 * whole group. Only approved members see them, only approved members' ideas
 * are listed, and nobody's purchase marks are included.
 */
export async function getGroupIdeas(exchangeId: string, userId: string): Promise<GroupIdeas> {
  const access = await dbQuery<{ status: string }>(
    `SELECT e.status FROM exchanges e JOIN memberships m ON m.exchange_id = e.id AND m.user_id = $2 AND m.status = 'approved' WHERE e.id = $1`,
    [exchangeId, userId],
  );
  if (!access.rows[0]) throw new PublicError('Este intercambio no está disponible para tu cuenta.');
  if (['finalizado', 'cancelado'].includes(access.rows[0].status)) throw new PublicError('Este intercambio ya cerró.');
  const settings = await getExchangeSettings(exchangeId);
  if (!settings.ideas || !settings.ideasPublic) throw new PublicError('En este intercambio, las ideas de regalo las ve solo quien regala.');
  const res = await dbQuery<{
    user_id: string; alias: string; id: string; title: string; description: string | null; url: string | null;
    approximate_price: string | null; currency: Currency; priority: 'alta' | 'media' | 'baja'; has_photo: boolean;
  }>(
    `SELECT m.user_id, p.alias, w.id, w.title, w.description, w.url, w.approximate_price::text, w.currency, w.priority,
            EXISTS(SELECT 1 FROM wish_photos f WHERE f.wish_id = w.id) AS has_photo
     FROM memberships m
     JOIN profiles p ON p.user_id = m.user_id
     JOIN wish_selections ws ON ws.exchange_id = m.exchange_id AND ws.user_id = m.user_id
     JOIN wishes w ON w.id = ws.wish_id AND w.user_id = m.user_id
     WHERE m.exchange_id = $1 AND m.status = 'approved'
     ORDER BY p.alias, m.user_id, w.created_at DESC
     LIMIT 2000`,
    [exchangeId],
  );
  const people = new Map<string, { userId: string; alias: string; ideas: GroupIdea[] }>();
  for (const row of res.rows) {
    const person = people.get(row.user_id) ?? { userId: row.user_id, alias: row.alias, ideas: [] };
    person.ideas.push({
      id: row.id,
      title: row.title,
      description: row.description || '',
      url: row.url || '',
      approximatePrice: row.approximate_price ? Number(row.approximate_price) : undefined,
      currency: row.currency,
      priority: row.priority,
      hasPhoto: row.has_photo,
    });
    people.set(row.user_id, person);
  }
  return [...people.values()];
}
