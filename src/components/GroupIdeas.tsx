"use client";
import { useRef, useState, useTransition } from "react";
import { useOptionalRealData } from "@/context/RealDataContext";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { callServerRead } from "@/lib/client-actions";
import { groupIdeasAction } from "@/lib/data/organization-actions";
import { formatMoney as money } from "@/lib/event-dates";
import type { GroupIdeas as GroupIdeasData } from "@/lib/repositories/exchange-settings";
import type { Exchange } from "@/types";
import { LoadingSkeleton } from "./LoadingSkeleton";
import { WishPhoto } from "./WishPhoto";

const PRIORITY = { alta: "Le hace mucha ilusión", media: "Una buena idea", baja: "Otra idea" } as const;

/** Id of the summary that opens the list, so the page can lead to it. */
export const GROUP_IDEAS_CONTROL_ID = "ideas-de-todo-el-grupo";

/**
 * Everyone's ideas, when the organizer made them visible to the whole group.
 * Loaded only when opened: purchase marks are never included.
 */
export function GroupIdeas({
  exchange,
  onShareIdeas,
  onChangeVisibility,
}: {
  exchange: Exchange;
  /** Takes the person to «Mis deseos». */
  onShareIdeas?: () => void;
  /** Only for whoever organizes: leads to «Todo el grupo ve las ideas de regalo». */
  onChangeVisibility?: () => void;
}) {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const [loadedPeople, setPeople] = useState<GroupIdeasData | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const loaded = useRef("");
  const key = `${exchange.id}:${exchange.settings?.revision ?? 0}`;
  // The demo has its own fictitious ideas and nothing to wait for.
  const people = real ? loadedPeople : (demo?.groupIdeas(exchange.id) ?? []);

  function load(force = false) {
    if (!real || (!force && loaded.current === key)) return;
    loaded.current = key;
    setError("");
    startTransition(async () => {
      const result = await callServerRead(() => groupIdeasAction(exchange.id), "las ideas del grupo");
      if (result.success && result.data) setPeople(result.data);
      else {
        loaded.current = "";
        setError(result.error || "No pudimos cargar las ideas del grupo.");
      }
    });
  }

  return (
    <section className="workshop-sheet group-ideas" aria-label="Ideas de todo el grupo">
      <details onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) load(); }}>
        <summary id={GROUP_IDEAS_CONTROL_ID}>
          Ideas de todo el grupo
          <small>Lo que cada persona compartió para este intercambio</small>
        </summary>
        <p className="field-help">
          Quien organiza eligió que todo el grupo vea las ideas de regalo. Las marcas de «Ya elegí este regalo» siguen siendo privadas.
        </p>
        {onChangeVisibility && (
          <button className="paper-text-button" onClick={onChangeVisibility}>
            Cambiar quién ve las ideas
          </button>
        )}
        {pending && !people && <LoadingSkeleton kind="rows" label="Cargando las ideas del grupo…" />}
        {error && (
          <div className="inline-problem">
            <p className="workshop-error" role="alert">{error}</p>
            <button className="paper-outline-button" disabled={pending} onClick={() => load(true)}>Volver a intentar</button>
          </div>
        )}
        {people && people.length === 0 && (
          <div className="group-ideas-empty">
            <p><strong>Todavía nadie compartió ideas en este intercambio.</strong></p>
            <p>
              Para compartir una, abrí «Mis deseos», guardá la idea y marcá «{exchange.name}» al elegir dónde compartirla.
            </p>
            {onShareIdeas && (
              <button className="paper-outline-button" onClick={onShareIdeas}>Ir a Mis deseos</button>
            )}
          </div>
        )}
        {people?.map((person) => (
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
        {!real && <p className="field-help">En la demo, las ideas de las demás personas son de ejemplo.</p>}
      </details>
    </section>
  );
}
