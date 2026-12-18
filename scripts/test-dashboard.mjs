// Datos del tablero «Mis intercambios»: autoridad, estado propio del papelito,
// privacidad y cantidad de consultas. Solo identidades sintéticas sobre PGlite.
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { register } from "node:module";
import { PGlite } from "@electric-sql/pglite";

register("./ts-loader.mjs", import.meta.url);
process.env.NODE_ENV = "test";
process.env.INVITATION_TOKEN_SECRET = randomBytes(32).toString("hex");

const { setTestDbAdapter } = await import("../src/lib/db/client.ts");
const {
  createExchangeWithInvitation,
  acceptInvitationAtomic,
  manageMemberStatus,
  getMyExchanges,
  transferExchangeOrganizer,
} = await import("../src/lib/repositories/exchanges.ts");
const { getOrCreateProfile, recordConsent, getLatestConsentStatus } =
  await import("../src/lib/repositories/profiles.ts");
const { saveWish, toggleWishInExchange } =
  await import("../src/lib/repositories/wishes.ts");
const { executeAndCommitDraw } = await import("../src/lib/repositories/draw.ts");
const { revealAssignment } = await import("../src/lib/repositories/assignments.ts");
const { readAppSnapshot } = await import("../src/lib/repositories/app-snapshot.ts");
const { LEGAL_CONSTANTS } = await import("../src/lib/legal/constants.ts");
const { nextAction, buildDashboard } = await import("../src/lib/dashboard/next-action.ts");
const { exchangeStage } = await import("../src/lib/dashboard/exchange-stage.ts");

const pg = new PGlite();
let queries = 0;
for (const file of fs.readdirSync(new URL("../neon/migrations/", import.meta.url)).sort())
  await pg.exec(fs.readFileSync(new URL(`../neon/migrations/${file}`, import.meta.url), "utf8"));
setTestDbAdapter({
  async query(sql, params = []) {
    queries++;
    const r = await pg.query(sql, params);
    return { rows: r.rows, rowCount: r.rows.length || r.affectedRows || 0 };
  },
});

async function person(label) {
  const id = randomUUID();
  await getOrCreateProfile(id, `${label}@example.com`, label);
  await recordConsent(id, LEGAL_CONSTANTS.VERSION, LEGAL_CONSTANTS.VERSION, null, "synthetic-dashboard");
  return id;
}
const group = (owner, name) =>
  createExchangeWithInvitation(owner, {
    name,
    description: "",
    eventDate: "2099-12-24",
    registrationDeadline: "2099-12-17",
    budgetAmount: 10000,
    currency: "CRC",
    suggestedTheme: "general",
    selectedTheme: "general",
    requiresApproval: true,
  });
const summary = async (userId, exchangeId) =>
  (await getMyExchanges(userId)).find((item) => item.id === exchangeId);

try {
  const [owner, ana, beto, carla, pendiente, rechazada] = await Promise.all(
    ["Dueña", "Ana", "Beto", "Carla", "Pendiente", "Rechazada"].map(person),
  );
  const { exchangeId, inviteToken } = await group(owner, "Grupo principal");
  for (const id of [ana, beto, carla, pendiente, rechazada])
    assert.equal((await acceptInvitationAtomic(inviteToken, id)).status, "pending");
  for (const id of [ana, beto, carla]) await manageMemberStatus(exchangeId, id, "approved", owner);
  await manageMemberStatus(exchangeId, rechazada, "rejected", owner);

  // Conteo de solicitudes: solo para quien organiza hoy.
  assert.equal((await summary(owner, exchangeId)).pendingRequestCount, 1);
  assert.equal((await summary(ana, exchangeId)).pendingRequestCount, 0);
  assert.equal((await summary(pendiente, exchangeId)).pendingRequestCount, 0);

  // Antes del sorteo nadie tiene papelito, sin importar la membresía.
  for (const id of [owner, ana, pendiente, rechazada])
    assert.equal((await summary(id, exchangeId)).ownPaperState, "sin_asignacion");
  assert.equal((await summary(pendiente, exchangeId)).memberStatus, "pending");
  assert.equal((await summary(rechazada, exchangeId)).memberStatus, "rejected");

  // Deseos propios elegidos para este grupo, no los del resto.
  const wish = await saveWish(ana, { title: "Un libro" });
  await saveWish(ana, { title: "Idea sin compartir" });
  await toggleWishInExchange(ana, exchangeId, wish.wishId, true);
  assert.equal((await summary(ana, exchangeId)).myWishCount, 1);
  assert.equal((await summary(beto, exchangeId)).myWishCount, 0);

  // Sorteo: la organizadora también participa y recibe su propio estado.
  await executeAndCommitDraw(exchangeId, owner, 0);
  for (const id of [owner, ana, beto, carla])
    assert.equal((await summary(id, exchangeId)).ownPaperState, "sin_abrir");
  for (const id of [pendiente, rechazada])
    assert.equal((await summary(id, exchangeId)).ownPaperState, "sin_asignacion");

  // Abrir el propio no cambia el de nadie más.
  await revealAssignment(exchangeId, ana);
  assert.equal((await summary(ana, exchangeId)).ownPaperState, "abierto");
  assert.equal((await summary(beto, exchangeId)).ownPaperState, "sin_abrir");
  assert.equal((await summary(owner, exchangeId)).ownPaperState, "sin_abrir");

  // Sorteo repetido: lo abierto en la versión anterior ya no cuenta.
  await executeAndCommitDraw(exchangeId, owner, 1, "Se repite por prueba");
  assert.equal((await summary(ana, exchangeId)).ownPaperState, "sin_abrir");

  // Membresía que deja de estar aprobada: una asignación vigente no produce aviso.
  await pg.query(`UPDATE memberships SET status = 'rejected' WHERE exchange_id = $1 AND user_id = $2`, [exchangeId, carla]);
  assert.equal((await summary(carla, exchangeId)).ownPaperState, "sin_asignacion");
  await pg.query(`UPDATE memberships SET status = 'pending' WHERE exchange_id = $1 AND user_id = $2`, [exchangeId, carla]);
  assert.equal((await summary(carla, exchangeId)).ownPaperState, "sin_asignacion");
  await pg.query(`UPDATE memberships SET status = 'approved' WHERE exchange_id = $1 AND user_id = $2`, [exchangeId, carla]);
  assert.equal((await summary(carla, exchangeId)).ownPaperState, "sin_abrir");

  // Aprobada después del sorteo, sin fila en la versión actual: tampoco hay aviso.
  await pg.query(`UPDATE memberships SET status = 'approved' WHERE exchange_id = $1 AND user_id = $2`, [exchangeId, pendiente]);
  assert.equal((await summary(pendiente, exchangeId)).ownPaperState, "sin_asignacion");
  await pg.query(`UPDATE memberships SET status = 'pending' WHERE exchange_id = $1 AND user_id = $2`, [exchangeId, pendiente]);

  // Un grupo cerrado deja de ofrecer el papelito aunque la asignación exista.
  await pg.query(`UPDATE exchanges SET status = 'finalizado' WHERE id = $1`, [exchangeId]);
  assert.equal((await summary(beto, exchangeId)).ownPaperState, "sin_asignacion");
  await pg.query(`UPDATE exchanges SET status = 'sorteado' WHERE id = $1`, [exchangeId]);

  // El tablero recibe el estado y nada del destinatario ni de otras aperturas.
  const receivers = await pg.query(`SELECT receiver_id FROM assignments WHERE exchange_id = $1`, [exchangeId]);
  const payload = JSON.stringify(await getMyExchanges(ana));
  for (const { receiver_id } of receivers.rows) if (receiver_id !== ana) assert.ok(!payload.includes(receiver_id), "no expone destinatarios");
  assert.deepEqual(
    Object.keys((await getMyExchanges(ana))[0]).filter((key) => /receiver|giver|assign|reveal/i.test(key)),
    [],
  );

  // Transferencia: la autoridad sigue al organizador actual aunque quede un dato viejo.
  const { exchangeId: transferred, inviteToken: transferToken } = await group(owner, "Grupo transferido");
  for (const id of [ana, pendiente]) await acceptInvitationAtomic(transferToken, id);
  await manageMemberStatus(transferred, ana, "approved", owner);
  await transferExchangeOrganizer(transferred, owner, ana);
  assert.equal((await summary(owner, transferred)).pendingRequestCount, 0);
  assert.equal((await summary(owner, transferred)).isOrganizer, false);
  assert.equal((await summary(ana, transferred)).pendingRequestCount, 1);
  assert.equal((await summary(ana, transferred)).isOrganizer, true);
  await pg.query(`UPDATE memberships SET is_organizer = true WHERE exchange_id = $1 AND user_id = $2`, [transferred, owner]);
  assert.equal((await summary(owner, transferred)).pendingRequestCount, 0, "is_organizer viejo no da autoridad");
  assert.equal((await summary(owner, transferred)).isOrganizer, false);
  await pg.query(`UPDATE memberships SET is_organizer = false WHERE exchange_id = $1 AND user_id = $2`, [transferred, owner]);

  // El mismo grupo antes y después del sorteo: la solicitud sigue en la base, pero
  // solo se ofrece revisarla mientras quien organiza todavía puede gestionarla.
  const [dueno, uno, dos, tardia] = await Promise.all(["Dueño", "Uno", "Dos", "Tardía"].map(person));
  const { exchangeId: lateGroup, inviteToken: lateToken } = await group(dueno, "Grupo con solicitud tardía");
  for (const id of [uno, dos, tardia]) await acceptInvitationAtomic(lateToken, id);
  for (const id of [uno, dos]) await manageMemberStatus(lateGroup, id, "approved", dueno);
  const boardFor = async (userId) => {
    const item = await summary(userId, lateGroup);
    const exchange = {
      ...item,
      isCurrentUserOrganizer: item.isOrganizer,
      currentUserMemberStatus: item.memberStatus,
      participants: [],
      minParticipants: 3,
    };
    const today = "2026-11-04";
    return { item, action: nextAction(exchange, today), board: buildDashboard([exchange], today) };
  };
  const antes = await boardFor(dueno);
  assert.equal(antes.item.pendingRequestCount, 1);
  assert.equal(antes.action.kind, "review_requests", "antes del sorteo se ofrece revisar");
  assert.equal(antes.action.text, "Revisar 1 solicitud");

  await executeAndCommitDraw(lateGroup, dueno, 0);
  await revealAssignment(lateGroup, dueno);
  const despues = await boardFor(dueno);
  assert.equal(despues.item.pendingRequestCount, 1, "el dato sigue: lo que cambia es lo que se ofrece");
  assert.equal(despues.item.ownPaperState, "abierto");
  assert.equal(despues.action.kind, "add_wishes", "sin solicitudes que gestionar, sigue la tarea propia");
  assert.ok(despues.board.tasks.every((task) => task.action.kind !== "review_requests"));
  assert.equal(despues.board.envelope, null, "con el papelito abierto no hay sobre");

  const ownWish = await saveWish(dueno, { title: "Un cuaderno" });
  await toggleWishInExchange(dueno, lateGroup, ownWish.wishId, true);
  const alDia = await boardFor(dueno);
  assert.equal(alDia.action.kind, "none");
  assert.equal(alDia.action.text, "Papelito abierto");
  assert.deepEqual(alDia.board.tasks, []);
  assert.equal(alDia.board.pendingCount, 0, "una solicitud que ya no se puede gestionar no cuenta como pendiente");

  // Las reglas de aprobación no cambian: el servidor sigue rechazando y nada se mueve.
  await assert.rejects(manageMemberStatus(lateGroup, tardia, "approved", dueno), /sorteo/);
  await assert.rejects(manageMemberStatus(lateGroup, tardia, "rejected", dueno), /sorteo/);
  assert.equal((await summary(tardia, lateGroup)).memberStatus, "pending");
  assert.equal((await boardFor(dueno)).item.pendingRequestCount, 1);

  // Privacidad: abrir el propio no revela al destinatario ni las aperturas ajenas.
  const lateReceivers = await pg.query(`SELECT receiver_id FROM assignments WHERE exchange_id = $1`, [lateGroup]);
  const boardPayload = JSON.stringify(await getMyExchanges(dueno));
  for (const { receiver_id } of lateReceivers.rows) {
    if (receiver_id !== dueno) assert.ok(!boardPayload.includes(receiver_id), "el tablero no expone destinatarios");
  }
  for (const id of [uno, dos]) assert.equal((await summary(id, lateGroup)).ownPaperState, "sin_abrir");
  for (const id of [uno, dos]) assert.equal((await summary(id, lateGroup)).pendingRequestCount, 0);

  // De 6 a 20 grupos: la misma cantidad de consultas, sin y con detalle abierto.
  const [volumen, otra] = await Promise.all(["Volumen", "Otra"].map(person));
  const consent = await getLatestConsentStatus(volumen);
  const created = [];
  const addGroups = async (until) => {
    while (created.length < until) {
      const made = await group(volumen, `Grupo ${created.length + 1}`);
      await acceptInvitationAtomic(made.inviteToken, otra);
      created.push(made.exchangeId);
    }
  };
  const measure = async (run) => {
    const before = queries;
    const result = await run();
    return { count: queries - before, result };
  };
  await addGroups(6);
  const list6 = await measure(() => readAppSnapshot(volumen, consent));
  const detail6 = await measure(() => readAppSnapshot(volumen, consent, created[0]));
  const only6 = await measure(() => getMyExchanges(volumen));
  assert.equal(list6.result.exchanges.length, 6);
  await addGroups(20);
  const list20 = await measure(() => readAppSnapshot(volumen, consent));
  const detail20 = await measure(() => readAppSnapshot(volumen, consent, created[0]));
  const only20 = await measure(() => getMyExchanges(volumen));
  assert.equal(list20.result.exchanges.length, 20);
  assert.equal(only6.count, 1, "getMyExchanges es una sola consulta");
  assert.equal(only20.count, only6.count);
  assert.equal(list20.count, list6.count, "tablero solo: misma cantidad con 6 y 20 grupos");
  assert.equal(detail20.count, detail6.count, "con detalle abierto: misma cantidad con 6 y 20 grupos");
  assert.equal(list20.result.exchanges.every((item) => item.pendingRequestCount === 1), true);

  console.log(`PASS datos del tablero: autoridad, papelito propio, privacidad. Consultas: tablero ${list6.count}=${list20.count}, con detalle ${detail6.count}=${detail20.count}.`);
} finally {
  setTestDbAdapter(null);
  await pg.close();
}

// Regla de siguiente acción: pura, con el calendario de Costa Rica como entrada.
const TODAY = "2026-11-04";
const make = (over = {}) => ({
  id: over.id ?? randomUUID(),
  name: "Grupo",
  description: "",
  eventDate: "2026-12-24",
  registrationDeadline: "2026-12-01",
  timezone: "America/Costa_Rica",
  budgetAmount: 1,
  currency: "CRC",
  status: "inscripcion_abierta",
  suggestedTheme: "general",
  selectedTheme: "general",
  organizerName: "Quien organiza",
  isCurrentUserOrganizer: false,
  inviteCode: "",
  requiresApproval: true,
  participants: [],
  minParticipants: 3,
  participantCount: 5,
  currentUserMemberStatus: "approved",
  pendingRequestCount: 0,
  myWishCount: 1,
  ownPaperState: "sin_asignacion",
  ...over,
});
const organizer = (over = {}) => make({ isCurrentUserOrganizer: true, ...over });
const kind = (over, builder = make, today = TODAY) => nextAction(builder(over), today).kind;

// Papelito: solo una membresía aprobada, grupo sorteado y estado propio sin abrir.
assert.equal(kind({ status: "sorteado", ownPaperState: "sin_abrir" }), "open_paper");
assert.equal(kind({ status: "sorteado", ownPaperState: "sin_abrir" }, organizer), "open_paper", "quien organiza también abre el suyo");
assert.equal(kind({ status: "sorteado", ownPaperState: "abierto" }), "none");
assert.equal(kind({ status: "sorteado", ownPaperState: "sin_asignacion" }), "none");
assert.equal(kind({ status: "sorteado", ownPaperState: "sin_abrir", currentUserMemberStatus: "pending" }), "none");
assert.equal(kind({ status: "sorteado", ownPaperState: "sin_abrir", currentUserMemberStatus: "rejected" }), "none");
assert.equal(kind({ status: "finalizado", ownPaperState: "sin_abrir" }), "none");

// Membresía sin aprobar: nunca hay tarea y el estado se dice con texto.
assert.equal(nextAction(make({ currentUserMemberStatus: "pending", myWishCount: 0 }), TODAY).isTask, false);
assert.match(nextAction(make({ currentUserMemberStatus: "pending" }), TODAY).text, /aprob/i);
assert.match(nextAction(make({ currentUserMemberStatus: "rejected" }), TODAY).text, /no aprobada/i);

// Prioridad del organizador.
assert.equal(nextAction(organizer({ pendingRequestCount: 3 }), TODAY).text, "Revisar 3 solicitudes");
assert.equal(nextAction(organizer({ pendingRequestCount: 1 }), TODAY).text, "Revisar 1 solicitud");
assert.equal(nextAction(organizer({ participantCount: 2 }), TODAY).text, "Invitar: falta 1 persona");
assert.equal(nextAction(organizer({ participantCount: 1 }), TODAY).text, "Invitar: faltan 2 personas");
assert.equal(kind({ participantCount: 2, minParticipants: 1 }, organizer), "invite", "el mínimo real del sorteo es 3");
assert.equal(kind({ participantCount: 5, minParticipants: 8 }, organizer), "invite");

// «Revisar sorteo»: invita a mirar, no promete un sorteo válido.
const review = nextAction(organizer({ registrationDeadline: "2026-11-05" }), TODAY);
assert.equal(review.kind, "review_draw");
assert.equal(review.text, "Revisar sorteo");
assert.doesNotMatch(`${review.text} ${review.due}`, /list|válid|podés sortear|pueden sortear/i);
assert.equal(kind({ registrationDeadline: "2026-11-11" }, organizer), "review_draw", "a siete días");
const far = nextAction(organizer({ registrationDeadline: "2026-11-12" }), TODAY);
assert.equal(far.kind, "none", "a ocho días no hace falta revisarlo");
assert.equal(far.isTask, false);

// Último día de inscripción y día siguiente, por fecha de Costa Rica.
const lastDay = nextAction(organizer({ registrationDeadline: TODAY }), TODAY);
assert.equal(lastDay.kind, "review_draw");
assert.match(lastDay.due, /cierra hoy/i);
assert.equal(lastDay.urgent, true);
const dayAfter = nextAction(organizer({ registrationDeadline: "2026-11-03" }), TODAY);
assert.equal(dayAfter.kind, "review_draw");
assert.match(dayAfter.due, /venció/i);
assert.equal(kind({ registrationDeadline: "2026-11-03", participantCount: 2 }, organizer), "review_expired");
assert.equal(kind({ registrationDeadline: TODAY, participantCount: 2 }, organizer), "invite", "el último día todavía se puede invitar");

// Deseos propios: para todos, sin tapar las tareas de organización.
assert.equal(kind({ myWishCount: 0 }), "add_wishes");
assert.equal(kind({ myWishCount: 0, pendingRequestCount: 2 }, organizer), "review_requests");
assert.equal(kind({ myWishCount: 0, registrationDeadline: "2026-12-20" }, organizer), "add_wishes");
assert.equal(kind({ myWishCount: 0, status: "sorteado", ownPaperState: "abierto" }), "add_wishes");
assert.equal(kind({ myWishCount: 1 }), "none");

// Después de la entrega solo quien organiza tiene algo pendiente.
assert.equal(kind({ status: "sorteado", ownPaperState: "abierto", eventDate: "2026-11-01" }, organizer), "close_group");
assert.equal(kind({ status: "sorteado", ownPaperState: "abierto", eventDate: "2026-11-01" }), "none");
assert.equal(kind({ status: "sorteado", ownPaperState: "abierto", eventDate: TODAY }, organizer), "none", "el día de la entrega todavía no");

// Tablero: sobre único, sin repetir su tarea, orden por próximo vencimiento y archivo aparte.
const board = buildDashboard([
  make({ id: "navidad", name: "Navidad", status: "sorteado", ownPaperState: "sin_abrir", eventDate: "2026-12-24" }),
  make({ id: "posterior", name: "Posterior", status: "sorteado", ownPaperState: "sin_abrir", eventDate: "2027-01-10" }),
  organizer({ id: "oficina", name: "Oficina", pendingRequestCount: 3, registrationDeadline: "2026-11-20", eventDate: "2026-12-12" }),
  organizer({ id: "futbol", name: "Fútbol", registrationDeadline: "2026-11-05", eventDate: "2026-12-05" }),
  make({ id: "espera", name: "Espera", currentUserMemberStatus: "pending", registrationDeadline: "2026-11-09", eventDate: "2026-12-30" }),
  make({ id: "pasado", name: "Pasado", status: "sorteado", ownPaperState: "abierto", eventDate: "2026-10-01" }),
  make({ id: "cerrado", name: "Cerrado", status: "finalizado" }),
  make({ id: "cancelado", name: "Cancelado", status: "cancelado" }),
  make({ id: "rechazado", name: "Rechazado", currentUserMemberStatus: "rejected" }),
], TODAY);
assert.equal(board.envelope?.id, "navidad", "el sobre es el papelito sin abrir más próximo");
assert.deepEqual(board.tasks.map((task) => task.exchange.id), ["futbol", "oficina", "posterior"]);
assert.deepEqual(board.active.map((item) => item.exchange.id), ["futbol", "espera", "oficina", "navidad", "posterior", "pasado"]);
assert.deepEqual(board.archive.map((item) => item.exchange.id).sort(), ["cancelado", "cerrado", "rechazado"]);
assert.equal(board.pendingCount, 4, "el sobre también cuenta como pendiente");
assert.equal(board.showRoleFilter, true);

const noPaper = buildDashboard([organizer({ id: "a" }), organizer({ id: "b" })], TODAY);
assert.equal(noPaper.envelope, null, "sin papelito propio no hay sobre");
assert.equal(noPaper.showRoleFilter, false, "el filtro de rol no aporta si todos son del mismo rol");
const noApproved = buildDashboard([make({ id: "a", status: "sorteado", ownPaperState: "sin_abrir", currentUserMemberStatus: "pending" })], TODAY);
assert.equal(noApproved.envelope, null);
assert.deepEqual(noApproved.tasks, []);

console.log("PASS regla de siguiente acción y armado del tablero.");

// Etapa del detalle: una sola acción destacada, alineada con el tablero.
const people = (approved, pending = 0) => [
  ...Array.from({ length: approved }, (_, i) => ({ id: `a${i}`, alias: `A${i}`, avatarColor: "#000", isOrganizer: i === 0, isReady: true, joinedAt: "2026-10-01" })),
  ...Array.from({ length: pending }, (_, i) => ({ id: `p${i}`, alias: `P${i}`, avatarColor: "#000", isOrganizer: false, isReady: false, joinedAt: "2026-10-01", status: "pending" })),
];
const stageOf = (over, builder = make, today = TODAY) => exchangeStage(builder(over), today);
const paper = { exchangeId: "x", giverId: "a0", receiverId: "a1", receiverName: "Persona", receiverAlias: "Persona", receiverAvatarColor: "#000", budgetAmount: 1, currency: "CRC", wishes: [] };

// Después del sorteo, abrir el papelito va primero, también para quien organiza.
let st = stageOf({ status: "sorteado", assignment: { ...paper, revealed: false } }, organizer);
assert.deepEqual([st.key, st.label, st.action?.kind, st.action?.label], ["paper_ready", "Papelito disponible", "open_paper", "Abrir mi papelito"]);
st = stageOf({ status: "sorteado", assignment: { ...paper, revealed: true } });
assert.deepEqual([st.key, st.action?.kind], ["paper_open", "view_paper"]);
st = stageOf({ status: "sorteado", assignment: { ...paper, revealed: true }, myWishCount: 0 });
assert.equal(st.action?.kind, "add_wishes", "con el papelito abierto, faltan sus propias ideas");
st = stageOf({ status: "sorteado", ownPaperState: "abierto", eventDate: "2026-11-01" }, organizer);
assert.deepEqual([st.key, st.action?.kind], ["delivered", "close_group"]);

// Inscripción: invitar, revisar solicitudes, sortear o mover el cierre.
st = stageOf({ participants: people(1) }, organizer);
assert.deepEqual([st.label, st.title, st.action?.kind, st.secondary], ["Inscribiéndose", "Faltan 2 para sortear.", "invite", undefined]);
st = stageOf({ participants: people(4), participantCount: 4 }, organizer);
assert.deepEqual([st.key, st.label, st.title, st.action?.kind], ["ready_to_draw", "Listo para sortear", "Ya pueden sortear.", "prepare_draw"]);
st = stageOf({ participants: people(4, 3), participantCount: 4, pendingRequestCount: 3 }, organizer);
assert.deepEqual([st.action?.kind, st.action?.label, st.secondary?.kind], ["review_requests", "Revisar 3 solicitudes", "prepare_draw"], "con gente suficiente, el sorteo sigue a un paso");
st = stageOf({ participants: people(1, 2), participantCount: 1, pendingRequestCount: 2 }, organizer);
assert.deepEqual([st.action?.kind, st.secondary], ["review_requests", undefined], "sin gente suficiente no se ofrece sortear");
// Encuesta de presupuesto abierta: el servidor rechaza el sorteo, así que la etapa lleva a cerrarla.
const withPoll = (over, poll = "open") => exchangeStage(organizer(over), TODAY, { budgetPoll: poll });
st = withPoll({ participants: people(4), participantCount: 4 });
assert.deepEqual([st.key, st.label, st.title, st.action?.kind, st.action?.label, st.secondary], ["budget_poll_open", "Encuesta abierta", "Falta cerrar la encuesta de presupuesto.", "close_budget_poll", "Ir a la encuesta", undefined]);
st = withPoll({ participants: people(4, 3), participantCount: 4, pendingRequestCount: 3 });
assert.deepEqual([st.action?.kind, st.secondary?.kind, st.secondary?.label], ["close_budget_poll", "review_requests", "Revisar 3 solicitudes"], "las solicitudes siguen a mano");
for (const candidate of [st, withPoll({ participants: people(4), participantCount: 4 })])
  assert.ok(candidate.action?.kind !== "prepare_draw" && candidate.secondary?.kind !== "prepare_draw", "con la encuesta abierta no se ofrece sortear");
st = withPoll({ participants: people(4), participantCount: 4 }, "none");
assert.deepEqual([st.key, st.action?.kind], ["ready_to_draw", "prepare_draw"], "al cerrar la encuesta o apagar la reunión vuelve «Preparar sorteo»");
st = withPoll({ participants: people(1), participantCount: 1 });
assert.deepEqual([st.title, st.action?.kind], ["Faltan 2 para sortear.", "invite"], "sin gente suficiente, invitar sigue primero");
assert.equal(exchangeStage(make({ participants: people(4), myWishCount: 1 }), TODAY, { budgetPoll: "open" }).key, "waiting_draw", "quien participa no ve acciones de quien organiza");
// Sin respuesta todavía o con la lectura fallida no se sabe si la encuesta sigue abierta: nunca «Listo para sortear».
st = withPoll({ participants: people(4), participantCount: 4 }, "checking");
assert.deepEqual([st.key, st.label, st.title, st.action, st.secondary], ["checking_budget_poll", "Revisando", "Revisando la encuesta de presupuesto…", null, undefined]);
st = withPoll({ participants: people(4), participantCount: 4 }, "failed");
assert.deepEqual([st.key, st.label, st.action?.kind, st.action?.label], ["budget_poll_unknown", "Sin confirmar", "retry_budget_poll", "Volver a intentar"]);
for (const unknown of ["checking", "failed"]) {
  const pending = withPoll({ participants: people(4, 3), participantCount: 4, pendingRequestCount: 3 }, unknown);
  assert.equal(pending.secondary?.kind, "review_requests", `${unknown}: las solicitudes siguen a mano`);
  for (const candidate of [pending, withPoll({ participants: people(4), participantCount: 4 }, unknown)]) {
    assert.notEqual(candidate.label, "Listo para sortear");
    assert.ok(candidate.action?.kind !== "prepare_draw" && candidate.secondary?.kind !== "prepare_draw", `${unknown}: no se ofrece sortear`);
  }
}
st = stageOf({ participants: people(1), registrationDeadline: "2026-11-01" }, organizer);
assert.deepEqual([st.label, st.action?.kind], ["Inscripción vencida", "change_deadline"]);

// Participantes: deseos mientras esperan; nunca una acción que no les toca.
st = stageOf({ participants: people(4), myWishCount: 0 });
assert.deepEqual([st.key, st.action?.kind], ["enrolling", "add_wishes"]);
st = stageOf({ participants: people(4), myWishCount: 0, settings: { level: "solo_sorteo", ideas: false, tastes: false, messages: false, gathering: false, ideasPublic: false, ideasNote: "", revision: 1 } });
assert.deepEqual([st.key, st.action], ["waiting_draw", null], "con las ideas apagadas no se piden deseos");
st = stageOf({ participants: people(4), currentUserMemberStatus: "pending" });
assert.deepEqual([st.key, st.label, st.action?.kind], ["pending_approval", "Esperando aprobación", "check_access"]);
assert.equal(stageOf({ currentUserMemberStatus: "rejected" }).action, null);
for (const status of ["finalizado", "cancelado"]) {
  st = stageOf({ status, ownPaperState: "sin_abrir" }, organizer);
  assert.deepEqual([st.key, st.action], ["closed", null]);
  assert.match(st.detail, /12 meses/);
}
console.log("PASS etapa del intercambio: una acción destacada por etapa, coherente con el tablero.");

// Aviso del sorteo: si quien organiza lo repitió, se dice con claridad y se pide abrir de nuevo el papelito.
const { drawNoticeText } = await import("../src/lib/dashboard/draw-notice.ts");
const repeated = { status: "sorteado", currentDrawVersion: 3, drawNotice: "  Ahora sí con restricciones " };
assert.equal(drawNoticeText({ ...repeated, paper: "sin_abrir" }), "Quien organiza repitió el sorteo («Ahora sí con restricciones»), así que tu papelito puede haber cambiado: abrilo de nuevo.");
assert.equal(drawNoticeText({ ...repeated, paper: "abierto" }), "Quien organiza repitió el sorteo («Ahora sí con restricciones»). Tu papelito es el que abriste después de ese cambio.");
assert.equal(drawNoticeText({ ...repeated, paper: "sin_asignacion" }), "Quien organiza repitió el sorteo («Ahora sí con restricciones»).");
const deleted = "Un participante eliminó su cuenta; el sorteo anterior quedó invalidado y debe repetirse con los participantes activos.";
assert.equal(drawNoticeText({ status: "inscripcion_abierta", currentDrawVersion: 1, drawNotice: deleted, paper: "sin_asignacion" }), deleted, "otros avisos se muestran tal cual");
assert.equal(drawNoticeText({ status: "sorteado", currentDrawVersion: 1, drawNotice: null, paper: "abierto" }), null);
assert.equal(drawNoticeText({ status: "sorteado", currentDrawVersion: 2, drawNotice: "   ", paper: "abierto" }), null);
console.log("PASS aviso del sorteo repetido: claro y con el paso a seguir.");
