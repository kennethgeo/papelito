import { daysUntil } from '@/lib/calendar';
import type { Exchange } from '@/types';
import { nextAction } from './next-action';

/** Where the group is, in the words shown at the top of its page. */
export type ExchangeStageKey =
  | 'pending_approval'
  | 'no_access'
  | 'enrolling'
  | 'ready_to_draw'
  | 'budget_poll_open'
  | 'checking_budget_poll'
  | 'budget_poll_unknown'
  | 'waiting_draw'
  | 'paper_ready'
  | 'paper_open'
  | 'no_paper'
  | 'delivered'
  | 'preparing'
  | 'closed';

/** The one control the highlighted button leads to. */
export type StageActionKind =
  | 'open_paper'
  | 'view_paper'
  | 'add_wishes'
  | 'review_requests'
  | 'invite'
  | 'prepare_draw'
  | 'close_budget_poll'
  | 'retry_budget_poll'
  | 'change_deadline'
  | 'close_group'
  | 'check_access';

export interface ExchangeStage {
  key: ExchangeStageKey;
  /** Short label, like a stamp: «Inscribiéndose», «Listo para sortear». */
  label: string;
  title: string;
  detail: string;
  /** The highlighted button: there is never more than one. */
  action: { kind: StageActionKind; label: string } | null;
  /** A quieter alternative, shown as a text link, when the main step is optional. */
  secondary?: { kind: StageActionKind; label: string };
}

const DRAW_MINIMUM = 3;

const missingTitle = (count: number) => (count === 1 ? 'Falta 1 para sortear.' : `Faltan ${count} para sortear.`);

function stage(key: ExchangeStageKey, label: string, title: string, detail: string, action: ExchangeStage['action'] = null): ExchangeStage {
  return { key, label, title, detail, action };
}

/** What only the exchange page knows, read apart from the group's data. */
export interface StageContext {
  /**
   * The budget poll, as far as the page knows. The server rejects a draw
   * while it is open and «Encuesta de presupuesto y asistencia» is on, so the
   * draw is offered only when the answer is «none» (no poll, closed, or that
   * part off): never while the read is on its way («checking») or failed.
   */
  budgetPoll?: 'none' | 'open' | 'checking' | 'failed';
}

/**
 * The group's stage and the single most useful action for this person on the
 * exchange page. It follows the board's `nextAction` so both screens agree,
 * and adds what only the page knows (whether the paper was opened, whether
 * the budget poll is still open). `today` is a Costa Rica calendar date.
 */
export function exchangeStage(exchange: Exchange, today: string, context: StageContext = {}): ExchangeStage {
  const member = exchange.currentUserMemberStatus ?? 'approved';
  if (exchange.status === 'cancelado') return stage('closed', 'Cancelado', 'Este intercambio se canceló.', 'Las invitaciones están desactivadas y ya no habrá sorteos. Los datos del intercambio se eliminan 12 meses después del cierre.');
  if (exchange.status === 'finalizado') return stage('closed', 'Celebrado', 'Este intercambio ya se celebró.', 'Queda como recuerdo del grupo. Las invitaciones están desactivadas y los datos se eliminan 12 meses después del cierre.');
  if (member === 'pending') {
    return stage('pending_approval', 'Esperando aprobación', 'Tu lugar está en espera.', 'La persona que organiza debe aprobar tu ingreso. Volvé a revisar más tarde.', { kind: 'check_access', label: 'Revisar mi ingreso' });
  }
  if (member === 'rejected') return stage('no_access', 'Sin acceso', 'No tenés acceso a este grupo.', 'Consultá con la persona que organiza si creés que hubo un error.');

  const owner = exchange.isCurrentUserOrganizer;
  // The page has the assignment itself; the board only a summary of it.
  const paper = exchange.assignment
    ? (exchange.assignment.revealed ? 'abierto' : 'sin_abrir')
    : (exchange.ownPaperState ?? 'sin_asignacion');
  const next = nextAction({ ...exchange, ownPaperState: paper }, today);
  const ideasOn = exchange.settings?.ideas !== false;

  if (exchange.status === 'sorteado') {
    // Opening the paper comes first after the draw, also for whoever organizes.
    if (paper === 'sin_abrir') {
      return stage('paper_ready', 'Papelito disponible', 'Tu papelito sigue aquí.', 'Abrilo cuando estés a solas: solo vos vas a ver a quién le regalás.', { kind: 'open_paper', label: 'Abrir mi papelito' });
    }
    if (next.kind === 'close_group') {
      return stage('delivered', 'Entrega realizada', 'La entrega ya pasó.', 'Cuando todo esté listo, finalizá el intercambio para cerrar las invitaciones.', { kind: 'close_group', label: 'Finalizar intercambio' });
    }
    if (paper === 'abierto') {
      if (next.kind === 'add_wishes') {
        return stage('paper_open', 'Papelito abierto', 'Ya sabés a quién le regalás.', 'Te falta compartir tus ideas para que quien te regala tenga por dónde empezar.', { kind: 'add_wishes', label: 'Agregar mis deseos' });
      }
      return stage('paper_open', 'Papelito abierto', 'Ya sabés a quién le regalás.', ideasOn ? 'Sus ideas y gustos están a un toque, más abajo.' : 'Podés volver a ver tu papelito cuando quieras.', { kind: 'view_paper', label: 'Volver a ver mi papelito' });
    }
    return stage('no_paper', 'Sorteado', 'El sorteo ya se hizo.', 'En este sorteo no tenés un papelito asignado.');
  }

  if (exchange.status === 'inscripcion_abierta') {
    const approved = exchange.participants.filter((p) => (p.status ?? 'approved') === 'approved').length;
    const required = Math.max(DRAW_MINIMUM, exchange.minParticipants);
    const missing = required - approved;
    const deadlineDays = daysUntil(exchange.registrationDeadline, today);
    const expired = deadlineDays !== null && deadlineDays < 0;
    const rule = `Para sortear hacen falta al menos ${required} personas aprobadas.`;
    // With enough people, the budget poll decides whether the draw can be offered.
    const poll = context.budgetPoll ?? 'none';
    const pollStage =
      poll === 'open' ? stage('budget_poll_open', 'Encuesta abierta', 'Falta cerrar la encuesta de presupuesto.', 'Para sortear, cerrá la encuesta y elegí el presupuesto. Mientras siga abierta, el sorteo no se puede hacer.', { kind: 'close_budget_poll', label: 'Ir a la encuesta' })
      : poll === 'checking' ? stage('checking_budget_poll', 'Revisando', 'Revisando la encuesta de presupuesto…', 'Antes de ofrecer el sorteo confirmamos que no quede una encuesta abierta.')
      : poll === 'failed' ? stage('budget_poll_unknown', 'Sin confirmar', 'No pudimos revisar la encuesta de presupuesto.', 'Sin saber si sigue abierta, el sorteo queda en pausa. Volvé a intentar cuando tengas conexión.', { kind: 'retry_budget_poll', label: 'Volver a intentar' })
      : null;
    if (owner) {
      if (next.kind === 'review_requests' && missing <= 0 && pollStage) {
        return { ...pollStage, secondary: { kind: 'review_requests', label: next.text } };
      }
      if (next.kind === 'review_requests') {
        // Pending requests come first, as on the board; with enough people the
        // draw stays one step away, and those requests stay out of it.
        const requests = stage(missing > 0 ? 'enrolling' : 'ready_to_draw', missing > 0 ? 'Inscribiéndose' : 'Listo para sortear', missing > 0 ? missingTitle(missing) : 'Ya pueden sortear.', `Hay personas esperando que apruebes su ingreso. ${rule}`, { kind: 'review_requests', label: next.text });
        return missing > 0 ? requests : { ...requests, secondary: { kind: 'prepare_draw', label: 'Preparar sorteo' } };
      }
      if (missing > 0) {
        return expired
          ? stage('enrolling', 'Inscripción vencida', missingTitle(missing), `La inscripción cerró sin el grupo completo. Podés mover el cierre e invitar a más personas. ${rule}`, { kind: 'change_deadline', label: 'Cambiar el cierre de inscripción' })
          : stage('enrolling', 'Inscribiéndose', missingTitle(missing), rule, { kind: 'invite', label: 'Invitar personas' });
      }
      if (pollStage) return pollStage;
      return stage('ready_to_draw', 'Listo para sortear', 'Ya pueden sortear.', 'Revisá quiénes participan y repartí los papelitos cuando el grupo esté completo.', { kind: 'prepare_draw', label: 'Preparar sorteo' });
    }
    if (ideasOn && next.kind === 'add_wishes') {
      return stage('enrolling', 'Inscribiéndose', 'Ya estás en el grupo.', 'Mientras llega el sorteo, compartí tus ideas de regalo para este intercambio.', { kind: 'add_wishes', label: 'Agregar mis deseos' });
    }
    return stage('waiting_draw', expired ? 'Inscripción vencida' : 'Inscribiéndose', 'Esperando el sorteo.', 'Cuando quien organiza haga el sorteo, acá vas a poder abrir tu papelito.');
  }

  return stage('preparing', 'En preparación', 'Este intercambio se está preparando.', 'Quien organiza todavía no abrió la inscripción.');
}
