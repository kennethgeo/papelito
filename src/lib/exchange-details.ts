import { isCalendarDate } from './event-dates';

export interface ExchangeDetails {
  eventDate: string;
  registrationDeadline: string;
  budgetAmount: number;
  description: string;
}

export function exchangeDetailsOf(exchange: ExchangeDetails): ExchangeDetails {
  const { eventDate, registrationDeadline, budgetAmount, description } = exchange;
  return { eventDate, registrationDeadline, budgetAmount, description };
}

export function validateExchangeDetails(
  next: ExchangeDetails,
  current: ExchangeDetails,
  canEditDeadline: boolean,
  today: string,
): string | null {
  if (typeof next.eventDate !== 'string' || !isCalendarDate(next.eventDate) || next.eventDate.startsWith('0000')) {
    return 'Elegí una fecha de entrega válida.';
  }
  if (typeof next.registrationDeadline !== 'string' || !isCalendarDate(next.registrationDeadline) || next.registrationDeadline.startsWith('0000')) {
    return 'Elegí una fecha de cierre de inscripción válida.';
  }
  if (next.eventDate !== current.eventDate && next.eventDate < today) {
    return 'La nueva fecha de entrega debe ser hoy o en el futuro.';
  }
  if (next.registrationDeadline !== current.registrationDeadline) {
    if (!canEditDeadline) return 'El cierre de inscripción solo se puede cambiar antes de cerrar el ingreso o sortear.';
    if (next.registrationDeadline < today) return 'El nuevo cierre de inscripción debe ser hoy o en el futuro.';
  }
  if (next.registrationDeadline > next.eventDate) return 'La inscripción debe cerrar antes o el día de la entrega.';
  const amount = next.budgetAmount;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000 ||
      Math.abs(Math.round(amount * 100) - amount * 100) > 0.000001 || Math.round(amount * 100) === 0) {
    return 'Indicá un presupuesto mayor a cero y de hasta 100 millones, con hasta dos decimales.';
  }
  if (typeof next.description !== 'string' || next.description.length > 500 || next.description.includes('\0')) {
    return 'La descripción debe tener hasta 500 caracteres válidos.';
  }
  return null;
}

export function detailsChangeNotice(before: ExchangeDetails, after: ExchangeDetails) {
  const labels = {
    eventDate: 'la fecha de entrega',
    registrationDeadline: 'el cierre de inscripción',
    budgetAmount: 'el presupuesto',
    description: 'la descripción',
  };
  const changed = (Object.keys(labels) as Array<keyof ExchangeDetails>)
    .filter(field => before[field] !== after[field]).map(field => labels[field]);
  return changed.length
    ? `Quien organiza actualizó ${new Intl.ListFormat('es-CR').format(changed)}.`
    : null;
}
