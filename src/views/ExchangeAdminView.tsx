"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import { isExtraThemeKey, THEME_CONFIG, themeClassNames } from "@/lib/theme";
import { ThemePicker } from "@/components/ThemePicker";
import { formatEventDate } from "@/lib/event-dates";
import { getCostaRicaTodayDate } from "@/lib/date/costa-rica";
import type { Exchange } from "@/types";
import { ExchangeLifecycleControls } from "@/components/ExchangeLifecycleControls";
import { InvitationQR } from "@/components/InvitationQR";
import { RepeatExchange } from "@/components/RepeatExchange";
import { POLL_CONTROL_ID, useBudgetPoll } from "@/components/SelectedExchangeTools";
import { OrganizationTools } from "@/components/OrganizationTools";
import { ExchangeSettingsPanel } from "@/components/ExchangeSettingsPanel";
import { ExchangeDetailsEditor } from "@/components/ExchangeDetailsEditor";
import { DrawRestrictionsEditor, type DrawRule } from "@/components/DrawRestrictionsEditor";
import { ExchangeNotLoaded } from "@/components/ExchangeNotLoaded";
import { NameEditor } from "@/components/NameEditor";
import { DEFAULT_EXCHANGE_SETTINGS, LEVELS } from "@/lib/exchange-settings";
import { NAVIGATION_EVENT, openedFromMenu, pushView, readViewFromUrl, replaceView, type AdminSection } from "@/lib/view-history";
import { requestFocus, revealSoon, takeFocus } from "@/lib/pending-focus";
import { revealControl } from "@/lib/reveal-control";
import { renameExchangeAction } from "@/lib/data/name-actions";
import { callServerAction } from "@/lib/client-actions";

const DRAW_MINIMUM = 3;
/** «Quiénes no se pueden tocar», below the first draw: the confirmation links here. */
const RESTRICTIONS_ID = "restricciones-sorteo";

const TITLES: Record<AdminSection, string> = {
  datos: "Datos del intercambio",
  personas: "Personas e invitaciones",
  sorteo: "Sorteo",
  funciones: "Funciones del intercambio",
  edicion: "Nueva edición",
  cierre: "Cerrar o eliminar",
};

/** Where a message about the last change is shown: next to the control that made it. */
type FeedbackPlace = "invite" | "members" | "draw" | "theme" | "rules";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(NAVIGATION_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(NAVIGATION_EVENT, onChange);
  };
}
/** The open section, from the address: Back, reloads and shortcuts agree on it. */
function useAdminSection(): AdminSection | null {
  return useSyncExternalStore(subscribe, () => readViewFromUrl(window.location.search).section, () => null);
}

/**
 * «Administrar intercambio»: a short menu, then one section at a time, each
 * with a clear way back. Finishing, cancelling and deleting live at the end.
 */
export function ExchangeAdminView() {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const exchange = real ? real.currentExchange : demo?.currentExchange;
  const section = useAdminSection();
  const budgetPoll = useBudgetPoll(
    exchange,
    !!exchange && exchange.isCurrentUserOrganizer && exchange.status === "inscripcion_abierta" && (exchange.settings?.gathering ?? true),
  );
  const navigate = real?.navigateTo ?? demo?.navigateTo;
  const goBack = real?.goBack ?? demo?.goBack;
  const [busy, setBusy] = useState("");
  const lock = useRef(false);
  const messages = useRef(0);
  const [feedback, setFeedback] = useState<{ place: FeedbackPlace; text: string; error: boolean; n: number } | null>(null);
  const [copyFallback, setCopyFallback] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [renew, setRenew] = useState(false);
  const [confirmDraw, setConfirmDraw] = useState(false);
  const [drawDone, setDrawDone] = useState(false);
  const [reason, setReason] = useState("");
  const [redrawDraft, setRedrawDraft] = useState<{ exchangeId: string; version: number; rules: DrawRule[] } | null>(null);
  const [memberConfirm, setMemberConfirm] = useState<{ id: string; action: "reject" | "remove" } | null>(null);
  const memberConfirmTitle = useRef<HTMLHeadingElement>(null);
  const drawConfirmTitle = useRef<HTMLHeadingElement>(null);
  const drawTrigger = useRef<HTMLElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const lastSection = useRef<AdminSection | null>(section);
  const settled = useRef(false);
  // «Preparar sorteo» from the stage card: opens the confirmation once the poll's state is known.
  const [drawRequested, setDrawRequested] = useState(false);

  useEffect(() => {
    if (memberConfirm) memberConfirmTitle.current?.focus();
  }, [memberConfirm]);
  // A confirmation takes the focus (after the shell's own focus on arrival).
  useEffect(() => {
    if (!confirmDraw) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => drawConfirmTitle.current?.focus()));
    return () => cancelAnimationFrame(frame);
  }, [confirmDraw]);

  const exchangeId = exchange?.id ?? "";
  // Arriving from a shortcut lands on its control; moving between sections
  // focuses the new title, and back in the menu the section just left.
  useEffect(() => {
    if (!exchangeId) return;
    const intent = takeFocus("intercambio_administrar", exchangeId);
    const previous = lastSection.current;
    lastSection.current = section;
    if (intent?.openDraw) queueMicrotask(() => setDrawRequested(true));
    else if (intent?.target) revealSoon(intent.target);
    else if (settled.current) {
      requestAnimationFrame(() => {
        const target = !section && previous ? document.getElementById(`admin-menu-${previous}`) : titleRef.current;
        target?.focus({ preventScroll: true });
      });
    }
    settled.current = true;
  }, [section, exchangeId]);

  if (!exchange) return <ExchangeNotLoaded />;
  const ex: Exchange = exchange;
  if (!ex.isCurrentUserOrganizer) {
    return (
      <div className="workshop-page compact-page">
        <div className="workshop-sheet">
          <h1>Administrar intercambio</h1>
          <p role="status">Solo quien organiza «{ex.name}» puede administrarlo.</p>
          <button className="paper-button" onClick={() => navigate?.("intercambio_detalle", ex.id)}>
            Volver al intercambio
          </button>
        </div>
      </div>
    );
  }

  const settings = ex.settings ?? DEFAULT_EXCHANGE_SETTINGS;
  const today = getCostaRicaTodayDate();
  const approved = ex.participants.filter((p) => (p.status ?? "approved") === "approved");
  const pending = ex.participants.filter((p) => p.status === "pending");
  const rejected = ex.participants.filter((p) => p.status === "rejected");
  const closed = ["finalizado", "cancelado"].includes(ex.status);
  const drawn = ex.status === "sorteado";
  const enrolling = ex.status === "inscripcion_abierta";
  const editable = !closed;
  const canManageMembers = !!real && enrolling;
  const confirmingMember = memberConfirm ? ex.participants.find((p) => p.id === memberConfirm.id) : undefined;
  const shareUnavailable = !!real && !ex.inviteCode;
  const rules = ex.exclusions ?? [];
  // After a draw, any new draw replaces the assignments and needs a reason.
  const redrawing = drawn || (ex.currentDrawVersion ?? 0) > 0;
  const registrationOpen = enrolling && today <= ex.registrationDeadline;
  const required = Math.max(DRAW_MINIMUM, ex.minParticipants);
  const missingPeople = Math.max(0, required - approved.length);
  const missingIdeas = approved.filter((p) => !p.wishCount).length;
  const levelTitle = LEVELS.find((item) => item.key === settings.level)?.title ?? "";
  // The server rejects a draw while the poll is open and «Encuesta de presupuesto y asistencia»
  // is on; while the answer is on its way or failed, the draw waits too.
  const pollState = !settings.gathering || !enrolling
    ? "none"
    : budgetPoll.status === "checking" || budgetPoll.status === "failed"
      ? budgetPoll.status
      : budgetPoll.poll && !budgetPoll.poll.closed ? "open" : "none";
  const DEMO_ONLY_MESSAGE = "Este grupo es de ejemplo. En tus intercambios reales, esta decisión se guarda para el grupo.";

  const say = (place: FeedbackPlace, text: string, error = false) =>
    setFeedback({ place, text, error, n: ++messages.current });
  // A success message appears only after the change was confirmed.
  async function run(key: string, place: FeedbackPlace, action: () => Promise<boolean>, success = "") {
    if (lock.current) return false;
    lock.current = true;
    setBusy(key);
    setFeedback((previous) => (previous?.place === place ? null : previous));
    try {
      const ok = await action();
      if (ok) {
        if (success) say(place, success);
      } else
        setFeedback((previous) =>
          previous?.place === place && previous.error
            ? previous
            : { place, error: true, n: ++messages.current, text: "No se pudo guardar el cambio. Revisá el aviso y volvé a intentar." },
        );
      return ok;
    } catch {
      say(place, "Se interrumpió la conexión. Revisá el estado antes de repetir el cambio.", true);
      return false;
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  const feedbackAt = (place: FeedbackPlace) =>
    feedback?.place === place ? (
      <p key={feedback.n} className={feedback.error ? "workshop-error" : "workshop-success saved-pulse"} role={feedback.error ? "alert" : "status"}>
        {feedback.text}
      </p>
    ) : null;

  function openSection(next: AdminSection) {
    setFeedback(null);
    pushView("intercambio_administrar", ex.id, next, true);
    window.scrollTo({ top: 0 });
  }
  function backToMenu() {
    setFeedback(null);
    setConfirmDraw(false);
    setMemberConfirm(null);
    if (openedFromMenu()) window.history.back();
    else replaceView("intercambio_administrar", ex.id, null);
    window.scrollTo({ top: 0 });
  }

  const invitationUrl = () => `${window.location.origin}/unirse/${ex.inviteCode}`;
  async function copyInvite() {
    if (!real) {
      say("invite", "Los enlaces de la demo son de ejemplo. Creá un intercambio con tu cuenta para invitar.");
      return;
    }
    const url = invitationUrl();
    setShareUrl(url);
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopyFallback("");
      say("invite", "Enlace copiado. Ya podés enviarlo a tu grupo.");
    } catch {
      setCopyFallback(url);
    }
  }
  async function shareInvite() {
    if (!real) return copyInvite();
    const url = invitationUrl();
    setShareUrl(url);
    if (!navigator.share) return copyInvite();
    try {
      await navigator.share({ title: ex.name, text: `¡Te invito a ${ex.name} en Papelito!`, url });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) await copyInvite();
    }
  }

  function openDraw() {
    if (!drawn && (pollState !== "none" || missingPeople > 0 || !enrolling)) return;
    drawTrigger.current = document.activeElement as HTMLElement | null;
    if (drawn) setRedrawDraft({ exchangeId: ex.id, version: ex.currentDrawVersion ?? 0, rules: [...rules] });
    setFeedback(null);
    setDrawDone(false);
    setConfirmDraw(true);
  }
  function closeDraw() {
    setConfirmDraw(false);
    setRedrawDraft(null);
    setFeedback(null);
    setReason("");
    // Back to the button that opened the confirmation.
    const trigger = drawTrigger.current;
    setTimeout(() => (trigger?.isConnected ? trigger : document.getElementById(drawn ? "preparar-nuevo-sorteo" : "preparar-sorteo"))?.focus(), 0);
  }
  async function draw() {
    if (!real) {
      say("draw", "Este grupo es de ejemplo. En tus intercambios reales el sorteo se guarda para cada participante.");
      return;
    }
    if (redrawing && reason.trim().length < 6) {
      say("draw", "Contá el motivo del nuevo sorteo en al menos 6 caracteres.", true);
      return;
    }
    if (redrawing && (!redrawDraft || redrawDraft.exchangeId !== ex.id)) {
      say("draw", "Volvé a preparar el nuevo sorteo para revisar sus restricciones.", true);
      return;
    }
    const ok = await run("draw", "draw", async () => {
      const result = await real.executeDraw(
        ex.id,
        redrawing ? reason.trim() : undefined,
        redrawing && redrawDraft
          ? {
              expectedVersion: redrawDraft.version,
              restrictions: redrawDraft.rules.map((rule) => ({ giverUserId: rule.giverId, excludedReceiverUserId: rule.receiverId })),
            }
          : undefined,
      );
      if (!result.success) {
        say("draw", result.error ?? "No se pudo hacer el sorteo. Revisá las restricciones.", true);
        return false;
      }
      return true;
    });
    if (ok) {
      setConfirmDraw(false);
      setReason("");
      setRedrawDraft(null);
      setDrawDone(true);
      setTimeout(() => document.getElementById("sorteo-listo")?.focus(), 0);
    }
  }
  async function persistRules(next: DrawRule[]) {
    const payload = next.map((r) => ({ giverUserId: r.giverId, excludedReceiverUserId: r.receiverId }));
    return run("rules", "rules", async () => (real ? real.saveExclusions(ex.id, payload) : demo ? demo.saveExclusions(ex.id, payload) : false), "Restricciones guardadas.");
  }
  function goToPoll() {
    requestFocus({ view: "intercambio_detalle", exchangeId: ex.id, target: POLL_CONTROL_ID });
    navigate?.("intercambio_detalle", ex.id);
  }

  if (drawRequested && (drawn || pollState !== "checking")) {
    setDrawRequested(false);
    if (drawn || (enrolling && pollState === "none" && missingPeople === 0)) {
      if (drawn) setRedrawDraft({ exchangeId: ex.id, version: ex.currentDrawVersion ?? 0, rules: [...rules] });
      setDrawDone(false);
      setConfirmDraw(true);
    }
  }

  const drawConfirmation = confirmDraw && (drawn || pollState === "none") && (
    <div className="confirmation-note" role="group" aria-labelledby="draw-confirm-title">
      <h3 id="draw-confirm-title" tabIndex={-1} ref={drawConfirmTitle}>
        {redrawing ? "Un nuevo sorteo para todos" : "¿Repartimos los papelitos?"}
      </h3>
      <p>
        Participan {approved.length} personas aprobadas.{" "}
        {pending.length > 0 && `${pending.length} solicitudes pendientes quedarán fuera.`} Cada persona verá únicamente a quien le corresponde.
      </p>
      <p>El sorteo arma un solo círculo con todo el grupo: dos personas nunca se regalan entre sí.</p>
      {!redrawing && registrationOpen && (
        <p>
          La inscripción sigue abierta hasta el {formatEventDate(ex.registrationDeadline)}. Si sorteás ahora, nadie más podrá unirse con el enlace.
        </p>
      )}
      {approved.length === 3 && <p>Con solo 3 personas, cada quien puede deducir quién le regala. Si el secreto importa, sumá a alguien más antes de sortear.</p>}
      {/* Restrictions are easy to forget before the first draw: say how many there are and where to add them. */}
      {!redrawing && (
        <div className={`draw-check${rules.length === 0 ? " draw-check--none" : ""}`}>
          <p>
            {rules.length === 0 ? (
              <><strong>Sin restricciones:</strong> a cualquier persona le puede tocar cualquier otra, incluso su pareja o alguien de su casa.</>
            ) : (
              <><strong>{rules.length === 1 ? "1 restricción" : `${rules.length} restricciones`}</strong> {rules.length === 1 ? "se va" : "se van"} a respetar.</>
            )}
          </p>
          <button type="button" className="paper-text-button" onClick={() => revealControl(RESTRICTIONS_ID)}>
            {rules.length === 0 ? "Agregar restricciones antes de sortear" : "Revisar restricciones"}
          </button>
        </div>
      )}
      {/* Repeating changes papelitos people already opened: say how many (never who). */}
      {drawn && typeof ex.openedPapers === "number" && (
        <p className="draw-check">
          {ex.openedPapers === 0 ? (
            "Nadie abrió todavía su papelito de este sorteo."
          ) : (
            <><strong>{ex.openedPapers === 1 ? "1 persona ya abrió su papelito" : `${ex.openedPapers} personas ya abrieron su papelito`}</strong>: con el nuevo sorteo les puede tocar otra persona. Avisales antes y pediles que lo abran de nuevo.</>
          )}
        </p>
      )}
      {redrawing && redrawDraft?.exchangeId === ex.id && (
        <DrawRestrictionsEditor
          participants={approved}
          rules={redrawDraft.rules}
          busy={!!busy}
          draft
          embedded
          onChange={(next) => {
            setRedrawDraft({ ...redrawDraft, rules: next });
            setFeedback(null);
            return true;
          }}
        />
      )}
      {redrawing && (
        <label className="workshop-field">
          Motivo del nuevo sorteo
          <small>Todas las personas del grupo van a ver este motivo; no nombres a nadie por su asignación.</small>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} minLength={6} maxLength={500} rows={2} />
        </label>
      )}
      {feedbackAt("draw")}
      <div className="workshop-actions">
        <button className="paper-button" disabled={!!busy} aria-busy={busy === "draw"} onClick={draw}>
          {busy === "draw" ? "Repartiendo secretos…" : redrawing ? "Confirmar nuevo sorteo" : "Confirmar sorteo"}
        </button>
        <button className="paper-text-button" disabled={!!busy} onClick={closeDraw}>
          Todavía no
        </button>
      </div>
    </div>
  );

  const drawStatus = closed
    ? "El intercambio cerró."
    : drawn
      ? `Sorteado${(ex.currentDrawVersion ?? 1) > 1 ? ` · versión ${ex.currentDrawVersion}` : ""}. Podés repetirlo.`
      : missingPeople > 0
        ? `Faltan ${missingPeople} ${missingPeople === 1 ? "persona aprobada" : "personas aprobadas"} para sortear.`
        : pollState === "open"
          ? "Falta cerrar la encuesta de presupuesto."
          : pollState === "none"
            ? "Listo para sortear."
            : "Revisando la encuesta de presupuesto.";
  const menu: Array<{ key: AdminSection; detail: string; badge?: string }> = [
    { key: "datos", detail: closed ? "El intercambio cerró: solo lectura." : "Nombre, fechas, presupuesto, descripción y tema." },
    {
      key: "personas",
      detail: `${approved.length} ${approved.length === 1 ? "persona participa" : "personas participan"}. Enlace, solicitudes, reglas y cupos.`,
      badge: pending.length ? `${pending.length} por aprobar` : undefined,
    },
    { key: "sorteo", detail: drawStatus },
    {
      key: "funciones",
      detail: `${levelTitle}. ${settings.ideas ? (settings.ideasPublic ? "Todo el grupo ve los deseos." : "Solo quien regala ve los deseos.") : "Los deseos van por otro lado."}`,
    },
  ];
  const menuItem = (item: { key: AdminSection; detail: string; badge?: string }, danger = false) => (
    <li key={item.key}>
      <button
        id={`admin-menu-${item.key}`}
        className={`admin-menu-item${danger ? " danger" : ""}`}
        aria-current={section === item.key ? "page" : undefined}
        onClick={() => (section === item.key ? undefined : openSection(item.key))}
      >
        <span className="admin-menu-title">{TITLES[item.key]}</span>
        {item.badge && <span className="admin-menu-badge">{item.badge}</span>}
        <span className="admin-menu-detail">{item.detail}</span>
        <span className="admin-menu-arrow" aria-hidden="true">›</span>
      </button>
    </li>
  );

  const sections: Record<AdminSection, () => React.ReactNode> = {
    datos: () =>
      closed ? (
        <p>El intercambio cerró. Sus datos se conservan como recuerdo y ya no se pueden cambiar.</p>
      ) : (
        <>
          <div className="admin-block">
            <h2>Nombre</h2>
            <p className="admin-current">{ex.name}</p>
            <NameEditor
              name={ex.name}
              label="Nuevo nombre del intercambio"
              buttonLabel="Cambiar nombre del intercambio"
              maxLength={100}
              onSave={async (value, previous) => {
                if (real) {
                  const result = await callServerAction(() => renameExchangeAction(ex.id, value, previous));
                  if (!result.success) throw new Error(result.error || "No pudimos cambiar el nombre.");
                  if (!(await real.refreshNow())) throw new Error("El nombre se guardó. Actualizá la página para verlo al día.");
                } else demo?.renameExchange(ex.id, value);
              }}
            />
          </div>
          <div className="admin-block">
            <ExchangeDetailsEditor exchange={ex} />
          </div>
          <div className="admin-block">
            <ThemePicker
              value={ex.selectedTheme}
              extraThemesEnabled={real ? real.extraThemesEnabled : true}
              onChange={(t) =>
                void run(
                  "theme",
                  "theme",
                  async () => {
                    if (real) {
                      const res = await real.updateExchangeTheme(ex.id, t);
                      if (!res.success && res.error) {
                        say("theme", res.error, true);
                      }
                      return res.success;
                    }
                    demo?.updateExchangeTheme(ex.id, t);
                    return true;
                  },
                  "Tema actualizado.",
                )
              }
              legend="Tema de la celebración"
              labelMode="full"
              help={
                real && !real.extraThemesEnabled && isExtraThemeKey(ex.selectedTheme)
                  ? `Este intercambio conserva su tema actual (${THEME_CONFIG[ex.selectedTheme].label}).`
                  : undefined
              }
              disabled={!!busy}
            />
            {feedbackAt("theme")}
          </div>
        </>
      ),
    personas: () => (
      <>
        <div className="admin-block" aria-labelledby="invitacion-titulo">
          <h2 id="invitacion-titulo">Invitación</h2>
          {enrolling ? (
            <>
              <p>
                Compartí el enlace con tu familia o tus amigos.{ex.requiresApproval && " Vos decidís quién entra."}
              </p>
              <div className="invite-actions">
                <button id="compartir-invitacion" className="paper-button" onClick={shareInvite} disabled={shareUnavailable}>
                  Compartir invitación
                </button>
                <button className="paper-outline-button" onClick={copyInvite} disabled={shareUnavailable}>
                  Copiar enlace
                </button>
                <button
                  className="paper-text-button"
                  onClick={() => {
                    if (real) setShareUrl(invitationUrl());
                    else void copyInvite();
                  }}
                  disabled={shareUnavailable}
                >
                  Preparar para WhatsApp
                </button>
              </div>
              {feedbackAt("invite")}
              {!shareUnavailable && <InvitationQR url={real ? `/unirse/${ex.inviteCode}` : "/?mode=demo"} name={ex.name} />}
              {!real && <p className="field-help">El QR de ejemplo abre la demo; las invitaciones reales se crean con tu cuenta.</p>}
              {shareUnavailable && <p className="field-help">No hay una invitación vigente. Revisá el cierre de inscripción antes de renovar el enlace.</p>}
              {shareUrl && (
                <a
                  className="paper-outline-button"
                  href={`https://wa.me/?text=${encodeURIComponent(`¡Te invito a ${ex.name} en Papelito! ${shareUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir WhatsApp ↗
                </a>
              )}
              {copyFallback && (
                <label className="workshop-field">
                  Copiá este enlace
                  <input readOnly value={copyFallback} onFocus={(e) => e.target.select()} />
                  <small>No pudimos usar el portapapeles. Seleccioná y copiá el enlace.</small>
                </label>
              )}
              {real && (
                <details className="workshop-options">
                  <summary>Reemplazar el enlace</summary>
                  <p>El enlace anterior dejará de funcionar. Usalo si se compartió con personas que no conocés.</p>
                  {!renew ? (
                    <button className="paper-text-button" onClick={() => setRenew(true)}>
                      Quiero cambiarlo
                    </button>
                  ) : (
                    <div className="workshop-actions">
                      <button
                        className="paper-outline-button"
                        disabled={!!busy}
                        onClick={() =>
                          void run(
                            "invite",
                            "invite",
                            async () => {
                              const token = await real.regenerateInviteLink(ex.id);
                              if (!token) return false;
                              setShareUrl("");
                              setCopyFallback("");
                              setRenew(false);
                              return true;
                            },
                            "Enlace renovado. Copiá o compartí la nueva invitación.",
                          )
                        }
                      >
                        Confirmar cambio de enlace
                      </button>
                      <button className="paper-text-button" onClick={() => setRenew(false)} disabled={!!busy}>
                        Conservar enlace
                      </button>
                    </div>
                  )}
                </details>
              )}
            </>
          ) : (
            <p>{closed ? "El intercambio cerró y el enlace ya no funciona." : "El sorteo ya se hizo: el enlace no admite personas nuevas."}</p>
          )}
        </div>

        <div className="admin-block" aria-labelledby="solicitudes-titulo">
          <h2 id="solicitudes-titulo">Solicitudes{pending.length ? ` · ${pending.length}` : ""}</h2>
          {!pending.length && <p>No hay solicitudes por revisar.</p>}
          {enrolling &&
            pending.map((p, index) => (
              <div key={p.id} className="pending-row">
                <strong>{p.alias}</strong>
                <div className="workshop-actions">
                  <button
                    id={index === 0 ? "primera-solicitud" : undefined}
                    className="paper-button"
                    disabled={!!busy}
                    onClick={() =>
                      !real
                        ? say("members", DEMO_ONLY_MESSAGE)
                        : void run(p.id, "members", () => real.manageMember(p.id, "approved"), `${p.alias} ya está en el intercambio.`)
                    }
                  >
                    Aprobar a {p.alias}
                  </button>
                  <button className="paper-text-button" disabled={!!busy} onClick={() => setMemberConfirm({ id: p.id, action: "reject" })}>
                    Rechazar a {p.alias}
                  </button>
                </div>
              </div>
            ))}
          {!enrolling && pending.length > 0 && <p className="field-help">Después del sorteo, las solicitudes pendientes ya no se pueden aprobar.</p>}
          {canManageMembers && rejected.length > 0 && (
            <details className="workshop-options">
              <summary>Solicitudes rechazadas ({rejected.length})</summary>
              <p className="field-help">Podés volver a aprobar a alguien mientras la inscripción esté abierta.</p>
              {rejected.map((p) => (
                <div key={p.id} className="pending-row">
                  <strong>{p.alias}</strong>
                  <button
                    className="paper-outline-button"
                    disabled={!!busy}
                    onClick={() => void run(p.id, "members", () => real!.manageMember(p.id, "approved"), `${p.alias} volvió al intercambio.`)}
                  >
                    Volver a aprobar a {p.alias}
                  </button>
                </div>
              ))}
            </details>
          )}
        </div>

        <div className="admin-block" aria-labelledby="participantes-titulo">
          <h2 id="participantes-titulo">Participantes · {approved.length}</h2>
          <ul className="participant-list">
            {approved.map((p) => (
              <li key={p.id}>
                <span className="participant-avatar" style={{ background: p.avatarColor }} aria-hidden="true">
                  {p.alias.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <strong>
                    {p.alias}
                    {p.isOrganizer && <small> · Organiza</small>}
                    {p.represented && <small> · A cargo de un adulto</small>}
                  </strong>
                  {settings.ideas && (
                    <span>{p.wishCount ? `${p.wishCount} ${p.wishCount === 1 ? "idea compartida" : "ideas compartidas"}` : "Todavía sin ideas de regalo"}</span>
                  )}
                </div>
                {canManageMembers && !p.isOrganizer && (
                  <button
                    className="paper-text-button participant-action"
                    disabled={!!busy}
                    aria-label={`Quitar a ${p.alias} del intercambio`}
                    onClick={() => setMemberConfirm({ id: p.id, action: "remove" })}
                  >
                    Quitar
                  </button>
                )}
              </li>
            ))}
          </ul>
          {confirmingMember && memberConfirm && (
            <div className="confirmation-note" role="group" aria-labelledby="member-confirm-title">
              <h3 id="member-confirm-title" tabIndex={-1} ref={memberConfirmTitle}>
                {memberConfirm.action === "reject" ? `¿Rechazar a ${confirmingMember.alias}?` : `¿Quitar a ${confirmingMember.alias} del intercambio?`}
              </h3>
              <p>
                {memberConfirm.action === "reject"
                  ? "No va a poder entrar con este enlace."
                  : "Deja de participar en el sorteo y se borran las restricciones donde aparece. Sus deseos personales se conservan."}{" "}
                Si tiene personas a cargo en este intercambio, también salen. Podés volver a aprobar a {confirmingMember.alias} desde «Solicitudes rechazadas» antes del sorteo.
              </p>
              <div className="workshop-actions">
                <button
                  className="paper-button"
                  disabled={!!busy}
                  aria-busy={busy === confirmingMember.id}
                  onClick={async () => {
                    if (!real) {
                      setMemberConfirm(null);
                      say("members", DEMO_ONLY_MESSAGE);
                      return;
                    }
                    const done = await run(
                      confirmingMember.id,
                      "members",
                      () => real.manageMember(confirmingMember.id, "rejected"),
                      memberConfirm.action === "reject" ? `Rechazaste la solicitud de ${confirmingMember.alias}.` : `${confirmingMember.alias} ya no participa.`,
                    );
                    if (done) setMemberConfirm(null);
                  }}
                >
                  {memberConfirm.action === "reject" ? "Sí, rechazar" : "Sí, quitar"}
                </button>
                <button className="paper-text-button" disabled={!!busy} onClick={() => setMemberConfirm(null)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
          {feedbackAt("members")}
        </div>

        <OrganizationTools key={`organization-admin:${ex.id}`} exchange={ex} mode="admin" />
      </>
    ),
    sorteo: () => (
      <>
        {!closed && !drawn && (
          <dl className="stage-facts">
            <div>
              <dt>{approved.length === 1 ? "Persona aprobada" : "Personas aprobadas"}</dt>
              <dd>{approved.length}</dd>
            </div>
            <div>
              <dt>Por aprobar</dt>
              <dd>{pending.length}</dd>
            </div>
            {settings.ideas && (
              <div>
                <dt>Sin ideas de regalo</dt>
                <dd>{missingIdeas}</dd>
              </div>
            )}
            <div>
              <dt>Inscripción hasta</dt>
              <dd>{formatEventDate(ex.registrationDeadline)}</dd>
            </div>
          </dl>
        )}
        {drawDone && (
          <div className="workshop-success saved-pulse" role="status">
            <h2 id="sorteo-listo" tabIndex={-1}>¡Sorteo listo!</h2>
            <p>Cada persona puede abrir su propio papelito.</p>
            <button className="paper-button" onClick={() => navigate?.("intercambio_detalle", ex.id)}>
              Volver al intercambio
            </button>
          </div>
        )}
        {closed ? (
          <p>El intercambio cerró; ya no hay sorteos.</p>
        ) : drawn ? (
          <div className="admin-block">
            <h2>Repetir sorteo</h2>
            <p>El nuevo sorteo reemplaza las asignaciones del grupo. Avisales antes de hacerlo. Podés ajustar las restricciones al prepararlo.</p>
            {!confirmDraw && (
              <button id="preparar-nuevo-sorteo" className="paper-outline-button" disabled={!!busy} onClick={openDraw}>
                Preparar nuevo sorteo
              </button>
            )}
            {drawConfirmation}
          </div>
        ) : (
          <>
            <div className="admin-block" aria-busy={pollState === "checking"}>
              <h2>Preparar el sorteo</h2>
              {!enrolling ? (
                <p>La inscripción todavía no está abierta.</p>
              ) : missingPeople > 0 ? (
                <>
                  <p>
                    Faltan {missingPeople} {missingPeople === 1 ? "persona aprobada" : "personas aprobadas"} para sortear. Para sortear hacen falta al menos {required}.
                  </p>
                  <button className="paper-outline-button" onClick={() => openSection("personas")}>
                    Ir a personas e invitaciones
                  </button>
                </>
              ) : pollState === "open" ? (
                <>
                  <p>Falta cerrar la encuesta de presupuesto. Mientras siga abierta, el sorteo no se puede hacer.</p>
                  <button className="paper-outline-button" onClick={goToPoll}>
                    Ir a la encuesta
                  </button>
                </>
              ) : pollState === "checking" ? (
                <p role="status">Revisando la encuesta de presupuesto…</p>
              ) : pollState === "failed" ? (
                <>
                  <p role="alert">No pudimos revisar la encuesta de presupuesto. Sin saber si sigue abierta, el sorteo queda en pausa.</p>
                  <button className="paper-outline-button" onClick={budgetPoll.retry}>
                    Volver a intentar
                  </button>
                </>
              ) : (
                !confirmDraw && (
                  <button id="preparar-sorteo" className="paper-button" disabled={!!busy} onClick={openDraw}>
                    Preparar sorteo
                  </button>
                )
              )}
              {drawConfirmation}
            </div>
            <div className="admin-block" id={RESTRICTIONS_ID} tabIndex={-1}>
              <DrawRestrictionsEditor participants={approved} rules={rules} busy={!!busy} embedded onChange={persistRules} />
              {feedbackAt("rules")}
            </div>
          </>
        )}
      </>
    ),
    funciones: () => (
      <ExchangeSettingsPanel key={`settings:${ex.id}`} exchange={ex} embedded={editable} readOnly={!editable} />
    ),
    edicion: () => <RepeatExchange key={ex.id} exchange={ex} embedded />,
    cierre: () =>
      real ? (
        <ExchangeLifecycleControls exchange={ex} embedded />
      ) : (
        <p>En la demo no se puede finalizar, cancelar, transferir ni eliminar un intercambio. En tus intercambios reales, cada opción pide confirmación.</p>
      ),
  };

  return (
    <div className={`workshop-page admin-page ${themeClassNames(ex.selectedTheme, ex.id)}`} data-theme={ex.selectedTheme}>
      <div className="admin-topbar">
        {section ? (
          <button className="paper-text-button back-link" onClick={backToMenu}>
            <span aria-hidden="true">←</span> Volver al menú
          </button>
        ) : (
          <button className="paper-text-button back-link" onClick={() => goBack?.("intercambio_detalle", ex.id)}>
            <span aria-hidden="true">←</span> Volver al intercambio
          </button>
        )}
        {real && (
          <button className="paper-text-button" disabled={real.isRefreshing} onClick={() => void real.refreshNow()}>
            {real.isRefreshing ? "Actualizando…" : "Actualizar grupo"}
          </button>
        )}
      </div>
      <header className="admin-header">
        <p className="workshop-step">{section ? `Administrar · ${ex.name}` : ex.name}</p>
        <h1 id="admin-title" ref={titleRef} tabIndex={-1}>{section ? TITLES[section] : "Administrar intercambio"}</h1>
        {!section && <p className="admin-lead">Elegí qué querés revisar. Cada parte se abre sola, con un botón para volver.</p>}
      </header>
      <div className={`admin-layout${section ? " has-section" : ""}`}>
        <nav className="admin-nav" aria-label="Secciones de administración">
          <ul className="admin-menu">{menu.map((item) => menuItem(item))}</ul>
          <ul className="admin-menu admin-menu-end">
            {menuItem({ key: "edicion", detail: "Otro intercambio con la misma gente y otra sorpresa." })}
            {menuItem({ key: "cierre", detail: "Finalizar, cancelar, transferir o eliminar el intercambio." }, true)}
          </ul>
        </nav>
        {section && (
          <section className="workshop-sheet admin-section" aria-labelledby="admin-title">
            {sections[section]()}
          </section>
        )}
      </div>
    </div>
  );
}
