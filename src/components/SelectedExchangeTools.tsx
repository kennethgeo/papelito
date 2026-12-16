'use client';
import { useEffect, useRef, useState } from 'react';
import { useOptionalRealData } from '@/context/RealDataContext';
import { budgetPollAction, changeBudgetPollAction, representedAction, addRepresentedAction, representedWishAction, removeRepresentedAction, deleteRepresentedWishAction, revealRepresentedAction, setRepresentedAccessAction, createPersonalLinkAction } from '@/lib/data/selected-actions';
import { formatTimestamp } from '@/lib/date/timestamps';
import { callServerAction, callServerRead } from '@/lib/client-actions';
import { formatMoney } from '@/lib/event-dates';
import { ideasElsewhere } from '@/lib/exchange-settings';
import type { Exchange } from '@/types';
import type { getBudgetPoll, getRepresented } from '@/lib/repositories/selected-features';
import { NameEditor } from './NameEditor';
import { renameRepresentedAction } from '@/lib/data/name-actions';

type Poll = Awaited<ReturnType<typeof getBudgetPoll>>;

/** Id of the poll's budget field (organizer) and of its summary, so the page can lead to them. */
export const POLL_CONTROL_ID = 'presupuesto-encuesta';
export const POLL_SECTION_ID = 'encuesta-presupuesto';

type PollRead = { success: boolean; data?: Poll; error?: string };
const POLL_READ_ERROR = 'No pudimos revisar la encuesta de presupuesto. Revisá la conexión e intentá de nuevo.';
const DEMO_POLLS_URL = '/demo-data/encuestas.json';

/**
 * The demo's poll: fictitious starting polls read over the network, like the
 * real one, with what this browser changed on top.
 */
async function readDemoBudgetPoll(exchangeId: string): Promise<PollRead> {
  try {
    const response = await fetch(DEMO_POLLS_URL, { cache: 'no-store' });
    if (!response.ok) return { success: false, error: POLL_READ_ERROR };
    const polls = (await response.json()) as Record<string, Poll>;
    let local: Poll | undefined;
    try { const saved = localStorage.getItem(`papelito-poll:${exchangeId}`); if (saved) local = JSON.parse(saved); } catch {}
    return { success: true, data: local ?? polls?.[exchangeId] ?? null };
  } catch {
    return { success: false, error: POLL_READ_ERROR };
  }
}

/**
 * «off»: not read (the person is not approved, or «Encuesta de presupuesto y
 * asistencia» is off). «checking»: no answer yet. «failed»: the read failed,
 * so whether it is open is unknown. «ready»: `poll` is the answer (null when
 * there is none).
 */
export type BudgetPollStatus = 'off' | 'checking' | 'ready' | 'failed';

/**
 * The group's budget poll, read once for the whole exchange page: the stage
 * needs to know whether it is still open, because the server does not let
 * anyone draw while it is, and must not guess while the answer is unknown.
 * Read again after each refresh of the group (keeping the last answer
 * meanwhile) and after any change to how the exchange works (forgetting it).
 */
export function useBudgetPoll(exchange: Exchange | null | undefined, enabled: boolean) {
  const real = useOptionalRealData();
  const isReal = !!real;
  const synced = real?.lastSyncedAt ?? null;
  const exchangeId = enabled ? exchange?.id ?? '' : '';
  // An answer belongs to one exchange and one version of its settings.
  const key = exchangeId ? `${exchangeId}:${exchange?.settings?.revision ?? 0}` : '';
  const [answer, setAnswer] = useState<{ key: string; read: PollRead } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  useEffect(() => {
    if (!key) return;
    const request = ++latest.current;
    let active = true;
    queueMicrotask(async () => {
      if (!active) return;
      let read: PollRead;
      try {
        read = isReal ? await callServerRead(() => budgetPollAction(exchangeId), 'la encuesta de presupuesto') : await readDemoBudgetPoll(exchangeId);
      } catch {
        read = { success: false };
      }
      // Only the latest read may answer.
      if (active && request === latest.current) setAnswer({ key, read });
    });
    return () => { active = false; };
  }, [key, exchangeId, isReal, synced, attempt]);

  const known = answer && answer.key === key ? answer.read : null;
  const status: BudgetPollStatus = !key ? 'off' : !known ? 'checking' : known.success ? 'ready' : 'failed';
  return {
    status,
    poll: known?.success ? known.data ?? null : null,
    error: known && !known.success ? known.error || POLL_READ_ERROR : '',
    /** Reads again, showing «checking» until the answer arrives. */
    retry: () => { setAnswer(null); setAttempt((n) => n + 1); },
    /** After a change this page made: the new state is known. */
    setPoll: (poll: Poll) => setAnswer({ key, read: { success: true, data: poll } }),
  };
}
export type BudgetPollState = ReturnType<typeof useBudgetPoll>;

export function BudgetPoll({ exchange, state }: { exchange: Exchange; state: BudgetPollState }) {
  const real = useOptionalRealData();
  const { poll, setPoll, status } = state;
  const [error, setError] = useState('');
  const loaded = status === 'ready';
  const [amounts, setAmounts] = useState(['5000', '10000', '15000']);
  const [chosen, setChosen] = useState(''); const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  async function change(operation: 'create' | 'vote' | 'close', value: unknown) {
    if (busy) return; setBusy(true); setError('');
    try {
      if (real) {
        const r = await callServerAction(() => changeBudgetPollAction(exchange.id, operation, value));
        if (!r.success) { setError(r.error || 'No pudimos guardar.'); return; }
        const latest = await callServerRead(() => budgetPollAction(exchange.id), 'la encuesta'); if (latest.success) setPoll(latest.data || null);
        if (operation === 'close') await real.refreshNow();
      } else {
        const next: Poll = operation === 'create' ? { options: value as number[], closed: false, chosen: null, myVote: null, counts: [] } : operation === 'vote' ? { ...poll!, myVote: Number(value), counts: [{ amount: Number(value), count: 1 }] } : { ...poll!, closed: true, chosen: Number(value) };
        setPoll(next); localStorage.setItem(`papelito-poll:${exchange.id}`, JSON.stringify(next));
      }
      setConfirm(false);
    } finally { setBusy(false); }
  }
  // Unknown is not «no poll»: say so here too, with a way to read again.
  if (status === 'failed') return <section className="workshop-sheet budget-sheet" aria-label="Acordar el presupuesto"><p className="workshop-error" role="alert">{state.error}</p><button className="paper-outline-button" onClick={state.retry}>Volver a intentar</button></section>;
  if (!loaded || (!poll && (!exchange.isCurrentUserOrganizer || exchange.status !== 'inscripcion_abierta'))) return null;
  return <section className="workshop-sheet budget-sheet"><details><summary id={POLL_SECTION_ID}>Acordar el presupuesto</summary>
    <h2>Un monto cómodo para todos.</h2><p>Un voto por persona aprobada. Podés cambiarlo mientras la encuesta esté abierta; los demás ven solo el total.</p>
    {!real && <p className="field-help">Encuesta de demostración, guardada en este navegador.</p>}
    {!poll ? <form onSubmit={e => { e.preventDefault(); const values = amounts.filter(Boolean).map(Number); if (values.length < 2 || values.some(v => !Number.isFinite(v) || v <= 0) || new Set(values).size !== values.length) { setError('Elegí de dos a cinco montos distintos y positivos.'); return; } void change('create', values); }}>
      {amounts.map((a, i) => <label className="workshop-field" key={i}>Opción {i + 1} ({exchange.currency})<input type="number" min="0.01" max="100000000" step="0.01" value={a} onChange={e => setAmounts(amounts.map((v, j) => i === j ? e.target.value : v))} /></label>)}
      {amounts.length < 5 && <button type="button" className="paper-text-button" onClick={() => setAmounts([...amounts, ''])}>Agregar opción</button>}
      <button className="paper-button" disabled={busy}>{busy ? 'Guardando…' : 'Abrir encuesta'}</button>
    </form> : <>
      <div className="poll-options">{poll.options.map(amount => <button key={amount} className="paper-outline-button" disabled={busy || poll.closed || exchange.status !== 'inscripcion_abierta'} aria-pressed={poll.myVote === amount} onClick={() => void change('vote', amount)}>{formatMoney(amount, exchange.currency)} · {poll.counts.find(c => c.amount === amount)?.count || 0} votos{poll.myVote === amount ? ' · Tu voto' : ''}</button>)}</div>
      {poll.closed ? <p role="status">{poll.chosen !== null ? `Presupuesto acordado: ${formatMoney(poll.chosen, exchange.currency)}.` : 'La encuesta se cerró con el sorteo, sin cambiar el presupuesto.'}</p> : exchange.isCurrentUserOrganizer && exchange.status === 'inscripcion_abierta' && <>
        <label className="workshop-field">Presupuesto que se aplicará<select id={POLL_CONTROL_ID} value={chosen} onChange={e => { setChosen(e.target.value); setConfirm(false); }}><option value="">Elegí el monto</option>{poll.options.map(a => <option key={a} value={a}>{formatMoney(a, exchange.currency)}</option>)}</select></label>
        {!confirm ? <button className="paper-button" disabled={!chosen || busy} onClick={() => setConfirm(true)}>Cerrar encuesta</button> : <div className="confirmation-note"><p>Se cerrará la votación y este será el presupuesto del intercambio. Revisá los resultados; si hay empate, la decisión queda en tus manos.</p><button className="paper-button" disabled={busy} onClick={() => void change('close', Number(chosen))}>Confirmar presupuesto</button><button className="paper-text-button" onClick={() => setConfirm(false)}>Seguir votando</button></div>}
      </>}
    </>}{error && <p role="alert" className="workshop-error">{error}</p>}
  </details></section>;
}

export function RepresentedParticipants({ exchange }: { exchange: Exchange }) {
  const real = useOptionalRealData();
  const peopleRevision=JSON.stringify(exchange.participants.map(p=>[p.id,p.alias,p.status||'approved']));
  const [people, setPeople] = useState<Awaited<ReturnType<typeof getRepresented>>>([]);
  const [alias, setAlias] = useState(''), [authorized, setAuthorized] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [access, setAccess] = useState<'' | 'managed' | 'personal'>(''), [changingAccess, setChangingAccess] = useState(''), [newLinks, setNewLinks] = useState<Record<string, string>>({}), [renewing, setRenewing] = useState('');
  const [linkNotice, setLinkNotice] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({}), [opened, setOpened] = useState<string[]>([]), [removing, setRemoving] = useState('');
  const [deletingWish, setDeletingWish] = useState('');
  const inFlight = useRef(false);
  const isReal = !!real;
  useEffect(() => { let active = true; if (!isReal) return; queueMicrotask(async () => { const r = await callServerRead(() => representedAction(exchange.id), 'las personas a tu cargo'); if (active) { if (r.success && r.data) setPeople(r.data); else setError(r.error || 'No pudimos cargar las personas a tu cargo.'); } }); return () => { active = false; }; }, [exchange.id, isReal, exchange.currentDrawVersion, exchange.status, peopleRevision]);
  async function run(action: () => Promise<{ success: boolean; error?: string }>) {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setBusy(true); setError('');
    try { const r = await action(); if (!r.success) { setError(r.error || 'No se pudo guardar.'); return; } const next = await callServerRead(() => representedAction(exchange.id), 'las personas a tu cargo'); if (next.success && next.data) setPeople(next.data); await real?.refreshNow(); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <section className="workshop-sheet represented-tools"><details><summary>Personas a mi cargo</summary><h2>Una cuenta, un poquito de ayuda.</h2>
    <p>Podés representar hasta cinco familiares en este intercambio. Cada uno participa con su alias y sus propios deseos. Tu cuenta también participa.</p>
    <ul className="field-help"><li><strong>Yo gestiono su papelito:</strong> por ejemplo, una niña o un niño. Vos ves a quién le regala y le ayudás con el regalo.</li><li><strong>Lo abre personalmente:</strong> por ejemplo, una persona adulta mayor. Le enviás un enlace personal, sin cuenta, y su asignación no aparece en tu cuenta.</li></ul>
    {!real ? <p className="field-help">Esta función requiere una cuenta real para vincular la autorización del adulto y la aprobación del grupo.</p> : <>
      {exchange.status === 'inscripcion_abierta' && <form onSubmit={e => { e.preventDefault(); void run(async () => { const r = await callServerAction(() => addRepresentedAction(exchange.id, alias, authorized, access)); if (r.success) { setAlias(''); setAuthorized(false); setAccess(''); } return r; }); }}>
        <label className="workshop-field">Alias de la persona<input minLength={2} maxLength={40} required value={alias} onChange={e => setAlias(e.target.value)} /></label>
        <fieldset className="represented-access"><legend>¿Quién va a abrir su papelito?</legend>
          <label className="paper-wish-check"><input type="radio" name="represented-access" value="managed" checked={access === 'managed'} onChange={() => setAccess('managed')} required /><span><strong>Yo gestiono su papelito.</strong> Por ejemplo, una niña o un niño: vos ves a quién le regala.</span></label>
          <label className="paper-wish-check"><input type="radio" name="represented-access" value="personal" checked={access === 'personal'} onChange={() => setAccess('personal')} required /><span><strong>Lo abre personalmente.</strong> Por ejemplo, una persona adulta mayor: recibe un enlace personal, sin cuenta, y su asignación no aparece en tu cuenta.</span></label>
        </fieldset>
        <label className="paper-wish-check"><input type="checkbox" checked={authorized} onChange={e => setAuthorized(e.target.checked)} required /><span>Soy adulto y tengo autorización para representar a esta persona y gestionar su participación.</span></label>
        <button className="paper-button" disabled={busy || !authorized || !access}>Agregar persona</button>
      </form>}
      {people.map(p => <article className="represented-person" key={p.user_id}><h3>{p.alias}</h3><p>{p.access === 'personal' ? 'Abre su papelito personalmente' : 'Vos gestionás su papelito'} · {p.status === 'approved' ? 'Participación aprobada' : p.status === 'pending' ? 'Pendiente de aprobación del organizador' : 'Participación rechazada'}</p>
        {!['finalizado','cancelado'].includes(exchange.status) && p.status !== 'rejected' && <NameEditor name={p.alias} label={`Nuevo alias de ${p.alias}`} buttonLabel={`Cambiar alias de ${p.alias}`} maxLength={40} onSave={async(value,previous) => {
          const result=await callServerAction(() => renameRepresentedAction(exchange.id,p.user_id,value,previous));
          if (!result.success) throw new Error(result.error || 'No pudimos cambiar el alias.');
          const next=await callServerRead(() => representedAction(exchange.id),'las personas a tu cargo');
          if (!next.success || !next.data) throw new Error('El alias se guardó. Actualizá la página para verlo al día.');
          setPeople(next.data); await real?.refreshNow();
        }} />}
        <ul>{p.wishes.map(w => <li key={w.id}>{w.title} {deletingWish===w.id?<><button className="paper-text-button" disabled={busy} onClick={()=>void run(()=>callServerAction(()=>deleteRepresentedWishAction(exchange.id,p.user_id,w.id)))}>Confirmar quitar idea</button><button className="paper-text-button" onClick={()=>setDeletingWish('')}>Conservar idea</button></>:<button className="paper-text-button" onClick={()=>setDeletingWish(w.id)}>Quitar idea de {p.alias}</button>}</li>)}</ul>
        {p.status === 'approved' && !['finalizado', 'cancelado'].includes(exchange.status) && (exchange.settings?.ideas ?? true) && <form onSubmit={e => { e.preventDefault(); void run(async () => { const r = await callServerAction(() => representedWishAction(exchange.id, p.user_id, drafts[p.user_id] || '')); if (r.success) setDrafts({ ...drafts, [p.user_id]: '' }); return r; }); }}><label className="workshop-field">Idea de regalo para {p.alias}<input maxLength={150} required value={drafts[p.user_id] || ''} onChange={e => setDrafts({ ...drafts, [p.user_id]: e.target.value })} /></label><button className="paper-outline-button" disabled={busy}>Guardar idea para {p.alias}</button></form>}
        {p.assignment && (!opened.includes(p.user_id) ? <button className="paper-button" disabled={busy} onClick={()=>void run(async()=>{const r=await callServerAction(()=>revealRepresentedAction(exchange.id,p.user_id));if(r.success)setOpened([...opened,p.user_id]);return r;})}>Ver asignación de {p.alias}</button> : <div className="confirmation-note"><p>{p.alias} le regala a <strong>{p.assignment.receiverAlias}</strong>.</p>{p.assignment.ideasEnabled === false ? <p>{p.assignment.ideasNote ? ideasElsewhere(p.assignment.ideasNote) :'En este intercambio, las ideas de regalo se comparten fuera de Papelito.'}</p> : <ul>{p.assignment.wishes.map(w => <li key={w.id}>{w.title}{w.description ? ` — ${w.description}` : ''}</li>)}</ul>}<button className="paper-text-button" onClick={() => setOpened(opened.filter(id => id !== p.user_id))}>Ocultar asignación</button></div>)}
        {p.access === 'personal' && p.status !== 'rejected' && !['finalizado', 'cancelado'].includes(exchange.status) && <div className="personal-link-box">
          <p>La asignación de {p.alias} no aparece en tu cuenta: se abre con su enlace personal. {p.link ? `Enlace creado el ${formatTimestamp(p.link.createdAt, { dateStyle: 'medium' })}.` : 'Todavía no creaste su enlace.'} {exchange.status === 'sorteado' ? (p.opened ? 'Su papelito ya se abrió.' : 'Su papelito todavía no se abrió.') : 'Podrá abrir su papelito después del sorteo.'}</p>
          {newLinks[p.user_id] ? <>
            <label className="workshop-field">Enlace personal de {p.alias}<input readOnly value={newLinks[p.user_id]} onFocus={e => e.currentTarget.select()} /></label>
            <p className="field-help">Enviáselo a {p.alias} y no lo abrás vos. Papelito no puede impedir que otra persona abra el enlace, pero su papelito muestra cuándo se abrió por primera vez. Por seguridad solo lo mostramos ahora; si se pierde, creá uno nuevo.</p>
            <div className="workshop-actions">
              <button type="button" className="paper-button" onClick={() => void navigator.clipboard?.writeText(newLinks[p.user_id]).then(() => setLinkNotice(`Copiamos el enlace de ${p.alias}.`), () => setLinkNotice('No pudimos copiarlo: seleccioná el enlace y copialo a mano.'))}>Copiar enlace</button>
              {typeof navigator !== 'undefined' && 'share' in navigator && <button type="button" className="paper-outline-button" onClick={() => void navigator.share({ title: 'Tu papelito', text: `Hola, ${p.alias}. Este es tu enlace personal de Papelito para «${exchange.name}». Abrilo cuando nadie más esté mirando.`, url: newLinks[p.user_id] }).catch(() => undefined)}>Compartir</button>}
            </div>
            {linkNotice && <p role="status" className="field-help">{linkNotice}</p>}
          </> : renewing === p.user_id ? <div className="confirmation-note"><p>Se crea un enlace nuevo y el anterior deja de funcionar. Si su papelito ya se abrió, la fecha de esa primera apertura se conserva.</p><button type="button" className="paper-button" disabled={busy} onClick={() => void run(async () => { const r = await callServerAction(() => createPersonalLinkAction(exchange.id, p.user_id)); if (r.success && r.data) { setNewLinks({ ...newLinks, [p.user_id]: new URL(r.data.path, window.location.origin).href }); setRenewing(''); setLinkNotice(''); } return r; })}>Crear enlace nuevo</button><button type="button" className="paper-text-button" onClick={() => setRenewing('')}>Conservar el actual</button></div>
          : <button type="button" className={p.link ? 'paper-text-button' : 'paper-button'} disabled={busy} onClick={() => p.link ? setRenewing(p.user_id) : void run(async () => { const r = await callServerAction(() => createPersonalLinkAction(exchange.id, p.user_id)); if (r.success && r.data) { setNewLinks({ ...newLinks, [p.user_id]: new URL(r.data.path, window.location.origin).href }); setLinkNotice(''); } return r; })}>{p.link ? `Crear un enlace nuevo para ${p.alias}` : `Crear enlace personal de ${p.alias}`}</button>}
        </div>}
        {p.status !== 'rejected' && !['finalizado', 'cancelado'].includes(exchange.status) && (p.access === 'managed' || exchange.status === 'inscripcion_abierta') && (changingAccess === p.user_id
          ? <div className="confirmation-note"><p>{p.access === 'managed' ? `${p.alias} va a abrir su papelito con un enlace personal y su asignación deja de aparecer en tu cuenta. Después del sorteo no se puede volver atrás.` : `Vas a ver la asignación de ${p.alias} en tu cuenta y su enlace personal deja de funcionar.`}</p><button type="button" className="paper-button" disabled={busy} onClick={() => void run(async () => { const r = await callServerAction(() => setRepresentedAccessAction(exchange.id, p.user_id, p.access === 'managed' ? 'personal' : 'managed')); if (r.success) { setChangingAccess(''); setOpened(opened.filter(id => id !== p.user_id)); const rest = { ...newLinks }; delete rest[p.user_id]; setNewLinks(rest); } return r; })}>{p.access === 'managed' ? 'Confirmar: lo abre personalmente' : 'Confirmar: yo gestiono su papelito'}</button><button type="button" className="paper-text-button" onClick={() => setChangingAccess('')}>Dejar como está</button></div>
          : <button type="button" className="paper-text-button" onClick={() => setChangingAccess(p.user_id)}>{p.access === 'managed' ? `Cambiar: ${p.alias} abre su papelito personalmente` : `Cambiar: yo gestiono el papelito de ${p.alias}`}</button>)}
        {exchange.status === 'inscripcion_abierta' && (removing === p.user_id ? <div className="confirmation-note"><p>Se quitarán del intercambio esta participación y sus deseos.</p><button className="paper-outline-button danger-button" disabled={busy} onClick={() => void run(() => callServerAction(() => removeRepresentedAction(exchange.id, p.user_id)))}>Confirmar quitar a {p.alias}</button><button className="paper-text-button" onClick={() => setRemoving('')}>Conservar</button></div> : <button className="paper-text-button" onClick={() => setRemoving(p.user_id)}>Quitar a {p.alias}</button>)}
      </article>)}
    </>}{error && <p role="alert" className="workshop-error">{error}</p>}
  </details></section>;
}
