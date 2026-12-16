/** True when the system or Papelito's own preference asks for less motion. */
export function prefersReducedMotion() {
  if (typeof window === 'undefined') return true;
  return document.documentElement.dataset.reducedMotion === 'true' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/**
 * Takes the person to a control further down the page: opens the collapsed
 * sections around it, brings it into view and moves the focus there, so the
 * next key press or tap acts on it. Returns false when it is not on screen.
 */
export function revealControl(id: string) {
  const target = document.getElementById(id);
  if (!target) return false;
  for (let details = target.closest('details'); details; details = details.parentElement?.closest('details') ?? null) {
    details.open = true;
  }
  target.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  target.focus({ preventScroll: true });
  return true;
}
