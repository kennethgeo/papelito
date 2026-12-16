import type { AppView } from './view-history';
import { revealControl } from './reveal-control';

/**
 * A control to reach once another view is on screen: the stage card's
 * shortcuts («Revisar solicitudes», «Cambiar el cierre de inscripción»…)
 * open administration and land on the right control in one tap. Kept in
 * memory only, for the next view of that exchange.
 */
export interface PendingFocus {
  view: AppView;
  exchangeId: string;
  /** Id of the control to bring into view and focus. */
  target?: string;
  /** Open the draw confirmation (administration › Sorteo). */
  openDraw?: boolean;
}

let pending: PendingFocus | null = null;

export function requestFocus(next: PendingFocus) {
  pending = next;
}

/** The pending request for this view and exchange, once. */
export function takeFocus(view: AppView, exchangeId: string): PendingFocus | null {
  if (!pending || pending.view !== view || pending.exchangeId !== exchangeId) return null;
  const found = pending;
  pending = null;
  return found;
}

/**
 * Focuses a control after the view has settled: two frames, so it wins over
 * the shell moving focus to the new view's main heading. A control that
 * appears after a read (such as the budget poll) is tried again for a while.
 */
export function revealSoon(target: string, attempts = 20) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    // A control that is still disabled (or not rendered yet) does not take the focus: try again shortly.
    const landed = revealControl(target) && document.activeElement === document.getElementById(target);
    if (!landed && attempts > 1) setTimeout(() => revealSoon(target, attempts - 1), 100);
  }));
}
