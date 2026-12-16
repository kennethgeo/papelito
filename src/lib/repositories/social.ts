import 'server-only';
import { PublicError } from '@/lib/data/errors';
import { dbQuery, dbTransaction } from '@/lib/db/client';
import { parseGiftPreferences } from '@/lib/gift-preferences';
import { toIsoTimestamp } from '@/lib/date/timestamps';
import { assertPartEnabled } from './exchange-settings';

export async function getGiftPreferences(userId: string) {
  const res = await dbQuery<{ gift_preferences: Record<string, string> }>('SELECT gift_preferences FROM profiles WHERE user_id = $1', [userId]);
  return res.rows[0]?.gift_preferences ?? {};
}
export async function saveGiftPreferences(userId: string, value: unknown) {
  const preferences = parseGiftPreferences(value);
  await dbQuery('UPDATE profiles SET gift_preferences = $2::jsonb, updated_at = now() WHERE user_id = $1', [userId, JSON.stringify(preferences)]);
  return preferences;
}

// This query deliberately never returns the giver identity in the receiver's inbox.
// With messages turned off by the organizer there are no threads; the messages stay stored.
const THREADS_SQL = `SELECT a.id, (a.giver_id = $2) AS am_giver
  FROM assignments a JOIN exchanges e ON e.id = a.exchange_id
  LEFT JOIN exchange_settings s ON s.exchange_id = e.id
  JOIN draw_versions dv ON dv.id = a.draw_version_id
  JOIN memberships me ON me.exchange_id = e.id AND me.user_id = $2 AND me.status = 'approved'
  JOIN memberships mg ON mg.exchange_id = e.id AND mg.user_id = a.giver_id AND mg.status = 'approved'
  JOIN memberships mr ON mr.exchange_id = e.id AND mr.user_id = a.receiver_id AND mr.status = 'approved'
  WHERE e.id = $1 AND e.status = 'sorteado' AND dv.version_number = e.current_draw_version
    AND COALESCE(s.messages_enabled, true)
    AND (a.giver_id = $2 OR a.receiver_id = $2)`;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AnonymousThread {
  id: string;
  direction: 'giving' | 'receiving';
  messages: Array<{ id: string; body: string; mine: boolean; createdAt: string }>;
}
export async function getAnonymousThreads(exchangeId: string, userId: string): Promise<AnonymousThread[]> {
  if (!UUID_REGEX.test(exchangeId)) return [];
  const threads = await dbQuery<{ id: string; am_giver: boolean }>(THREADS_SQL, [exchangeId, userId]);
  const result: AnonymousThread[] = [];
  for (const thread of threads.rows) {
    const messages = await dbQuery<{ id: string; body: string; from_giver: boolean; created_at: string }>(
      'SELECT id, body, from_giver, created_at::text FROM anonymous_messages WHERE assignment_id = $1 ORDER BY created_at, id LIMIT 200', [thread.id]);
    result.push({ id: thread.id, direction: thread.am_giver ? 'giving' : 'receiving', messages: messages.rows.map(m => ({
      id: m.id, body: m.body, mine: m.from_giver === thread.am_giver, createdAt: toIsoTimestamp(m.created_at) ?? '',
    })) });
  }
  return result;
}
export async function sendAnonymousMessage(exchangeId: string, threadId: string, userId: string, raw: unknown) {
  if (typeof raw !== 'string' || raw.includes('\0') || !raw.trim() || raw.trim().length > 1000) throw new PublicError('Escribí un mensaje de 1 a 1000 caracteres.');
  if (!UUID_REGEX.test(exchangeId) || !UUID_REGEX.test(threadId)) throw new PublicError('Esta conversación no está disponible. Actualizá el intercambio.');
  const trimmed = raw.trim();
  return dbTransaction(async client => {
    // Serialize with draw/close operations so an old thread cannot receive a late message.
    await client.query('SELECT id FROM exchanges WHERE id = $1 FOR UPDATE', [exchangeId]);
    await assertPartEnabled(exchangeId, 'messages', client);
    const threads = await client.query<{ id: string; am_giver: boolean }>(THREADS_SQL, [exchangeId, userId]);
    const thread = threads.rows.find(t => t.id === threadId);
    if (!thread) throw new PublicError('Esta conversación no está disponible. Actualizá el intercambio.');
    const recipient = await client.query<{ user_id: string }>(`SELECT CASE WHEN $2 THEN receiver_id ELSE giver_id END AS user_id FROM assignments WHERE id = $1`, [thread.id, thread.am_giver]);
    const latest = await client.query<{ id: string; body: string }>(
      `SELECT id, body FROM anonymous_messages
       WHERE assignment_id = $1 AND from_giver = $2 AND created_at > now() - interval '10 seconds'
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [thread.id, thread.am_giver],
    );
    if (latest.rows[0]) {
      if (latest.rows[0].body === trimmed) {
        return { messageId: latest.rows[0].id, recipientId: recipient.rows[0].user_id, deduplicated: true };
      }
      throw new PublicError('Esperá unos segundos antes de enviar otro mensaje.');
    }
    const limits = await client.query<{ total: string }>(
      'SELECT count(*)::text AS total FROM anonymous_messages WHERE assignment_id = $1',
      [thread.id],
    );
    if (Number(limits.rows[0].total) >= 200) throw new PublicError('Esta conversación alcanzó su límite de 200 mensajes.');
    const inserted = await client.query<{ id: string }>('INSERT INTO anonymous_messages (assignment_id, from_giver, body) VALUES ($1, $2, $3) RETURNING id', [thread.id, thread.am_giver, trimmed]);
    // Recipient is server-only; the action only returns a success flag.
    return { messageId: inserted.rows[0].id, recipientId: recipient.rows[0].user_id, deduplicated: false };
  });
}
