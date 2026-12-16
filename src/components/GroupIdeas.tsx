"use client";
import { useRef, useState, useTransition } from "react";
import { useOptionalRealData } from "@/context/RealDataContext";
import { callServerRead } from "@/lib/client-actions";
import { groupIdeasAction } from "@/lib/data/organization-actions";
import { formatMoney as money } from "@/lib/event-dates";
import { ideasElsewhere } from "@/lib/exchange-settings";
import type { GroupIdeasReadResult } from "@/lib/repositories/exchange-settings";
import type { Exchange } from "@/types";
import { WishPhoto } from "./WishPhoto";

const PRIORITY = { alta: "Le hace mucha ilusión", media: "Una buena idea", baja: "Otra idea" } as const;

/**
 * Everyone's ideas, when the organizer made them visible to the whole group.
 * Loaded only when opened: purchase marks are never included.
 */
export function GroupIdeas({ exchange }: { exchange: Exchange }) {
  const real = useOptionalRealData();
  const [resultState, setResultState] = useState<GroupIdeasReadResult | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const loaded = useRef("");
  const key = `${exchange.id}:${exchange.settings?.revision ?? 0}`;

  function load(force = false) {
    if (!real || (!force && loaded.current === key)) return;
    loaded.current = key;
    setError("");
    startTransition(async () => {
      const result = await callServerRead(() => groupIdeasAction(exchange.id), "las ideas del grupo");
      if (result.success && result.data) setResultState(result.data);
      else {
        loaded.current = "";
        setError(result.error || "No pudimos cargar las ideas del grupo.");
      }
    });
  }

  return (
    <section className="workshop-sheet group-ideas">
      <details onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) load(); }}>
        <summary>Ideas de todo el grupo</summary>
        <p className="field-help">
          Quien organiza eligió que todo el grupo vea las ideas de regalo. Las marcas de «Ya elegí este regalo» siguen siendo privadas.
        </p>
        {!real && <p>En la demo no hay ideas de otras personas. En un intercambio real, acá aparecen las de todo el grupo.</p>}
        {pending && <p role="status">Cargando ideas…</p>}
        {error && (
          <>
            <p className="workshop-error" role="alert">{error}</p>
            <button className="paper-text-button" onClick={() => load(true)}>Volver a intentar</button>
          </>
        )}
        {resultState?.state === "aprobacion_pendiente" && (
          <p>Tu lugar todavía está pendiente de aprobación. Cuando te aprueben vas a poder ver las ideas del grupo.</p>
        )}
        {resultState?.state === "rechazado" && (
          <p>No tenés acceso a las ideas de este intercambio.</p>
        )}
        {resultState?.state === "sin_acceso" && (
          <p>Este intercambio no está disponible para tu cuenta.</p>
        )}
        {resultState?.state === "cerrado" && (
          <p>Este intercambio ya cerró; las ideas del grupo ya no están visibles.</p>
        )}
        {resultState?.state === "deseos_desactivados" && (
          <p>
            {resultState.ideasNote
              ? ideasElsewhere(resultState.ideasNote)
              : "Quien organiza eligió que las ideas de regalo de este intercambio se compartan fuera de Papelito."}
          </p>
        )}
        {resultState?.state === "solo_quien_regala" && (
          <p>En este intercambio, las ideas de regalo las ve únicamente quien regala.</p>
        )}
        {resultState?.state === "sin_deseos_compartidos" && (
          <p>Todavía nadie compartió ideas en este intercambio.</p>
        )}
        {resultState?.state === "disponible" && resultState.people.map((person) => (
          <div className="group-ideas-person" key={person.userId}>
            <h3>{person.alias}</h3>
            <ul>
              {person.ideas.map((idea) => (
                <li key={idea.id}>
                  <span className="paper-wish-priority">{PRIORITY[idea.priority]}</span>
                  <strong>{idea.title}</strong>
                  <WishPhoto wishId={idea.id} hasPhoto={idea.hasPhoto} />
                  {idea.description && <p>{idea.description}</p>}
                  {typeof idea.approximatePrice === "number" && (
                    <span className="paper-wish-price">Precio orientativo: {money(idea.approximatePrice, idea.currency)}</span>
                  )}
                  {idea.url && /^https?:\/\//i.test(idea.url) && (
                    <a href={idea.url} target="_blank" rel="noopener noreferrer">Ver referencia</a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </details>
    </section>
  );
}
