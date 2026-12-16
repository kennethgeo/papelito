"use client";

import { useState } from "react";
import type { Participant } from "@/types";

export type DrawRule = { giverId: string; receiverId: string };

export function DrawRestrictionsEditor({ participants, rules, busy, draft = false, embedded = false, onChange }: {
  participants: Pick<Participant, "id" | "alias">[];
  rules: DrawRule[];
  busy: boolean;
  draft?: boolean;
  /** Already inside a section with its own title: shown open, with a heading. */
  embedded?: boolean;
  onChange: (rules: DrawRule[]) => boolean | Promise<boolean>;
}) {
  const [giver, setGiver] = useState("");
  const [receiver, setReceiver] = useState("");
  const [mutual, setMutual] = useState(true);
  const alias = (id: string) => participants.find(person => person.id === id)?.alias ?? "Participante";
  const options = participants.map(person => <option value={person.id} key={person.id}>{person.alias}</option>);

  async function addRule(event: React.FormEvent) {
    event.preventDefault();
    if (!giver || !receiver || giver === receiver) return;
    const additions = [{ giverId: giver, receiverId: receiver }];
    if (mutual) additions.push({ giverId: receiver, receiverId: giver });
    const next = [...rules, ...additions.filter(rule =>
      !rules.some(saved => saved.giverId === rule.giverId && saved.receiverId === rule.receiverId),
    )];
    if (await onChange(next)) {
      setGiver("");
      setReceiver("");
    }
  }

  const title = draft ? "Editar restricciones del nuevo sorteo" : "Quiénes no se pueden tocar";
  const body = (
    <>
      <p className="field-help">
        {draft ? "Los cambios se aplican al confirmar el nuevo sorteo." : "Podés evitar que ciertas personas, como parejas o familiares, se saquen entre sí."}
      </p>
      <form onSubmit={addRule}>
        <label className="workshop-field">
          Persona que regala
          <select value={giver} onChange={event => setGiver(event.target.value)} disabled={busy}>
            <option value="">Elegí una persona</option>
            {options}
          </select>
        </label>
        <label className="workshop-field">
          No le puede regalar a
          <select value={receiver} onChange={event => setReceiver(event.target.value)} disabled={busy}>
            <option value="">Elegí otra persona</option>
            {options}
          </select>
        </label>
        <label className="workshop-check">
          <input type="checkbox" checked={mutual} onChange={event => setMutual(event.target.checked)} disabled={busy} />
          <span>Aplicar en ambas direcciones</span>
        </label>
        {giver && giver === receiver && <p className="field-help">Elegí dos personas distintas.</p>}
        <button className="paper-outline-button" disabled={busy || !giver || !receiver || giver === receiver}>
          {draft ? "Agregar restricción" : "Guardar restricción"}
        </button>
      </form>
      {rules.length > 0 && (
        <ul className="rule-list">
          {rules.map(rule => (
            <li key={JSON.stringify([rule.giverId, rule.receiverId])}>
              <span>{alias(rule.giverId)} → no {alias(rule.receiverId)}</span>
              <button
                type="button"
                className="paper-text-button"
                aria-label={`Quitar restricción de ${alias(rule.giverId)} a ${alias(rule.receiverId)}`}
                disabled={busy}
                onClick={() => void onChange(rules.filter(item => item !== rule))}
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
  return embedded ? (
    <div className="restrictions-editor">
      <h3 className="restrictions-title">{title}</h3>
      {body}
    </div>
  ) : (
    <details className="workshop-options">
      <summary>{title}</summary>
      {body}
    </details>
  );
}
