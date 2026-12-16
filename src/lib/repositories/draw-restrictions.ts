import 'server-only';
import type { DbClient } from '@/lib/db/client';
import { PublicError } from '@/lib/data/errors';

export type DrawRestriction = { giverUserId: string; excludedReceiverUserId: string };

export function validateDrawRestrictions(rules: unknown): asserts rules is DrawRestriction[] {
  if (!Array.isArray(rules) || rules.length > 2000) {
    throw new PublicError('Datos de restricciones inválidos.');
  }
  for (const rule of rules) {
    if (!rule || typeof rule.giverUserId !== 'string' || typeof rule.excludedReceiverUserId !== 'string') {
      throw new PublicError('Formato de restricción inválido.');
    }
  }
}

/** Called inside a transaction that already holds the exchange lock. */
export async function replaceDrawRestrictions(
  client: DbClient,
  exchangeId: string,
  rules: DrawRestriction[],
  approvedIds: ReadonlySet<string>,
) {
  validateDrawRestrictions(rules);
  for (const { giverUserId, excludedReceiverUserId } of rules) {
    if (giverUserId === excludedReceiverUserId) {
      throw new PublicError('Una persona ya está excluida de regalarse a sí misma.');
    }
    if (!approvedIds.has(giverUserId) || !approvedIds.has(excludedReceiverUserId)) {
      throw new PublicError('Las exclusiones solo pueden configurarse entre participantes aprobados del intercambio.');
    }
  }
  await client.query('DELETE FROM exclusions WHERE exchange_id = $1', [exchangeId]);
  if (rules.length) {
    await client.query(
      `INSERT INTO exclusions (exchange_id, giver_user_id, receiver_user_id)
       SELECT $1, giver_id, receiver_id FROM unnest($2::text[], $3::text[]) AS pair(giver_id, receiver_id)
       ON CONFLICT (exchange_id, giver_user_id, receiver_user_id) DO NOTHING`,
      [exchangeId, rules.map(rule => rule.giverUserId), rules.map(rule => rule.excludedReceiverUserId)],
    );
  }
}
