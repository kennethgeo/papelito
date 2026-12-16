// How each exchange works, chosen by its organizer: levels, switches that hide
// without deleting, the notice after the draw, ideas visible to the whole
// group, and photos that get smaller instead of being refused. In-memory
// database (PGlite) with fictitious people; nothing leaves this process.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { register } from 'node:module';
import { mock } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import sharp from 'sharp';
register('./ts-loader.mjs', import.meta.url);
process.env.NODE_ENV = 'test';
process.env.INVITATION_TOKEN_SECRET = randomBytes(32).toString('hex');

const settingsLib = await import('../src/lib/exchange-settings.ts');
const { stripJpegMetadata, MAX_STORED_PHOTO_BYTES } = await import('../src/lib/images/jpeg.ts');
const { setTestDbAdapter } = await import('../src/lib/db/client.ts');
const { getOrCreateProfile, recordConsent } = await import('../src/lib/repositories/profiles.ts');
const { LEGAL_CONSTANTS } = await import('../src/lib/legal/constants.ts');
let actionUser = null;
mock.module('../src/lib/auth/server.ts', {
  namedExports: {
    getServerSession: async () => (actionUser ? { user: { id: actionUser } } : null),
    getFreshServerSession: async () => (actionUser ? { user: { id: actionUser } } : null),
  },
});
const { groupIdeasAction } = await import('../src/lib/data/organization-actions.ts');
const ex = await import('../src/lib/repositories/exchanges.ts');
const settings = await import('../src/lib/repositories/exchange-settings.ts');
const { executeAndCommitDraw } = await import('../src/lib/repositories/draw.ts');
const { saveWish, toggleWishInExchange } = await import('../src/lib/repositories/wishes.ts');
const { getMyAssignment, toggleWishPurchase } = await import('../src/lib/repositories/assignments.ts');
const { readWishPhoto, normalizeWishImage } = await import('../src/lib/repositories/photos.ts');
const social = await import('../src/lib/repositories/social.ts');
const selected = await import('../src/lib/repositories/selected-features.ts');
const org = await import('../src/lib/repositories/organization.ts');
const links = await import('../src/lib/repositories/personal-links.ts');
const { nextAction } = await import('../src/lib/dashboard/next-action.ts');
const { shareInEach } = await import('../src/lib/wish-destinations.ts');

const pg = new PGlite();
for (const f of fs.readdirSync('neon/migrations').sort()) await pg.exec(fs.readFileSync(`neon/migrations/${f}`, 'utf8'));
const query = async (sql, params = []) => { const r = await pg.query(sql, params); return { rows: r.rows, rowCount: r.rows.length || r.affectedRows || 0 }; };
setTestDbAdapter({ query });

const input = { name: 'Intercambio ficticio', eventDate: '2099-12-24', registrationDeadline: '2099-12-10', budgetAmount: 10000, currency: 'CRC', suggestedTheme: 'navidad', selectedTheme: 'navidad', requiresApproval: false };
const base = { level: 'completo', ideas: true, ideasPublic: false, ideasNote: '', tastes: true, messages: true, gathering: true };
const photo = Buffer.from('foto ficticia');

async function group(prefix, extra = {}) {
  const ids = {};
  for (const name of ['org', 'ana', 'beto', 'caro']) {
    ids[name] = `${prefix}-${name}`;
    await getOrCreateProfile(ids[name], `${ids[name]}@example.com`, `Persona ${prefix} ${name}`);
  }
  const created = await ex.createExchangeWithInvitation(ids.org, { ...input, ...extra });
  for (const m of [ids.ana, ids.beto, ids.caro]) await ex.acceptInvitationAtomic(created.inviteToken, m);
  return { ...ids, id: created.exchangeId };
}
async function share(userId, exchangeId, title) {
  const { wishId } = await saveWish(userId, { title });
  await toggleWishInExchange(userId, exchangeId, wishId, true);
  await query('INSERT INTO wish_photos (wish_id, image) VALUES ($1, $2)', [wishId, photo]);
  return wishId;
}
const save = async (exchangeId, userId, change) => {
  const current = await settings.getExchangeSettings(exchangeId);
  return settings.saveExchangeSettings(exchangeId, userId, { ...base, ...current, ...change, revision: current.revision });
};

try {
  // 1. The shared rules, used by the browser and the server alike.
  assert.throws(() => settingsLib.parseSettingsInput({ ...base, level: 'otro', revision: 0 }), /Revisá/);
  assert.throws(() => settingsLib.parseSettingsInput({ ...base, ideas: 'sí', revision: 0 }), /Revisá/);
  assert.throws(() => settingsLib.parseSettingsInput({ ...base, revision: -1 }), /Revisá/);
  assert.throws(() => settingsLib.parseSettingsInput({ ...base, ideasNote: 'x'.repeat(161), revision: 0 }), /160/);
  const preset = settingsLib.parseSettingsInput({ ...base, level: 'solo_sorteo', ideas: true, messages: true, ideasNote: '  por   el WhatsApp  ', revision: 0 });
  assert.deepEqual([preset.ideas, preset.tastes, preset.messages, preset.gathering, preset.ideasNote], [false, false, false, false, 'por el WhatsApp']);
  const custom = settingsLib.parseSettingsInput({ ...base, level: 'a_medida', messages: false, revision: 3 });
  assert.deepEqual([custom.ideas, custom.messages, custom.revision], [true, false, 3]);
  assert.equal(settingsLib.levelFor({ ideas: true, tastes: true, messages: false, gathering: false }), 'con_ideas');
  assert.equal(settingsLib.levelFor({ ideas: false, tastes: true, messages: false, gathering: false }), 'a_medida');
  assert.deepEqual(settingsLib.describeChanges(settingsLib.DEFAULT_EXCHANGE_SETTINGS, { ...base, ideas: false, ideasNote: 'por el grupo' }),
    ['Se apagaron las ideas de regalo en Papelito.', 'Dónde se comparten las ideas: por el grupo.']);
  assert.equal(settingsLib.endSentence('por el WhatsApp del grupo '), 'por el WhatsApp del grupo.');
  assert.equal(settingsLib.endSentence('¡En la hoja de la oficina!'), '¡En la hoja de la oficina!');
  assert.equal(settingsLib.settingsSummary({ ...base, level: 'solo_sorteo', ideas: false, tastes: false, messages: false, gathering: false, ideasNote: 'por el WhatsApp del grupo' }),
    'Cada persona ve a quién le toca, el presupuesto y la fecha. Nada más. Las ideas de regalo se comparten fuera de Papelito: por el WhatsApp del grupo.');
  assert.match(settingsLib.settingsSummary({ ...base, level: 'solo_sorteo', ideas: false, tastes: false, messages: false, gathering: false }), /no usa ideas/);
  assert.equal(settingsLib.settingsSummary({ ...base, level: 'a_medida', tastes: false, messages: false, ideasPublic: true }),
    'Incluye: ideas de regalo (con fotos), encuesta de presupuesto y asistencia. Todo el grupo ve las ideas de regalo.');
  console.log('PASS reglas compartidas: niveles fijos, «A medida», validación y descripción de cambios.');

  // 2. Creating with a level; exchanges without a row read as «Completo».
  const plain = await group('plain');
  assert.equal((await settings.getExchangeSettings(plain.id)).level, 'completo');
  const simple = await group('simple', { level: 'solo_sorteo' });
  const simpleSettings = await settings.getExchangeSettings(simple.id);
  assert.deepEqual([simpleSettings.level, simpleSettings.ideas, simpleSettings.tastes, simpleSettings.messages, simpleSettings.gathering], ['solo_sorteo', false, false, false, false]);
  await assert.rejects(() => ex.createExchangeWithInvitation(simple.org, { ...input, level: 'otro' }), /Elegí cómo/);
  const listed = (await ex.getMyExchanges(simple.ana)).find((item) => item.id === simple.id);
  assert.equal(listed.settings.level, 'solo_sorteo');
  const asExchange = { ...listed, currentUserMemberStatus: listed.memberStatus, isCurrentUserOrganizer: false, participants: [] };
  assert.notEqual(nextAction(asExchange, '2099-01-01').kind, 'add_wishes', 'Sin ideas no se pide agregar deseos');
  assert.equal(nextAction({ ...asExchange, settings: { ...listed.settings, ideas: true } }, '2099-01-01').kind, 'add_wishes');
  const details = await ex.getExchangeDetails(simple.id, simple.ana);
  assert.equal(details.exchange.settings.ideas, false);
  console.log('PASS creación: nivel elegido al crear, nivel inválido rechazado y valor por defecto «Completo».');

  // 3. Only the organizer edits; revisions protect against stale drafts.
  await assert.rejects(() => save(plain.id, plain.ana, { level: 'con_ideas' }), /Solo quien organiza/);
  await assert.rejects(() => save(plain.id, 'nadie', { level: 'con_ideas' }), /disponible/);
  await assert.rejects(() => settings.saveExchangeSettings(plain.id, plain.org, { ...base, level: 'con_ideas', revision: 5 }), /mientras la editabas/);
  const first = await save(plain.id, plain.org, { level: 'con_ideas' });
  assert.deepEqual(first, { revision: 1, notice: null }, 'Antes del sorteo no hay aviso');
  await assert.rejects(() => settings.saveExchangeSettings(plain.id, plain.org, { ...base, revision: 0 }), /mientras la editabas/);
  await save(plain.id, plain.org, { level: 'completo' });
  console.log('PASS permisos: solo quien organiza cambia la configuración, con control de versión.');

  // 4. Turning parts off after the draw hides them, keeps the data and leaves a notice.
  const g = await group('drawn');
  const wishes = {};
  for (const who of [g.org, g.ana, g.beto, g.caro]) wishes[who] = await share(who, g.id, `Idea de ${who}`);
  for (const who of [g.org, g.ana, g.beto, g.caro]) await social.saveGiftPreferences(who, { interests: 'Libros', colors: '', sizes: 'M', avoid: '' });
  await selected.mutateBudgetPoll(g.id, g.org, 'create', [5000, 10000]);
  await selected.mutateBudgetPoll(g.id, g.ana, 'vote', 5000);
  await org.respondAttendance(g.id, g.ana, g.ana, 'yes');
  await assert.rejects(() => executeAndCommitDraw(g.id, g.org, 0), /Cerrá la encuesta/);
  await save(g.id, g.org, { level: 'a_medida', gathering: false });
  await executeAndCommitDraw(g.id, g.org, 0); // With the poll off, an open poll no longer blocks the draw.
  const closedPoll = (await query('SELECT closed_at, chosen_amount FROM budget_polls WHERE exchange_id = $1', [g.id])).rows[0];
  assert(closedPoll.closed_at && closedPoll.chosen_amount === null, 'La encuesta apagada se cierra con el sorteo, sin cambiar el presupuesto');
  await save(g.id, g.org, { level: 'completo' });
  const mine = await getMyAssignment(g.id, g.ana);
  const receiver = mine.receiverId, receiverWish = wishes[receiver];
  assert.equal(mine.wishes.length, 1); assert(mine.receiverPreferences); assert.equal(mine.ideasEnabled, true);
  assert(await readWishPhoto(g.ana, receiverWish), 'Con ideas activas, quien regala ve la foto');
  await toggleWishPurchase(g.id, g.ana, receiverWish, true);
  const [thread] = await social.getAnonymousThreads(g.id, g.ana);
  await social.sendAnonymousMessage(g.id, thread.id, g.ana, 'Mensaje ficticio');

  const off = await save(g.id, g.org, { level: 'solo_sorteo', ideasNote: 'por el chat ficticio' });
  assert.match(off.notice, /Quien organiza cambió el intercambio/);
  assert.match(off.notice, /por el chat ficticio/);
  const detailsAfter = await ex.getExchangeDetails(g.id, g.beto);
  assert.equal(detailsAfter.exchange.settingsNotice, off.notice, 'El grupo ve el aviso del cambio');
  const hidden = await getMyAssignment(g.id, g.ana);
  assert.deepEqual([hidden.wishes.length, hidden.receiverPreferences, hidden.ideasEnabled, hidden.ideasNote], [0, undefined, false, 'por el chat ficticio']);
  assert.equal(await readWishPhoto(g.ana, receiverWish), null, 'Sin ideas, la foto queda oculta para quien regala');
  assert(await readWishPhoto(receiver, receiverWish), 'Su dueño sigue viendo su foto');
  await assert.rejects(() => toggleWishPurchase(g.id, g.ana, receiverWish, false), /otro lado/);
  const { wishId: late } = await saveWish(g.beto, { title: 'Idea tardía' });
  await assert.rejects(() => toggleWishInExchange(g.beto, g.id, late, true), /otro lado/);
  await toggleWishInExchange(g.beto, g.id, wishes[g.beto], false); // Taking an idea out stays possible.
  await assert.rejects(() => toggleWishInExchange(g.beto, g.id, wishes[g.beto], true), /otro lado/);
  assert.deepEqual(await social.getAnonymousThreads(g.id, g.ana), []);
  await assert.rejects(() => social.sendAnonymousMessage(g.id, thread.id, g.ana, 'Otro'), /mensajes anónimos/);
  await assert.rejects(() => org.respondAttendance(g.id, g.ana, g.ana, 'no'), /asistencia/);
  const orgView = await org.getOrganization(g.id, g.org);
  assert.deepEqual([orgView.gathering, orgView.attendance, orgView.totals.yes], [false, [], 0]);
  assert.equal(await selected.getBudgetPoll(g.id, g.ana), null);
  const kept = await query(`SELECT
    (SELECT count(*)::int FROM wish_selections WHERE exchange_id = $1) AS selections,
    (SELECT count(*)::int FROM gift_purchases WHERE exchange_id = $1) AS purchases,
    (SELECT count(*)::int FROM anonymous_messages m JOIN assignments a ON a.id = m.assignment_id WHERE a.exchange_id = $1) AS messages,
    (SELECT count(*)::int FROM exchange_attendance WHERE exchange_id = $1) AS attendance,
    (SELECT count(*)::int FROM budget_votes WHERE exchange_id = $1) AS votes`, [g.id]);
  assert.deepEqual(kept.rows[0], { selections: 3, purchases: 1, messages: 1, attendance: 1, votes: 1 }, 'Apagar no borra nada');

  await save(g.id, g.org, { level: 'completo' });
  const back = await getMyAssignment(g.id, g.ana);
  assert.equal(back.wishes.length, receiver === g.beto ? 0 : 1);
  assert(back.receiverPreferences);
  if (receiver !== g.beto) assert.equal(back.wishes[0].isPurchasedByGiver, true, 'La marca vuelve con las ideas');
  assert.equal((await social.getAnonymousThreads(g.id, g.ana)).find((t) => t.id === thread.id).messages.length, 1);
  assert.equal((await org.getOrganization(g.id, g.org)).totals.yes, 1);
  console.log('PASS interruptores: apagar oculta ideas, fotos, gustos, mensajes, encuesta y asistencia sin borrar; encender los devuelve; el grupo ve el aviso.');

  // 5. A new draw starts without the old notice.
  await executeAndCommitDraw(g.id, g.org, 1, 'Sorteo repetido de prueba');
  assert.equal((await ex.getExchangeDetails(g.id, g.beto)).exchange.settingsNotice, null);
  console.log('PASS aviso: un sorteo nuevo deja atrás el aviso anterior.');

  // 6. Ideas for the whole group.
  const pub = await group('public');
  const pubWishes = {};
  for (const who of [pub.org, pub.ana, pub.beto]) pubWishes[who] = await share(who, pub.id, `Idea pública de ${who}`);
  await assert.rejects(() => settings.getGroupIdeas(pub.id, pub.ana), /solo quien regala/);
  assert.equal(await readWishPhoto(pub.ana, pubWishes[pub.beto]), null, 'Antes del sorteo y sin ideas públicas no se ve la foto ajena');
  await save(pub.id, pub.org, { ideasPublic: true });
  const all = await settings.getGroupIdeas(pub.id, pub.ana);
  assert.equal(all.length, 3);
  assert.equal(all.flatMap((p) => p.ideas).length, 3);
  assert(!JSON.stringify(all).includes('Purchased'), 'Sin marcas de compra');
  assert(await readWishPhoto(pub.ana, pubWishes[pub.beto]), 'Con ideas públicas, el grupo ve la foto');
  assert.equal(await readWishPhoto('nadie', pubWishes[pub.beto]), null);
  await assert.rejects(() => settings.getGroupIdeas(pub.id, 'nadie'), /disponible/);
  await save(pub.id, pub.org, { level: 'a_medida', ideas: false });
  assert.equal(await readWishPhoto(pub.ana, pubWishes[pub.beto]), null, 'Sin ideas, tampoco se ven en grupo');
  await assert.rejects(() => settings.getGroupIdeas(pub.id, pub.ana), /solo quien regala/);
  await save(pub.id, pub.org, { level: 'completo', ideasPublic: true });
  await query("UPDATE exchanges SET status = 'finalizado' WHERE id = $1", [pub.id]);
  await assert.rejects(() => settings.getGroupIdeas(pub.id, pub.ana), /cerró/);
  assert.equal(await readWishPhoto(pub.ana, pubWishes[pub.beto]), null, 'Al cerrar, las ideas públicas dejan de verse');
  await assert.rejects(() => save(pub.id, pub.org, { level: 'con_ideas' }), /ya cerró/);
  console.log('PASS ideas para todo el grupo: solo con el permiso de quien organiza, solo personas aprobadas y nunca con las marcas de compra.');

  // 6b. groupIdeasAction delivers updated list when another member shares a wish without changing settings revision.
  const freshPub = await group('freshpub');
  await recordConsent(freshPub.ana, LEGAL_CONSTANTS.VERSION, LEGAL_CONSTANTS.VERSION);
  await save(freshPub.id, freshPub.org, { ideasPublic: true });
  const revisionBefore = (await settings.getExchangeSettings(freshPub.id)).revision;
  actionUser = freshPub.ana;
  const emptyAction = await groupIdeasAction(freshPub.id);
  assert.deepEqual(emptyAction, { success: true, data: { state: 'sin_deseos_compartidos' } });
  await share(freshPub.beto, freshPub.id, 'Idea compartida después');
  assert.equal((await settings.getExchangeSettings(freshPub.id)).revision, revisionBefore);
  const updatedAction = await groupIdeasAction(freshPub.id);
  assert.equal(updatedAction.success, true);
  assert.equal(updatedAction.data?.state, 'disponible');
  if (updatedAction.data?.state === 'disponible') {
    assert.equal(updatedAction.data.people.length, 1);
    assert.equal(updatedAction.data.people[0].ideas[0].title, 'Idea compartida después');
  }
  console.log('PASS groupIdeasAction: lectura fresca tras compartir una idea sin cambio en la revisión.');

  // 6c. Simultaneous cancel / ideas-off races on toggleWishInExchange keep validation+write locked in one transaction while allowing withdrawal.
  const raceExCancel = await group('racecancel');
  const raceExIdeas = await group('raceideas');
  const keepC = (await saveWish(raceExCancel.ana, { title: 'Compartida antes de cancelar' })).wishId;
  const blockedC = (await saveWish(raceExCancel.ana, { title: 'Bloqueada al cancelar' })).wishId;
  const keepI = (await saveWish(raceExIdeas.ana, { title: 'Compartida antes de apagar' })).wishId;
  const blockedI = (await saveWish(raceExIdeas.ana, { title: 'Bloqueada al apagar' })).wishId;
  await toggleWishInExchange(raceExCancel.ana, raceExCancel.id, keepC, true);
  await toggleWishInExchange(raceExIdeas.ana, raceExIdeas.id, keepI, true);

  let settingsTxQueue = Promise.resolve();
  let inSettingsTx = false;
  let guardToggleQueries = false;
  let beforeSettingsWrite = null;
  let afterCancelLock = null;
  const settingsTxClient = {
    async query(sql, params = []) {
      if (beforeSettingsWrite && sql.includes('INSERT INTO exchange_settings')) {
        const fn = beforeSettingsWrite;
        beforeSettingsWrite = null;
        await fn();
      }
      const res = await query(sql, params);
      if (afterCancelLock && sql.includes('closed_at::text') && sql.includes('FOR UPDATE')) {
        const fn = afterCancelLock;
        afterCancelLock = null;
        await fn();
      }
      return res;
    },
  };
  setTestDbAdapter({
    async query(sql, params = []) {
      if (guardToggleQueries && !inSettingsTx) throw new Error(`Consulta fuera de transacción: ${sql}`);
      return query(sql, params);
    },
    async transaction(callback) {
      let release;
      const prev = settingsTxQueue;
      settingsTxQueue = new Promise((r) => { release = r; });
      await prev;
      inSettingsTx = true;
      await query('BEGIN');
      try {
        const res = await callback(settingsTxClient);
        await query('COMMIT');
        return res;
      } catch (err) {
        await query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        inSettingsTx = false;
        release();
      }
    },
  });
  try {
    let pendingShareCancel = null;
    afterCancelLock = async () => {
      guardToggleQueries = true;
      pendingShareCancel = toggleWishInExchange(raceExCancel.ana, raceExCancel.id, blockedC, true);
      await new Promise((r) => setTimeout(r, 15));
    };
    await ex.updateExchangeLifecycleStatus(raceExCancel.id, raceExCancel.org, 'cancelado');
    await assert.rejects(() => pendingShareCancel, /ya cerró/);
    guardToggleQueries = false;
    assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1 AND wish_id = $2', [raceExCancel.id, blockedC])).rows[0].n, 0);
    assert.equal(await toggleWishInExchange(raceExCancel.ana, raceExCancel.id, keepC, false), true);

    let pendingShareIdeas = null;
    beforeSettingsWrite = async () => {
      guardToggleQueries = true;
      pendingShareIdeas = toggleWishInExchange(raceExIdeas.ana, raceExIdeas.id, blockedI, true);
      await new Promise((r) => setTimeout(r, 15));
    };
    await save(raceExIdeas.id, raceExIdeas.org, { level: 'a_medida', ideas: false, ideasNote: 'en otro lado' });
    await assert.rejects(() => pendingShareIdeas, /otro lado/);
    guardToggleQueries = false;
    assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE exchange_id = $1 AND wish_id = $2', [raceExIdeas.id, blockedI])).rows[0].n, 0);
    assert.equal(await toggleWishInExchange(raceExIdeas.ana, raceExIdeas.id, keepI, false), true);
  } finally {
    guardToggleQueries = false;
    setTestDbAdapter({ query });
  }
  console.log('PASS toggleWishInExchange: bloqueo transaccional ante cierre/desactivación simultánea y retiro conservado.');

  // 6b. A new wish shared in several groups at once: one row, each group checked by the server on its own,
  // and retrying changes nothing where it already is.
  const multi = 'multi-persona';
  await getOrCreateProfile(multi, `${multi}@example.com`, 'Persona ficticia con varios grupos');
  const groupsOfMulti = [];
  for (const [n, extra] of [{}, {}, {}, {}, { requiresApproval: true }].entries()) {
    const owner = `multi-org-${n}`;
    await getOrCreateProfile(owner, `${owner}@example.com`, `Organiza ficticia ${n}`);
    const created = await ex.createExchangeWithInvitation(owner, { ...input, name: `Grupo ficticio ${n}`, ...extra });
    await ex.acceptInvitationAtomic(created.inviteToken, multi);
    groupsOfMulti.push({ id: created.exchangeId, org: owner });
  }
  const [open1, open2, ideasOff, closedGroup, waiting] = groupsOfMulti;
  await save(ideasOff.id, ideasOff.org, { level: 'a_medida', ideas: false });
  await ex.updateExchangeLifecycleStatus(closedGroup.id, closedGroup.org, 'cancelado');
  const attemptId = randomUUID();
  const created = await saveWish(multi, { title: 'Taza ficticia para varios grupos', clientRequestId: attemptId });
  assert.equal((await saveWish(multi, { title: 'Taza ficticia para varios grupos', clientRequestId: attemptId })).wishId, created.wishId);
  const shareOne = (exchangeId) => toggleWishInExchange(multi, exchangeId, created.wishId, true).then(() => ({ success: true }), (e) => ({ success: false, error: e.message }));
  const outcome = await shareInEach([open1.id, open2.id, ideasOff.id, closedGroup.id, waiting.id, open1.id], shareOne);
  assert.deepEqual(outcome.shared, [open1.id, open2.id]);
  assert.deepEqual(outcome.failed.map((f) => f.exchangeId), [ideasOff.id, closedGroup.id, waiting.id]);
  assert.match(outcome.failed[0].error, /otro lado/);
  assert.match(outcome.failed[1].error, /ya cerró/);
  assert.match(outcome.failed[2].error, /aprobado/);
  // Retrying, as the form does for what is pending, never duplicates the wish or its place in a group.
  assert.deepEqual((await shareInEach([open1.id, open2.id], shareOne)).shared, [open1.id, open2.id]);
  assert.equal((await query('SELECT count(*)::int AS n FROM wishes WHERE user_id = $1', [multi])).rows[0].n, 1);
  assert.equal((await query('SELECT count(*)::int AS n FROM wish_selections WHERE wish_id = $1', [created.wishId])).rows[0].n, 2);
  console.log('PASS varios destinos: un solo deseo, verificación del servidor por grupo (ideas apagadas, cerrado, sin aprobar) y reintentos sin duplicar.');

  // 7. Personal link (someone who opens their papelito without an account).
  const pl = await group('link');
  const personal = await selected.addRepresented(pl.id, pl.ana, 'Persona ficticia', true, 'personal');
  for (const who of [pl.org, pl.ana, pl.beto, pl.caro]) await share(who, pl.id, `Idea de ${who}`);
  const token = (await links.createPersonalLink(pl.id, pl.ana, personal)).path.split('#')[1];
  await executeAndCommitDraw(pl.id, pl.org, 0);
  const opened = (await links.openPersonalLink(token)).papelito;
  const linkWish = opened.wishes[0]?.id;
  if (linkWish) assert(await links.readPersonalLinkPhoto(token, linkWish));
  const linkOff = await save(pl.id, pl.org, { level: 'a_medida', ideas: false, ideasNote: 'en la reunión' });
  const reopened = (await links.openPersonalLink(token)).papelito;
  assert.deepEqual([reopened.ideasEnabled, reopened.ideasNote, reopened.wishes.length, reopened.settingsNotice], [false, 'en la reunión', 0, linkOff.notice]);
  if (linkWish) {
    assert.equal(await links.readPersonalLinkPhoto(token, linkWish), null);
    await assert.rejects(() => links.choosePersonalLinkWish(token, linkWish, true, reopened.assignmentId), /otro lado/);
  }
  await assert.rejects(() => selected.representedWish(pl.id, pl.ana, personal, 'Otra idea'), /otro lado/);
  console.log('PASS enlace personal: respeta las ideas apagadas, muestra dónde se comparten y el aviso.');

  // 8. Photos: metadata removed without the image service, and detailed photos get smaller.
  const withExif = await sharp({ create: { width: 64, height: 48, channels: 3, background: '#a33' } })
    .jpeg({ quality: 80 }).withMetadata({ exif: { IFD0: { Copyright: 'dato privado ficticio' } } }).toBuffer();
  assert(withExif.includes(Buffer.from('dato privado ficticio')));
  const stripped = Buffer.from(stripJpegMetadata(withExif));
  assert(!stripped.includes(Buffer.from('dato privado ficticio')), 'Sin metadatos');
  assert(!stripped.includes(Buffer.from('Exif')));
  const meta = await sharp(stripped).metadata();
  assert.deepEqual([meta.width, meta.height, meta.exif], [64, 48, undefined]);
  const wide = await sharp({ create: { width: 1200, height: 10, channels: 3, background: '#fff' } }).jpeg().toBuffer();
  assert.equal(stripJpegMetadata(wide), null, 'Demasiado grande para guardar sin procesar');
  assert.equal(stripJpegMetadata(Buffer.from('no es una foto')), null);
  const noisy = await sharp(randomBytes(800 * 800 * 3), { raw: { width: 800, height: 800, channels: 3 } }).jpeg({ quality: 85 }).toBuffer();
  assert(noisy.byteLength < 1024 * 1024);
  const normalized = await normalizeWishImage(noisy);
  assert(normalized.byteLength <= MAX_STORED_PHOTO_BYTES, 'Una foto con mucho detalle se achica en vez de rechazarse');
  await assert.rejects(() => normalizeWishImage(Buffer.from('GIF89a')), /JPG, PNG o WebP/);
  console.log('PASS fotos: sin metadatos aunque falle el servicio de imágenes y achicadas hasta caber.');
} finally {
  mock.restoreAll();
  await pg.close();
}
