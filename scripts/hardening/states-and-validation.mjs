// Typed interface states, recoverable Neon failures, validation, deduplication,
// antispam and atomic draw-with-rules behavior (PGlite with fictitious data).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const { setTestDbAdapter } = await import('../../src/lib/db/client.ts');
const test = globalThis.__papelitoTest;
const { getOrCreateProfile, recordConsent } = await import('../../src/lib/repositories/profiles.ts');
const ex = await import('../../src/lib/repositories/exchanges.ts');
const settings = await import('../../src/lib/repositories/exchange-settings.ts');
const wishes = await import('../../src/lib/repositories/wishes.ts');
const { executeAndCommitDraw } = await import('../../src/lib/repositories/draw.ts');
const { toggleWishPurchase } = await import('../../src/lib/repositories/assignments.ts');
const social = await import('../../src/lib/repositories/social.ts');
const selected = await import('../../src/lib/repositories/selected-features.ts');
const { readAppSnapshot } = await import('../../src/lib/repositories/app-snapshot.ts');
const { publicErrorMessage } = await import('../../src/lib/data/errors.ts');
const actions = await import('../../src/lib/data/server-actions.ts');
const { LEGAL_CONSTANTS } = await import('../../src/lib/legal/constants.ts');

const baseExchange = {
  name: 'Intercambio estados ficticio',
  description: '',
  eventDate: '2099-12-24',
  registrationDeadline: '2099-12-10',
  budgetAmount: 10000,
  currency: 'CRC',
  suggestedTheme: 'navidad',
  selectedTheme: 'navidad',
  requiresApproval: true,
};

let seq = 0;
async function makePeople(...labels) {
  const ids = [];
  for (const label of labels) {
    const id = `sv-${++seq}-${label}`;
    await getOrCreateProfile(id, `${id}@example.com`, `Persona ${label}`);
    await recordConsent(id, LEGAL_CONSTANTS.VERSION, LEGAL_CONSTANTS.VERSION);
    ids.push(id);
  }
  return ids;
}

test('estados tipados: distingue pendiente, rechazo, deseos apagados, solo quien regala, vacío, disponible y cerrado sin filtrar asignaciones ni compras', async () => {
  const [org, approved, pending, rejected, outsider] = await makePeople('org', 'aprob', 'pend', 'rech', 'ext');
  const { exchangeId, inviteToken } = await ex.createExchangeWithInvitation(org, baseExchange);
  for (const member of [approved, pending, rejected]) {
    await ex.acceptInvitationAtomic(inviteToken, member);
  }
  await ex.manageMemberStatus(exchangeId, approved, 'approved', org);
  await ex.manageMemberStatus(exchangeId, rejected, 'rejected', org);

  // Outsider / invalid UUID
  assert.deepEqual(await settings.readGroupIdeasState(exchangeId, outsider), { state: 'sin_acceso' });
  assert.deepEqual(await settings.readGroupIdeasState('no-es-uuid', org), { state: 'sin_acceso' });

  // Pending & rejected
  assert.deepEqual(await settings.readGroupIdeasState(exchangeId, pending), { state: 'aprobacion_pendiente' });
  assert.deepEqual(await settings.readGroupIdeasState(exchangeId, rejected), { state: 'rechazado' });

  // Disabled ideas
  await settings.saveExchangeSettings(exchangeId, org, {
    level: 'a_medida', ideas: false, ideasPublic: false, ideasNote: 'en el grupo familiar',
    tastes: true, messages: true, gathering: true, revision: 0,
  });
  for (const actor of [approved, org]) {
    assert.deepEqual(await settings.readGroupIdeasState(exchangeId, actor), {
      state: 'deseos_desactivados',
      ideasNote: 'en el grupo familiar',
    });
  }

  // Giver-only visibility
  await settings.saveExchangeSettings(exchangeId, org, {
    level: 'completo', ideas: true, ideasPublic: false, ideasNote: '',
    tastes: true, messages: true, gathering: true, revision: 1,
  });
  for (const actor of [approved, org]) {
    assert.deepEqual(await settings.readGroupIdeasState(exchangeId, actor), { state: 'solo_quien_regala' });
  }

  // Group-visible, empty, then another member shares a wish without changing settings revision
  await settings.saveExchangeSettings(exchangeId, org, {
    level: 'completo', ideas: true, ideasPublic: true, ideasNote: '',
    tastes: true, messages: true, gathering: true, revision: 2,
  });
  const revBeforeShare = (await settings.getExchangeSettings(exchangeId)).revision;
  for (const actor of [approved, org]) {
    assert.deepEqual(await settings.readGroupIdeasState(exchangeId, actor), {
      state: 'sin_deseos_compartidos',
    });
    assert.deepEqual(await settings.getGroupIdeas(exchangeId, actor), []);
  }

  // Add third approved member, draw, share a wish (revision unchanged!) and mark a private purchase
  const [third] = await makePeople('tercero');
  await ex.acceptInvitationAtomic(inviteToken, third);
  await ex.manageMemberStatus(exchangeId, third, 'approved', org);
  const { wishId } = await wishes.saveWish(approved, { title: 'Taza artesanal' });
  await wishes.toggleWishInExchange(approved, exchangeId, wishId, true);
  assert.equal((await settings.getExchangeSettings(exchangeId)).revision, revBeforeShare);
  await executeAndCommitDraw(exchangeId, org, 0);

  // Find who gives to `approved` and mark purchase privately
  for (const giver of [org, third]) {
    await toggleWishPurchase(exchangeId, giver, wishId, true).catch(() => undefined);
  }

  for (const actor of [approved, org, third]) {
    const res = await settings.readGroupIdeasState(exchangeId, actor);
    assert.equal(res.state, 'disponible');
    assert.equal(res.people.length, 1);
    assert.equal(res.people[0].ideas[0].title, 'Taza artesanal');
    const legacy = await settings.getGroupIdeas(exchangeId, actor);
    assert.equal(legacy.length, 1);
    const serialized = JSON.stringify({ res, legacy });
    assert.ok(!/isPurchased|receiverId|giverId/i.test(serialized), 'never leaks assignments or purchase marks');
  }

  // Loss of access between two reads: disponible -> rechazado -> sin_acceso
  const lossEx = await ex.createExchangeWithInvitation(org, { ...baseExchange, name: 'Pérdida de acceso' });
  await ex.acceptInvitationAtomic(lossEx.inviteToken, approved);
  await ex.manageMemberStatus(lossEx.exchangeId, approved, 'approved', org);
  await settings.saveExchangeSettings(lossEx.exchangeId, org, {
    level: 'completo', ideas: true, ideasPublic: true, ideasNote: '',
    tastes: true, messages: true, gathering: true, revision: 0,
  });
  const { wishId: lossWish } = await wishes.saveWish(org, { title: 'Vela aromática' });
  await wishes.toggleWishInExchange(org, lossEx.exchangeId, lossWish, true);
  assert.equal((await settings.readGroupIdeasState(lossEx.exchangeId, approved)).state, 'disponible');
  await ex.manageMemberStatus(lossEx.exchangeId, approved, 'rejected', org);
  assert.deepEqual(await settings.readGroupIdeasState(lossEx.exchangeId, approved), { state: 'rechazado' });
  await ex.updateExchangeLifecycleStatus(lossEx.exchangeId, org, 'cancelado');

  // Closed exchange: group ideas hidden; cannot start sharing new wish, CAN withdraw already-shared wish
  await ex.updateExchangeLifecycleStatus(exchangeId, org, 'finalizado');
  for (const actor of [approved, org]) {
    assert.deepEqual(await settings.readGroupIdeasState(exchangeId, actor), { state: 'cerrado' });
    await assert.rejects(() => settings.getGroupIdeas(exchangeId, actor), /cerró/);
  }
});

test('fallas de Neon: readGroupIdeasState y readAppSnapshot propagan errores de conexión para devolver error recuperable sin datos personales', async (shared) => {
  const [org] = await makePeople('neonfail');
  const { exchangeId } = await ex.createExchangeWithInvitation(org, baseExchange);
  shared.setDatabaseDown(true);

  await assert.rejects(() => settings.readGroupIdeasState(exchangeId, org), (err) => err.code === '57P01');
  await assert.rejects(
    () => readAppSnapshot(org, { hasCurrentConsent: true, latestVersion: LEGAL_CONSTANTS.VERSION }, exchangeId),
    (err) => err.code === '57P01',
  );

  const lines = [];
  const origErr = console.error;
  console.error = (line) => lines.push(String(line));
  try {
    const dbErr = Object.assign(new Error('connection terminated for fictitious@example.com'), { code: '57P01' });
    const msg = publicErrorMessage(dbErr, 'No pudimos actualizar tus intercambios.');
    assert.equal(msg, 'No pudimos actualizar tus intercambios.');
  } finally {
    console.error = origErr;
  }
  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes('example.com'));
  assert.ok(lines[0].includes('"errorCode":"57P01"'));
});

test('validación, deduplicación y antispam: invitaciones, deseos, mensajes, soporte y sorteo con reglas', async ({ query }) => {
  const [org, a, b] = await makePeople('valorg', 'vala', 'valb');
  const { exchangeId, inviteToken } = await ex.createExchangeWithInvitation(org, baseExchange);

  // Invitations: overly long token rejected, repeated join stays idempotent
  assert.equal((await ex.getInvitationPreview('t'.repeat(129))).valid, false);
  await assert.rejects(() => ex.acceptInvitationAtomic('t'.repeat(129), a), /Invitación no válida/);
  assert.match((await actions.acceptInvitationAction('t'.repeat(129))).error, /inválido/);
  const firstJoin = await ex.acceptInvitationAtomic(inviteToken, a);
  const secondJoin = await ex.acceptInvitationAtomic(inviteToken, a);
  assert.equal(firstJoin.alreadyMember, false);
  assert.equal(secondJoin.alreadyMember, true);
  assert.equal((await query('SELECT use_count FROM invitations WHERE exchange_id = $1', [exchangeId])).rows[0].use_count, 1);

  await ex.manageMemberStatus(exchangeId, a, 'approved', org);
  await ex.acceptInvitationAtomic(inviteToken, b);
  await ex.manageMemberStatus(exchangeId, b, 'approved', org);

  // Wishes validation & closed-exchange toggle protection
  await assert.rejects(() => wishes.saveWish(a, { id: 'bad-id', title: 'Libro' }), /inválido/);
  await assert.rejects(() => wishes.saveWish(a, { title: 'Libro\0malo' }), /título/);
  await assert.rejects(() => wishes.saveWish(a, { title: 'Libro', approximatePrice: 12.345 }), /dos decimales/);
  assert.match((await actions.saveWishAction({ title: 'Libro', approximatePrice: 12.345 })).error, /dos decimales/);
  assert.match((await actions.deleteWishAction('bad-id')).error, /inválido/);
  const savedWish = await wishes.saveWish(a, { title: 'Libro válido' });
  await wishes.toggleWishInExchange(a, exchangeId, savedWish.wishId, true);

  // Draw & anonymous messages deduplication vs antispam
  await executeAndCommitDraw(exchangeId, org, 0);
  const thread = (await social.getAnonymousThreads(exchangeId, a)).find((t) => t.direction === 'giving');
  assert.ok(thread);
  await assert.rejects(() => social.sendAnonymousMessage('bad', thread.id, a, 'Hola'), /disponible/);
  await assert.rejects(() => social.sendAnonymousMessage(exchangeId, thread.id, a, 'Hola\0'), /1 a 1000/);

  const sent1 = await social.sendAnonymousMessage(exchangeId, thread.id, a, '  ¿Talla de camisa?  ');
  assert.equal(sent1.deduplicated, false);
  const sentDup = await social.sendAnonymousMessage(exchangeId, thread.id, a, '¿Talla de camisa?');
  assert.equal(sentDup.deduplicated, true);
  assert.equal(sentDup.messageId, sent1.messageId);
  assert.equal((await query('SELECT count(*)::int AS n FROM anonymous_messages WHERE assignment_id = $1', [thread.id])).rows[0].n, 1);
  await assert.rejects(() => social.sendAnonymousMessage(exchangeId, thread.id, a, 'Mensaje distinto rápido'), /Esperá/);

  // Support reports: null byte rejected, duplicate within 10m deduplicated without burning daily quota
  await assert.rejects(() => selected.submitSupportReport(a, 'Problema con\0byte nulo', 'otro'), /10 y 2000/);
  const r1 = await selected.submitSupportReport(a, '  No carga mi lista al abrir  ', 'deseos');
  const r1Dup = await selected.submitSupportReport(a, 'No carga mi lista al abrir', 'deseos');
  assert.equal(r1Dup, r1);
  assert.equal((await query('SELECT count(*)::int AS n FROM support_reports WHERE user_id = $1', [a])).rows[0].n, 1);
  for (let i = 2; i <= 5; i++) {
    await selected.submitSupportReport(a, `Segundo problema distinto número ${i}`, 'otro');
  }
  await assert.rejects(() => selected.submitSupportReport(a, 'Sexto reporte distinto del día', 'otro'), /cinco/);

  // Redraw with impossible rules keeps current draw & rules intact; valid rules update both atomically
  await assert.rejects(() => executeAndCommitDraw(exchangeId, org, 1, 'Motivo\0inválido', []), /500/);
  await ex.setExchangeExclusions(exchangeId, org, []).catch(() => undefined); // only in inscripcion_abierta
  const beforeDraw = (await query(
    `SELECT e.current_draw_version, a.giver_id, a.receiver_id FROM exchanges e
     JOIN draw_versions dv ON dv.exchange_id = e.id AND dv.version_number = e.current_draw_version
     JOIN assignments a ON a.draw_version_id = dv.id WHERE e.id = $1 ORDER BY a.giver_id`,
    [exchangeId],
  )).rows;
  await assert.rejects(
    () => executeAndCommitDraw(exchangeId, org, 1, 'Reglas imposibles', [
      { giverUserId: a, excludedReceiverUserId: org },
      { giverUserId: a, excludedReceiverUserId: b },
    ]),
    /no tiene a quién regalar/,
  );
  const afterImpossible = (await query(
    `SELECT e.current_draw_version, a.giver_id, a.receiver_id FROM exchanges e
     JOIN draw_versions dv ON dv.exchange_id = e.id AND dv.version_number = e.current_draw_version
     JOIN assignments a ON a.draw_version_id = dv.id WHERE e.id = $1 ORDER BY a.giver_id`,
    [exchangeId],
  )).rows;
  assert.deepEqual(afterImpossible, beforeDraw);
  assert.equal((await query('SELECT count(*)::int AS n FROM exclusions WHERE exchange_id = $1', [exchangeId])).rows[0].n, 0);

  const validRedraw = await executeAndCommitDraw(exchangeId, org, 1, 'Evitar par anterior', [
    { giverUserId: a, excludedReceiverUserId: org },
  ]);
  assert.equal(validRedraw.version, 2);
  assert.equal((await query('SELECT count(*)::int AS n FROM exclusions WHERE exchange_id = $1', [exchangeId])).rows[0].n, 1);

  // Active exchange allows both sharing and withdrawing; disabled ideas and closed exchanges block new shares but allow withdrawing shared wishes
  const { wishId: secondWishId } = await wishes.saveWish(a, { title: 'Bufanda tejida' });
  await wishes.toggleWishInExchange(a, exchangeId, secondWishId, true);
  await wishes.toggleWishInExchange(a, exchangeId, secondWishId, false);
  assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1 AND wish_id = $2', [exchangeId, secondWishId])).rows[0].n, 0);

  // Disabled ideas (ideas_enabled = false): cannot share new wish, CAN withdraw already-shared wish
  const { wishId: thirdWishId } = await wishes.saveWish(a, { title: 'Té de hierbas' });
  await wishes.toggleWishInExchange(a, exchangeId, thirdWishId, true);
  await settings.saveExchangeSettings(exchangeId, org, {
    level: 'a_medida', ideas: false, ideasPublic: false, ideasNote: 'por aparte',
    tastes: true, messages: true, gathering: true, revision: 0,
  });
  await assert.rejects(() => wishes.toggleWishInExchange(a, exchangeId, secondWishId, true), /otro lado/);
  assert.equal(await wishes.toggleWishInExchange(a, exchangeId, thirdWishId, false), true);
  assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1 AND wish_id = $2', [exchangeId, thirdWishId])).rows[0].n, 0);
  await settings.saveExchangeSettings(exchangeId, org, {
    level: 'completo', ideas: true, ideasPublic: false, ideasNote: '',
    tastes: true, messages: true, gathering: true, revision: 1,
  });

  await ex.updateExchangeLifecycleStatus(exchangeId, org, 'finalizado');
  await assert.rejects(() => wishes.toggleWishInExchange(a, exchangeId, secondWishId, true), /ya cerró/);
  assert.equal(await wishes.toggleWishInExchange(a, exchangeId, savedWish.wishId, false), true);
  assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1 AND wish_id = $2', [exchangeId, savedWish.wishId])).rows[0].n, 0);

  // Canceled exchange behaves the same for wish sharing/withdrawal
  const canceledEx = await ex.createExchangeWithInvitation(org, { ...baseExchange, name: 'Cancelado deseos' });
  await ex.acceptInvitationAtomic(canceledEx.inviteToken, a);
  await ex.manageMemberStatus(canceledEx.exchangeId, a, 'approved', org);
  await wishes.toggleWishInExchange(a, canceledEx.exchangeId, secondWishId, true);
  await ex.updateExchangeLifecycleStatus(canceledEx.exchangeId, org, 'cancelado');
  await assert.rejects(() => wishes.toggleWishInExchange(a, canceledEx.exchangeId, savedWish.wishId, true), /ya cerró/);
  assert.equal(await wishes.toggleWishInExchange(a, canceledEx.exchangeId, secondWishId, false), true);
  assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1', [canceledEx.exchangeId])).rows[0].n, 0);

  assert.equal(Boolean(randomUUID()), true);
});

test('concurrencia simulada en PGlite: toggleWishInExchange usa transacción única con bloqueo FOR UPDATE ante cancelación o ideas apagadas', async ({ query }) => {
  const [org, a] = await makePeople('raceorg', 'racea');
  const { wishId: keepCancelId } = await wishes.saveWish(a, { title: 'Taza compartida antes de cancelar' });
  const { wishId: blockedCancelId } = await wishes.saveWish(a, { title: 'Libro que no debe entrar tras cancelar' });
  const { wishId: keepIdeasId } = await wishes.saveWish(a, { title: 'Lámpara compartida antes de apagar' });
  const { wishId: blockedIdeasId } = await wishes.saveWish(a, { title: 'Disco que no debe entrar tras apagar' });
  const { wishId: beforeInsertWishId } = await wishes.saveWish(a, { title: 'Vela previa al cierre' });

  const exCancel = await ex.createExchangeWithInvitation(org, { ...baseExchange, name: 'Carrera cancelar PGlite', requiresApproval: false });
  await ex.acceptInvitationAtomic(exCancel.inviteToken, a);
  await wishes.toggleWishInExchange(a, exCancel.exchangeId, keepCancelId, true);

  const exIdeas = await ex.createExchangeWithInvitation(org, { ...baseExchange, name: 'Carrera ideas PGlite', requiresApproval: false });
  await ex.acceptInvitationAtomic(exIdeas.inviteToken, a);
  await wishes.toggleWishInExchange(a, exIdeas.exchangeId, keepIdeasId, true);

  const exBeforeInsert = await ex.createExchangeWithInvitation(org, { ...baseExchange, name: 'Carrera orden inverso PGlite', requiresApproval: false });
  await ex.acceptInvitationAtomic(exBeforeInsert.inviteToken, a);

  let lockChain = Promise.resolve();
  let insideTx = false;
  let strictToggleCheck = false;
  const txQueries = [];
  let onCancelLocked = null;
  let onSettingsInsert = null;
  let onBeforeWishInsert = null;

  const wrappedClient = {
    async query(sql, params = []) {
      if (strictToggleCheck) txQueries.push(sql);
      if (onBeforeWishInsert && sql.includes('INSERT INTO wish_selections')) {
        const hook = onBeforeWishInsert;
        onBeforeWishInsert = null;
        await hook();
      }
      if (onSettingsInsert && sql.includes('INSERT INTO exchange_settings')) {
        const hook = onSettingsInsert;
        onSettingsInsert = null;
        await hook();
      }
      const res = await query(sql, params);
      if (onCancelLocked && sql.includes('closed_at::text') && sql.includes('FOR UPDATE')) {
        const hook = onCancelLocked;
        onCancelLocked = null;
        await hook();
      }
      return res;
    },
  };

  setTestDbAdapter({
    async query(sql, params = []) {
      if (strictToggleCheck && !insideTx) {
        throw new Error(`Consulta fuera de transacción en toggleWishInExchange: ${sql}`);
      }
      return query(sql, params);
    },
    async transaction(callback) {
      let release;
      const prev = lockChain;
      lockChain = new Promise((resolve) => { release = resolve; });
      await prev;
      insideTx = true;
      await query('BEGIN');
      try {
        const result = await callback(wrappedClient);
        await query('COMMIT');
        return result;
      } catch (err) {
        await query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        insideTx = false;
        release();
      }
    },
  });

  try {
    // 1. All toggleWishInExchange queries run on the transaction client, starting with FOR UPDATE on exchanges
    let queuedCancel = null;
    strictToggleCheck = true;
    onBeforeWishInsert = async () => {
      // Cancel fired right before INSERT must queue behind toggle's FOR UPDATE lock
      queuedCancel = ex.updateExchangeLifecycleStatus(exBeforeInsert.exchangeId, org, 'cancelado');
    };
    await wishes.toggleWishInExchange(a, exBeforeInsert.exchangeId, beforeInsertWishId, true);
    strictToggleCheck = false;
    await queuedCancel;
    assert(txQueries[0]?.includes('FROM exchanges WHERE id = $1 FOR UPDATE'), 'debe bloquear la fila del intercambio primero');
    assert(txQueries.some((sql) => sql.includes('exchange_settings')), 'debe pasar el cliente de transacción a assertIdeasEnabled');
    assert.equal((await query("SELECT status FROM exchanges WHERE id = $1", [exBeforeInsert.exchangeId])).rows[0].status, 'cancelado');

    // 2. Simultaneous cancel starts holding the row lock while toggleWishInExchange attempts to share
    let concurrentShareFromCancel = null;
    onCancelLocked = async () => {
      strictToggleCheck = true;
      concurrentShareFromCancel = wishes.toggleWishInExchange(a, exCancel.exchangeId, blockedCancelId, true);
      await new Promise((r) => setTimeout(r, 15));
    };
    await ex.updateExchangeLifecycleStatus(exCancel.exchangeId, org, 'cancelado');
    await assert.rejects(() => concurrentShareFromCancel, /ya cerró/);
    strictToggleCheck = false;
    assert.equal(
      (await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1 AND wish_id = $2', [exCancel.exchangeId, blockedCancelId])).rows[0].n,
      0,
    );
    // Withdrawing an already-shared wish still works after cancel
    assert.equal(await wishes.toggleWishInExchange(a, exCancel.exchangeId, keepCancelId, false), true);
    assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1', [exCancel.exchangeId])).rows[0].n, 0);

    // 3. Simultaneous disabling of ideas starts holding the row lock while toggleWishInExchange attempts to share
    let concurrentShareFromIdeas = null;
    onSettingsInsert = async () => {
      strictToggleCheck = true;
      concurrentShareFromIdeas = wishes.toggleWishInExchange(a, exIdeas.exchangeId, blockedIdeasId, true);
      await new Promise((r) => setTimeout(r, 15));
    };
    await settings.saveExchangeSettings(exIdeas.exchangeId, org, {
      level: 'a_medida', ideas: false, ideasPublic: false, ideasNote: 'por aparte',
      tastes: true, messages: true, gathering: true, revision: 0,
    });
    await assert.rejects(() => concurrentShareFromIdeas, /otro lado/);
    strictToggleCheck = false;
    assert.equal(
      (await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1 AND wish_id = $2', [exIdeas.exchangeId, blockedIdeasId])).rows[0].n,
      0,
    );
    // Withdrawing an already-shared wish still works after ideas are turned off
    assert.equal(await wishes.toggleWishInExchange(a, exIdeas.exchangeId, keepIdeasId, false), true);
    assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1', [exIdeas.exchangeId])).rows[0].n, 0);
  } finally {
    strictToggleCheck = false;
    setTestDbAdapter({ query });
  }
});
