"use client";
import { useEffect, useRef, useState } from "react";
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

type ReadResult = { success: boolean; data?: unknown; error?: string };
type ListState =
  | { status: "closed" | "loading" }
  | { status: "ready"; people: GroupIdeasData }
  | { status: "error"; message: string };

const LOAD_ERROR = "No pudimos cargar las ideas del grupo.";

/**
 * Everyone's ideas, when the organizer made them visible to the whole group.
 * Read every time the section opens, because access, visibility or someone's
 * selection may have changed since the last look: while it is read the
 * previous list is not shown, an answer to an older read is discarded, and a
 * failure never falls back to the old list. Purchase marks are never included.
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
  const [list, setList] = useState<ListState>({ status: "closed" });
  // Each read gets a number; only the answer to the latest one may be shown.
  const latest = useRef(0);
  useEffect(() => () => { latest.current += 1; }, []);
  // The demo reads its fictitious ideas over the network too, the same way.
  const read: (() => Promise<ReadResult>) | null = real
    ? () => callServerRead(() => groupIdeasAction(exchange.id), "las ideas del grupo")
    : demo
      ? () => demo.readGroupIdeas(exchange.id)
      : null;

  function load() {
    if (!read) return;
    const request = ++latest.current;
    setList({ status: "loading" });
    const settle = (result: ReadResult) => {
      if (request !== latest.current) return;
      // The contract is a list; anything else is treated as a failed read.
      setList(result.success && Array.isArray(result.data)
        ? { status: "ready", people: result.data as GroupIdeasData }
        : { status: "error", message: result.error || LOAD_ERROR });
    };
    read().then(settle, () => settle({ success: false }));
  }
  function close() {
    latest.current += 1;
    setList({ status: "closed" });
  }
  const people = list.status === "ready" ? list.people : null;

  return (
    <section className="workshop-sheet group-ideas" aria-label="Ideas de todo el grupo" aria-busy={list.status === "loading"}>
      <details onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) load(); else close(); }}>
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
        {list.status === "loading" && <LoadingSkeleton kind="rows" label="Cargando las ideas del grupo…" />}
        {list.status === "error" && (
          <div className="inline-problem">
            <p className="workshop-error" role="alert">{list.message}</p>
            <button className="paper-outline-button" onClick={load}>Volver a intentar</button>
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
