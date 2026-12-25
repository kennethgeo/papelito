import 'server-only';
import { PublicError } from '@/lib/data/errors';
import { dbTransaction } from '@/lib/db/client';
import { computeSecretSantaDraw, formsSingleCircle, type ExclusionRule } from '@/lib/draw/algorithm';
import { replaceDrawRestrictions, type DrawRestriction } from './draw-restrictions';

export async function executeAndCommitDraw(
  exchangeId: string,
  actorUserId: string,
  expectedVersion: number,
  invalidationReason?: string,
  updatedRestrictions?: DrawRestriction[],
): Promise<{ success: boolean; version: number; count: number }> {
  if (typeof expectedVersion !== 'number' || !Number.isInteger(expectedVersion) || expectedVersion < 0) {
    throw new PublicError('Se requiere la versión esperada del sorteo (expectedVersion >= 0) para garantizar idempotencia.');
  }

  return await dbTransaction(async (client) => {
    // 1. Lock exchange row and verify authorization
    const exRes = await client.query<{
      organizer_id: string;
      status: string;
      current_draw_version: number;
      min_participants: number;
    }>(
      `SELECT organizer_id, status, current_draw_version, min_participants
       FROM exchanges
       WHERE id = $1 FOR UPDATE`,
      [exchangeId]
    );

    if (exRes.rowCount === 0) {
      throw new PublicError('Intercambio no encontrado.');
    }

    const ex = exRes.rows[0];
    if (ex.organizer_id !== actorUserId) {
      throw new PublicError('Solo el organizador puede realizar el sorteo.');
    }
    // An open poll blocks the draw while the poll is on. With the poll turned
    // off nobody can see or close it, so the draw closes it as it is: votes are
    // kept and the budget does not change.
    const poll = await client.query<{ gathering: boolean }>(
      `SELECT COALESCE(s.gathering_enabled, true) AS gathering FROM budget_polls p
       LEFT JOIN exchange_settings s ON s.exchange_id = p.exchange_id
       WHERE p.exchange_id = $1 AND p.closed_at IS NULL`,
      [exchangeId],
    );
    if (poll.rows[0]?.gathering) throw new PublicError('Cerrá la encuesta de presupuesto antes de realizar el sorteo.');

    // Strict expected version check for idempotency / concurrency conflict prevention
    if (ex.current_draw_version !== expectedVersion) {
      throw new PublicError(
        `Conflicto de versión: el sorteo ya fue modificado (versión actual: ${ex.current_draw_version}, esperada: ${expectedVersion}). Actualizá la página.`
      );
    }

    if (ex.status !== 'inscripcion_abierta' && ex.status !== 'sorteado') {
      throw new PublicError('El estado del intercambio no permite realizar un sorteo.');
    }

    if (invalidationReason !== undefined && (typeof invalidationReason !== 'string' || invalidationReason.includes('\0') || invalidationReason.length > 500)) {
      throw new PublicError('El motivo puede tener hasta 500 caracteres.');
    }
    if (
      (ex.status === 'sorteado' || ex.current_draw_version > 0) &&
      (!invalidationReason || invalidationReason.trim().length < 6)
    ) {
      throw new PublicError('Para repetir un sorteo existente se debe ingresar un motivo válido (mínimo 6 caracteres).');
    }

    // 2. Fetch approved participants under transaction
    const membersRes = await client.query<{ user_id: string }>(
      `SELECT user_id
       FROM memberships
       WHERE exchange_id = $1 AND status = 'approved'`,
      [exchangeId]
    );

    const minRequired = Math.max(3, ex.min_participants || 3);
    if (membersRes.rowCount < minRequired) {
      throw new PublicError(
        `Se requieren al menos ${minRequired} participantes aprobados para sortear (actuales: ${membersRes.rowCount}).`
      );
    }

    const participantIds: string[] = membersRes.rows.map((m) => m.user_id);

    if (updatedRestrictions !== undefined) {
      if (ex.status !== 'sorteado') throw new PublicError('Solo podés cambiar las restricciones en este paso al repetir el sorteo.');
      // If the new restrictions make the draw impossible, the transaction rolls back both changes.
      await replaceDrawRestrictions(client, exchangeId, updatedRestrictions, new Set(participantIds));
    }

    // 3. Fetch exclusions
    const exclRes = await client.query<{ giver_user_id: string; receiver_user_id: string }>(
      `SELECT giver_user_id, receiver_user_id
       FROM exclusions
       WHERE exchange_id = $1`,
      [exchangeId]
    );

    const exclusions: ExclusionRule[] = exclRes.rows.map((e) => ({
      giverId: e.giver_user_id,
      excludedReceiverId: e.receiver_user_id,
    }));

    // Only follow explicitly linked editions, never unrelated groups or arbitrary user history.
    const history = await client.query<{ giver_id: string; receiver_id: string }>(`WITH RECURSIVE editions AS (
      SELECT previous_exchange_id AS id, ARRAY[id] AS visited, 0 AS depth FROM exchanges WHERE id = $1
      UNION ALL SELECT e.previous_exchange_id, h.visited || e.id, h.depth + 1
      FROM editions h JOIN exchanges e ON e.id = h.id
      WHERE h.depth < 20 AND NOT e.id = ANY(h.visited)
    ) SELECT DISTINCT a.giver_id, a.receiver_id FROM editions h
      JOIN exchanges e ON e.id = h.id
      JOIN draw_versions dv ON dv.exchange_id = e.id AND dv.version_number = e.current_draw_version
      JOIN assignments a ON a.draw_version_id = dv.id`, [exchangeId]);
    for (const pair of history.rows) exclusions.push({ giverId: pair.giver_id, excludedReceiverId: pair.receiver_id });

    // 4. One random circle with the whole group (nobody gives to whoever gives to them)
    const drawResult = computeSecretSantaDraw(participantIds, exclusions);
    if (!drawResult.success) {
      // Name the person by alias (never by internal id).
      if (drawResult.participantId && history.rowCount === 0) {
        const named = await client.query<{ alias: string }>('SELECT alias FROM profiles WHERE user_id = $1', [drawResult.participantId]);
        const alias = named.rows[0]?.alias ?? 'Una persona';
        throw new PublicError(drawResult.code === 'NO_GIVER'
          ? `${alias} no puede recibir regalo de nadie con las restricciones actuales. Quitá alguna restricción donde aparece.`
          : `${alias} no tiene a quién regalar con las restricciones actuales. Quitá alguna restricción donde aparece.`);
      }
      throw new PublicError(history.rowCount > 0 ? 'No hay una combinación que arme un solo círculo con todo el grupo, respete las restricciones y evite destinatarios de las ediciones anteriores. Revisá las restricciones o creá un intercambio independiente; no repetimos parejas sin avisar.' : drawResult.reason || 'No fue posible encontrar una combinación válida con las restricciones.');
    }

    // 5. Invariants verification: bijection, no self-assignments and one single circle
    const givers = new Set<string>();
    const receivers = new Set<string>();
    for (const pair of drawResult.pairs) {
      if (pair.giverId === pair.receiverId) {
        throw new Error('Invariante violada: autoasignación detectada.');
      }
      givers.add(pair.giverId);
      receivers.add(pair.receiverId);
    }
    if (givers.size !== participantIds.length || receivers.size !== participantIds.length) {
      throw new Error('Invariante violada: el sorteo no es una biyección completa.');
    }
    if (!formsSingleCircle(drawResult.pairs)) {
      throw new Error('Invariante violada: el sorteo no forma un solo círculo.');
    }

    // A poll left open while turned off closes with the draw (see above).
    if (poll.rowCount) await client.query('UPDATE budget_polls SET closed_at = now() WHERE exchange_id = $1 AND closed_at IS NULL', [exchangeId]);

    // 6. Record new draw version
    const newVersion = ex.current_draw_version + 1;
    const versionRes = await client.query<{ id: string }>(
      `INSERT INTO draw_versions (exchange_id, version_number, invalidation_reason)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [exchangeId, newVersion, invalidationReason?.trim() || null]
    );
    const versionId = versionRes.rows[0].id;

    // 7. Insert assignments for this version in one round trip
    await client.query(
      `INSERT INTO assignments (exchange_id, draw_version_id, giver_id, receiver_id)
       SELECT $1, $2, giver_id, receiver_id
       FROM unnest($3::text[], $4::text[]) AS pair(giver_id, receiver_id)`,
      [
        exchangeId,
        versionId,
        drawResult.pairs.map((pair) => pair.giverId),
        drawResult.pairs.map((pair) => pair.receiverId),
      ]
    );

    // 8. Update exchange status and current version
    await client.query(
      `UPDATE exchanges
       SET status = 'sorteado', current_draw_version = $1, updated_at = now()
       WHERE id = $2`,
      [newVersion, exchangeId]
    );

    return { success: true, version: newVersion, count: drawResult.pairs.length };
  });
}
