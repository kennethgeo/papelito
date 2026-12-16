"use client";

import { useRef, useState, useTransition } from "react";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import { callServerAction } from "@/lib/client-actions";
import { updateExchangeDetailsAction } from "@/lib/data/organization-actions";
import { getCostaRicaTodayDate } from "@/lib/date/costa-rica";
import { detailsChangeNotice, exchangeDetailsOf, validateExchangeDetails } from "@/lib/exchange-details";
import type { Exchange } from "@/types";

/** Id of the registration deadline field, so «Cambiar el cierre de inscripción» can lead to it. */
export const DEADLINE_CONTROL_ID = "cierre-inscripcion";

export function ExchangeDetailsEditor({ exchange }: { exchange: Exchange }) {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const current = exchangeDetailsOf(exchange);
  const canEditDeadline = exchange.status === "inscripcion_abierta";
  const [feedback, setFeedback] = useState<{ error: boolean; text: string; n: number }>();
  const [pending, startTransition] = useTransition();
  const saving = useRef(false);
  // Each message gets a new key, so a repeated confirmation is announced and glows again.
  const messages = useRef(0);

  function save(form: HTMLFormElement) {
    if (saving.current) return;
    const data = new FormData(form);
    const next = {
      eventDate: String(data.get("eventDate")),
      registrationDeadline: canEditDeadline ? String(data.get("registrationDeadline")) : current.registrationDeadline,
      budgetAmount: Number(data.get("budget")),
      description: String(data.get("description")).trim(),
    };
    const invalid = validateExchangeDetails(next, current, canEditDeadline, getCostaRicaTodayDate());
    if (invalid) {
      setFeedback({ error: true, text: invalid, n: ++messages.current });
      return;
    }
    if (!detailsChangeNotice(current, next)) {
      setFeedback({ error: false, text: "Los datos ya están al día.", n: ++messages.current });
      return;
    }

    saving.current = true;
    setFeedback(undefined);
    startTransition(async () => {
      try {
        if (real) {
          const result = await callServerAction(() => updateExchangeDetailsAction(exchange.id, next, current));
          if (!result.success) {
            setFeedback({ error: true, text: result.error || "No pudimos guardar los datos del intercambio.", n: ++messages.current });
            return;
          }
          if (!await real.refreshNow()) {
            setFeedback({ error: true, text: "Guardamos los datos. Actualizá el grupo para verlos al día.", n: ++messages.current });
            return;
          }
        } else {
          demo?.updateExchangeDetails(exchange.id, next);
        }
        setFeedback({ error: false, text: "Datos del intercambio guardados.", n: ++messages.current });
      } finally {
        saving.current = false;
      }
    });
  }

  return (
    <form className="exchange-details-editor" onSubmit={event => {
      event.preventDefault();
      save(event.currentTarget);
    }}>
      <fieldset key={JSON.stringify(current)} disabled={pending}>
        <legend>Fechas, presupuesto y descripción</legend>
        <div className="workshop-fields-row">
          <label className="workshop-field">
            Fecha de entrega o reunión
            <input type="date" name="eventDate" defaultValue={current.eventDate} required />
          </label>
          <label className="workshop-field">
            Cierre de inscripciones
            <input type="date" id={DEADLINE_CONTROL_ID} name="registrationDeadline" defaultValue={current.registrationDeadline} readOnly={!canEditDeadline} required />
          </label>
        </div>
        {!canEditDeadline && <p className="field-help">La inscripción ya cerró. Podés cambiar la entrega y los demás datos.</p>}
        <label className="workshop-field">
          Presupuesto por regalo ({exchange.currency})
          <input type="number" name="budget" min="0.01" max="100000000" step="0.01" inputMode="decimal" defaultValue={current.budgetAmount} required />
        </label>
        <label className="workshop-field">
          Descripción (opcional)
          <textarea name="description" rows={3} maxLength={500} defaultValue={current.description} />
        </label>
        <button className="paper-button" disabled={pending}>{pending ? "Guardando…" : "Guardar datos del intercambio"}</button>
      </fieldset>
      {feedback && (
        <p key={feedback.n} role={feedback.error ? "alert" : "status"} className={feedback.error ? "workshop-error" : "workshop-success saved-pulse"}>
          {feedback.text}
        </p>
      )}
    </form>
  );
}
