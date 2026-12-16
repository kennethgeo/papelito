"use client";
import { useEffect, useRef, useState } from "react";
import { useOptionalRealData } from "@/context/RealDataContext";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { callServerRead } from "@/lib/client-actions";
import { groupIdeasAction } from "@/lib/data/organization-actions";
import type { ActionResult } from "@/lib/data/server-actions";
import { formatMoney as money } from "@/lib/event-dates";
import { ideasElsewhere } from "@/lib/exchange-settings";
import type { GroupIdeasReadResult } from "@/lib/repositories/exchange-settings";
import type { Exchange } from "@/types";
import { LoadingSkeleton } from "./LoadingSkeleton";
import { WishPhoto } from "./WishPhoto";

const PRIORITY = { alta: "Le hace mucha ilusión", media: "Una buena idea", baja: "Otra idea" } as const;

/** Id of the summary that opens the list, so the page can lead to it. */
export const GROUP_IDEAS_CONTROL_ID = "ideas-de-todo-el-grupo";

type ReadResult = ActionResult<GroupIdeasReadResult>;
type ListState =
  | { status: "closed" | "loading" }
  | { status: "ready"; result: GroupIdeasReadResult }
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
      setList(result.success && result.data
        ? { status: "ready", result: result.data }
        : { status: "error", message: result.error || LOAD_ERROR });
    };
    read().then(settle, () => settle({ success: false }));
  }
  function close() {
    latest.current += 1;
    setList({ status: "closed" });
  }
  const result = list.status === "ready" ? list.result : null;

  return (
    <section className="workshop-sheet group-ideas" aria-label="Ideas de todo el grupo" aria-busy={list.status === "loading"}>
      <details onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) load(); else close(); }}>
        <summary id={GROUP_IDEAS_CONTROL_ID}>
          Ideas de todo el grupo
          <small>Lo que cada persona compartió para este intercambio</small>
        </summary>
        {(result?.state === "disponible" || result?.state === "sin_deseos_compartidos") && (
          <p className="field-help">
            Quien organiza eligió que todo el grupo vea las ideas de regalo. Las marcas de «Ya elegí este regalo» siguen siendo privadas.
          </p>
        )}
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
        {result?.state === "sin_deseos_compartidos" && (
          <div className="group-ideas-empty">
            <p><strong>Todavía nadie compartió ideas en este intercambio.</strong></p>
            <p>
              Podés agregar la primera acá mismo: queda compartida en «{exchange.name}» sin elegir el intercambio de nuevo.
            </p>
            {onShareIdeas && (
              <button className="paper-outline-button" onClick={onShareIdeas}>Agregar un deseo</button>
            )}
          </div>
        )}
        {result?.state === "aprobacion_pendiente" && (
          <p role="status">Tu lugar todavía está pendiente de aprobación. Cuando te aprueben vas a poder ver las ideas del grupo.</p>
        )}
        {result?.state === "rechazado" && (
          <p role="status">No tenés acceso a las ideas de este intercambio.</p>
        )}
        {result?.state === "sin_acceso" && (
          <p role="status">Este intercambio no está disponible para tu cuenta.</p>
        )}
        {result?.state === "cerrado" && (
          <p role="status">Este intercambio ya cerró y las ideas del grupo dejaron de estar visibles.</p>
        )}
        {result?.state === "deseos_desactivados" && (
          <p role="status">
            {result.ideasNote
              ? ideasElsewhere(result.ideasNote)
              : "Quien organiza eligió que las ideas de regalo de este intercambio se compartan fuera de Papelito."}
          </p>
        )}
        {result?.state === "solo_quien_regala" && (
          <p role="status">En este intercambio, las ideas de regalo las ve únicamente quien regala.</p>
        )}
        {result?.state === "disponible" && result.people.map((person) => (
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
