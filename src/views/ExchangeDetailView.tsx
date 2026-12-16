"use client";

import { useEffect, useRef, useState } from "react";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import { THEME_CONFIG } from "@/lib/theme";
import { formatEventDate, formatMoney } from "@/lib/event-dates";
import { getCostaRicaTodayDate } from "@/lib/date/costa-rica";
import { countdownText } from "@/lib/calendar";
import type { ThemeKey } from "@/types";
import { ExchangeLifecycleControls } from "@/components/ExchangeLifecycleControls";
import { PaperIllustration } from "@/components/PaperIllustration";
import { AnonymousMessages } from '@/components/AnonymousMessages';
import { InvitationQR } from '@/components/InvitationQR';
import { RepeatExchange } from '@/components/RepeatExchange';
import { ExchangeCalendar } from '@/components/ExchangeCalendar';
import { BudgetPoll, POLL_CONTROL_ID, POLL_SECTION_ID, RepresentedParticipants, useBudgetPoll } from '@/components/SelectedExchangeTools';
import { OrganizationTools } from '@/components/OrganizationTools';
import { ExchangeSettingsPanel, IDEAS_PUBLIC_CONTROL_ID } from '@/components/ExchangeSettingsPanel';
import { ExchangeDetailsEditor, DEADLINE_CONTROL_ID } from '@/components/ExchangeDetailsEditor';
import { GroupIdeas } from '@/components/GroupIdeas';
import { PaperIdeas } from '@/components/PaperIdeas';
import { DrawRestrictionsEditor, type DrawRule } from '@/components/DrawRestrictionsEditor';
import { ExchangeStageCard } from '@/components/ExchangeStageCard';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { DEFAULT_EXCHANGE_SETTINGS, LEVELS, ideasElsewhere } from '@/lib/exchange-settings';
import { exchangeStage, type StageActionKind } from '@/lib/dashboard/exchange-stage';
import { revealControl } from '@/lib/reveal-control';
import { useOnline } from '@/lib/use-online';
import { NameEditor } from '@/components/NameEditor';
import { renameExchangeAction } from '@/lib/data/name-actions';
import { callServerAction } from '@/lib/client-actions';

/** Where a message about the last change is shown: next to the control that made it. */
type FeedbackPlace = "stage" | "invite" | "members" | "draw" | "theme" | "rules";

export function ExchangeDetailView() {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const online = useOnline();
  const exchange = real ? real.currentExchange : demo?.currentExchange;
  // Shared with the poll's own section: the stage must know whether it is still open.
  const budgetPoll = useBudgetPoll(
    exchange,
    !!exchange && (exchange.currentUserMemberStatus ?? "approved") === "approved" && (exchange.settings?.gathering ?? true),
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
  const [reason, setReason] = useState("");
  const [redrawDraft, setRedrawDraft] = useState<{ exchangeId: string; version: number; rules: DrawRule[] } | null>(null);
  const [memberConfirm, setMemberConfirm] = useState<{ id: string; action: "reject" | "remove" } | null>(null);
  const memberConfirmTitle = useRef<HTMLHeadingElement>(null);
  const drawConfirmTitle = useRef<HTMLHeadingElement>(null);
  const drawTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => { if (memberConfirm) memberConfirmTitle.current?.focus(); }, [memberConfirm]);
  // A confirmation takes the focus, so the next key press is about it.
  useEffect(() => { if (confirmDraw) drawConfirmTitle.current?.focus(); }, [confirmDraw]);
  const [demoRules, setDemoRules] = useState<
    Array<{ giverId: string; receiverId: string }>
  >([]);

  // The demo has no server: `real` is null, and calling it would read as a connection failure.
  const DEMO_ONLY_MESSAGE = "Este grupo es de ejemplo. En tus intercambios reales, esta decisión se guarda para el grupo.";
  const say = (place: FeedbackPlace, text: string, error = false) =>
    setFeedback({ place, text, error, n: ++messages.current });
  // A success message appears only after the server confirmed the change.
  async function run(
    key: string,
    place: FeedbackPlace,
    action: () => Promise<boolean>,
    success = "",
  ) {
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
      <p
        key={feedback.n}
        className={feedback.error ? "workshop-error" : "workshop-success saved-pulse"}
        role={feedback.error ? "alert" : "status"}
      >
        {feedback.text}
      </p>
    ) : null;

  if (!exchange) {
    // Only the first wait for this exchange gets a placeholder; afterwards
    // the page says why it cannot be shown and how to try again.
    const firstLoad = !!real && (real.isRefreshing || (real.isLoading && !real.lastSyncedAt));
    if (firstLoad) {
      return (
        <div className="workshop-page">
          <LoadingSkeleton kind="detail" label="Abriendo tu intercambio…" />
        </div>
      );
    }
    const problem = !real
      ? null
      : !online
        ? { title: "Sin conexión.", text: "Este intercambio se carga cuando vuelva la conexión. Lo que ya tenías abierto sigue en tu copia de lectura, si la guardaste." }
        : real.errorMessage
          ? { title: "No pudimos abrir este intercambio.", text: real.errorMessage }
          : null;
    return (
      <div className="workshop-page compact-page">
        <div className="workshop-sheet">
          <h1>{problem?.title ?? "Este intercambio no está disponible para tu cuenta."}</h1>
          <p role={problem ? "alert" : "status"}>
            {problem?.text ?? "Puede que lo hayan eliminado o que ya no participes en él."}
          </p>
          <div className="workshop-actions">
            {real && problem && (
              <button
                className="paper-button"
                disabled={real.isRefreshing || !online}
                onClick={() => void real.refreshNow()}
              >
                Intentar de nuevo
              </button>
            )}
            <button
              className={problem ? "paper-text-button" : "paper-button"}
              onClick={() => navigate?.("intercambios_lista")}
            >
              Volver a mis intercambios
            </button>
          </div>
        </div>
      </div>
    );
  }

  const ex = exchange;
  const settings = ex.settings ?? DEFAULT_EXCHANGE_SETTINGS;
  const today = getCostaRicaTodayDate();
  // The server rejects a draw while the poll is open and «Encuesta de presupuesto y asistencia» is on;
  // while the answer is on its way or failed, it is unknown, and the draw waits too.
  const pollForStage = budgetPoll.status === "checking" || budgetPoll.status === "failed"
    ? budgetPoll.status
    : budgetPoll.poll && !budgetPoll.poll.closed ? "open" : "none";
  const pollBlocksDraw = settings.gathering && ex.status === "inscripcion_abierta" && pollForStage !== "none";
  const stage = exchangeStage(ex, today, { budgetPoll: settings.gathering && ex.status === "inscripcion_abierta" ? pollForStage : "none" });
  const togglePurchased = (wishId: string) =>
    real ? real.toggleWishPurchased(ex.id, wishId) : demo?.toggleWishPurchased(ex.id, wishId);
  const approved = ex.participants.filter(
    (p) => (p.status ?? "approved") === "approved",
  );
  const pending = ex.participants.filter((p) => p.status === "pending");
  const rejected = ex.participants.filter((p) => p.status === "rejected");
  // Changing who participates is only possible before the draw.
  const canManageMembers = !!real && ex.isCurrentUserOrganizer && ex.status === "inscripcion_abierta";
  const confirmingMember = memberConfirm ? ex.participants.find((p) => p.id === memberConfirm.id) : undefined;
  const missing = approved.filter((p) => !p.wishCount);
  const closed = ["finalizado", "cancelado"].includes(ex.status);
  const canEnter = (ex.currentUserMemberStatus ?? "approved") === "approved";
  const owner = ex.isCurrentUserOrganizer;
  const editable = owner && canEnter && !closed;
  const canInvite = owner && canEnter && ex.status === "inscripcion_abierta";
  const shareUnavailable = !!real && !ex.inviteCode;
  const rules = real ? (ex.exclusions ?? []) : demoRules;
  const drawn = ex.status === "sorteado";
  // After a draw, any new draw replaces the assignments and needs a reason.
  const redrawing = drawn || (ex.currentDrawVersion ?? 0) > 0;
  const registrationOpen = ex.status === "inscripcion_abierta" && today <= ex.registrationDeadline;
  const levelTitle = LEVELS.find((item) => item.key === settings.level)?.title;
  const invitationUrl = () =>
    `${window.location.origin}/unirse/${ex.inviteCode}`;
  const toAdmin = () => revealControl("administrar-titulo");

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
      await navigator.share({
        title: ex.name,
        text: `¡Te invito a ${ex.name} en Papelito!`,
        url,
      });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError"))
        await copyInvite();
    }
  }
  function openDraw() {
    if (pollBlocksDraw && !drawn) return;
    drawTrigger.current = document.activeElement as HTMLElement | null;
    if (drawn) setRedrawDraft({ exchangeId: ex.id, version: ex.currentDrawVersion ?? 0, rules: [...rules] });
    setFeedback(null);
    setConfirmDraw(true);
  }
  function closeDraw() {
    setConfirmDraw(false);
    setRedrawDraft(null);
    setFeedback(null);
    setReason("");
    // Back to the button that opened the confirmation (the new-draw button is drawn again).
    const trigger = drawTrigger.current;
    setTimeout(() => (trigger?.isConnected ? trigger : document.getElementById("preparar-nuevo-sorteo"))?.focus(), 0);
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
    const ok = await run(
      "draw",
      "draw",
      async () => {
        const result = await real.executeDraw(
          ex.id,
          redrawing ? reason.trim() : undefined,
          redrawing && redrawDraft ? {
            expectedVersion: redrawDraft.version,
            restrictions: redrawDraft.rules.map(rule => ({
              giverUserId: rule.giverId,
              excludedReceiverUserId: rule.receiverId,
            })),
          } : undefined,
        );
        if (!result.success) {
          say("draw", result.error ?? "No se pudo hacer el sorteo. Revisá las restricciones.", true);
          return false;
        }
        return true;
      },
    );
    if (ok) {
      setConfirmDraw(false);
      setReason("");
      setRedrawDraft(null);
      say("stage", "¡Sorteo listo! Cada persona puede abrir su propio papelito.");
      setTimeout(() => document.getElementById("stage-title")?.focus(), 0);
    }
  }
  async function persistRules(next: typeof rules) {
    return run(
      "rules",
      "rules",
      async () => {
        if (real)
          return real.saveExclusions(
            ex.id,
            next.map((r) => ({
              giverUserId: r.giverId,
              excludedReceiverUserId: r.receiverId,
            })),
          );
        setDemoRules(next);
        return true;
      },
      "Restricciones guardadas.",
    );
  }
  function stageAction(kind: StageActionKind) {
    switch (kind) {
      case "open_paper":
      case "view_paper":
        navigate?.("asignacion_revelar", ex.id);
        return;
      case "add_wishes":
        navigate?.("deseos_lista");
        return;
      case "review_requests":
        revealControl("primera-solicitud");
        return;
      case "invite":
        revealControl("compartir-invitacion");
        return;
      case "prepare_draw":
        openDraw();
        return;
      case "change_deadline":
        if (!revealControl(DEADLINE_CONTROL_ID)) toAdmin();
        return;
      case "close_group":
        if (!revealControl("finalizar-intercambio")) toAdmin();
        return;
      case "close_budget_poll":
        if (!revealControl(POLL_CONTROL_ID)) revealControl(POLL_SECTION_ID);
        return;
      case "retry_budget_poll":
        budgetPoll.retry();
        return;
      case "check_access":
        void real?.refreshNow();
        return;
    }
  }

  // Hidden while the poll blocks the first draw; the server checks it again on confirming.
  const drawConfirmation = confirmDraw && owner && !(pollBlocksDraw && !drawn) && (
    <div className="confirmation-note" role="group" aria-labelledby="draw-confirm-title">
      <h3 id="draw-confirm-title" tabIndex={-1} ref={drawConfirmTitle}>
        {redrawing ? "Un nuevo sorteo para todos" : "¿Repartimos los papelitos?"}
      </h3>
      <p>
        Participan {approved.length} personas aprobadas.{" "}
        {pending.length > 0 &&
          `${pending.length} solicitudes pendientes quedarán fuera.`}{" "}
        Cada persona verá únicamente a quien le corresponde.
      </p>
      {!redrawing && registrationOpen && (
        <p>
          La inscripción sigue abierta hasta el{" "}
          {formatEventDate(ex.registrationDeadline)}. Si sorteás
          ahora, nadie más podrá unirse con el enlace.
        </p>
      )}
      {approved.length === 3 && (
        <p>
          Con solo 3 personas, cada quien puede deducir quién le
          regala. Si el secreto importa, sumá a alguien más antes
          de sortear.
        </p>
      )}
      {redrawing && redrawDraft?.exchangeId === ex.id && (
        <DrawRestrictionsEditor
          participants={approved}
          rules={redrawDraft.rules}
          busy={!!busy}
          draft
          embedded
          onChange={rules => {
            setRedrawDraft({ ...redrawDraft, rules });
            setFeedback(null);
            return true;
          }}
        />
      )}
      {redrawing && (
        <label className="workshop-field">
          Motivo del nuevo sorteo
          <small>Todas las personas del grupo van a ver este motivo; no nombres a nadie por su asignación.</small>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            minLength={6}
            maxLength={500}
            rows={2}
          />
        </label>
      )}
      {feedbackAt("draw")}
      <div className="workshop-actions">
        <button
          className="paper-button"
          disabled={!!busy}
          aria-busy={busy === "draw"}
          onClick={draw}
        >
          {busy === "draw"
            ? "Repartiendo secretos…"
            : redrawing
              ? "Confirmar nuevo sorteo"
              : "Confirmar sorteo"}
        </button>
        <button
          className="paper-text-button"
          disabled={!!busy}
          onClick={closeDraw}
        >
          Todavía no
        </button>
      </div>
    </div>
  );

  const stageFacts = canEnter && !drawn && !closed
    ? [
        { label: approved.length === 1 ? "Persona aprobada" : "Personas aprobadas", value: approved.length },
        ...(owner ? [{ label: "Por aprobar", value: pending.length }] : []),
        ...(settings.ideas ? [{ label: "Sin ideas de regalo", value: missing.length }] : []),
        { label: "Inscripción hasta", value: formatEventDate(ex.registrationDeadline) },
      ]
    : undefined;
  const visibleAction = stage.action?.kind === "check_access" && !real ? { ...stage, action: null } : stage;

  const administration = owner && canEnter && (
    <section className="workshop-sheet exchange-admin" id="administrar" aria-labelledby="administrar-titulo">
      <h2 id="administrar-titulo" tabIndex={-1}>Administrar intercambio</h2>
      <p className="field-help">Lo que solo vos podés cambiar. Cada parte se abre por separado.</p>
      {editable && (
        <details className="admin-item">
          <summary>
            Cómo funciona el intercambio · {levelTitle}
            <small>Qué incluye y quién ve las ideas de regalo</small>
          </summary>
          <ExchangeSettingsPanel key={`settings:${ex.id}`} exchange={ex} embedded />
        </details>
      )}
      {editable && (
        <details className="admin-item">
          <summary>
            Fechas, presupuesto y descripción
            <small>Entrega, cierre de inscripción y monto por regalo</small>
          </summary>
          <ExchangeDetailsEditor exchange={ex} />
        </details>
      )}
      {editable && (
        <details className="admin-item">
          <summary>
            Tema de la celebración
            <small>{THEME_CONFIG[ex.selectedTheme].label}</small>
          </summary>
          <fieldset className="theme-picker">
            <legend>Elegí el tema</legend>
            <div>
              {(Object.keys(THEME_CONFIG) as ThemeKey[]).map((t) => (
                <button
                  className={`theme-choice occasion-${t}`}
                  aria-pressed={ex.selectedTheme === t}
                  disabled={!!busy}
                  key={t}
                  onClick={() =>
                    void run(
                      "theme",
                      "theme",
                      async () => {
                        if (real)
                          return real.updateExchangeTheme(ex.id, t);
                        demo?.updateExchangeTheme(ex.id, t);
                        return true;
                      },
                      "Tema actualizado.",
                    )
                  }
                >
                  <span className="theme-swatch" aria-hidden="true" />
                  {THEME_CONFIG[t].label}
                </button>
              ))}
            </div>
          </fieldset>
          {feedbackAt("theme")}
        </details>
      )}
      {editable && !drawn && (
        <details className="admin-item">
          <summary>
            Restricciones del sorteo
            <small>{rules.length ? `${rules.length} ${rules.length === 1 ? "restricción" : "restricciones"}` : "Quiénes no se pueden tocar"}</small>
          </summary>
          <DrawRestrictionsEditor participants={approved} rules={rules} busy={!!busy} embedded onChange={persistRules} />
          {feedbackAt("rules")}
        </details>
      )}
      {editable && drawn && (
        <details className="admin-item">
          <summary id="repetir-sorteo">
            Repetir sorteo
            <small>Con restricciones nuevas y un motivo para el grupo</small>
          </summary>
          <p className="field-help">
            El nuevo sorteo reemplaza las asignaciones del grupo. Avisales
            antes de hacerlo. Podés ajustar las restricciones al prepararlo.
          </p>
          {!confirmDraw && (
            <button
              id="preparar-nuevo-sorteo"
              className="paper-outline-button"
              disabled={!!busy}
              onClick={openDraw}
            >
              Preparar nuevo sorteo
            </button>
          )}
          {drawConfirmation}
        </details>
      )}
      {editable && (
        <p className="field-help admin-more">
          Las reglas, los cupos y la lista de espera están en «Reglas y cupos del intercambio», junto a lo que ve el grupo.{" "}
          <button className="paper-text-button" onClick={() => revealControl("reglas-y-cupos")}>
            Ir a reglas y cupos
          </button>
        </p>
      )}
      <RepeatExchange key={ex.id} exchange={ex} />
      <ExchangeLifecycleControls exchange={ex} />
    </section>
  );

  return (
    <div className={`workshop-page occasion-${ex.selectedTheme}`}>
      <div className="section-heading">
        <button
          className="paper-text-button back-link"
          onClick={() => goBack?.("intercambios_lista")}
        >
          ← Mis intercambios
        </button>
        {real && (
          <button
            className="paper-text-button"
            disabled={real.isRefreshing || !!busy}
            onClick={() => void real.refreshNow()}
          >
            {real.isRefreshing ? "Actualizando…" : "Actualizar grupo"}
          </button>
        )}
      </div>
      <header className="exchange-invitation">
        <div>
          <p className="workshop-step">
            {closed
              ? "Un recuerdo compartido"
              : drawn
                ? "El secreto ya está repartido"
                : "Reuní a tu gente"}
          </p>
          <h1>{ex.name}</h1>
          {owner && canEnter && !closed && <NameEditor name={ex.name} label="Nuevo nombre del intercambio" buttonLabel="Cambiar nombre del intercambio" maxLength={100} onSave={async(value, previous) => {
            if (real) {
              const result=await callServerAction(() => renameExchangeAction(ex.id,value,previous));
              if (!result.success) throw new Error(result.error || 'No pudimos cambiar el nombre.');
              if (!await real.refreshNow()) throw new Error('El nombre se guardó. Actualizá la página para verlo al día.');
            } else demo?.renameExchange(ex.id,value);
          }} />}
          <p className="occasion-label">
            {THEME_CONFIG[ex.selectedTheme].label}
          </p>
          <dl className="event-facts">
            <div>
              <dt>Entrega</dt>
              <dd>
                {formatEventDate(ex.eventDate)}
                {!closed && <small className="event-countdown">{countdownText(ex.eventDate, today, "entrega")}</small>}
              </dd>
            </div>
            <div>
              <dt>Por regalo</dt>
              <dd>{formatMoney(ex.budgetAmount, ex.currency)}</dd>
            </div>
            <div>
              <dt>Organiza</dt>
              <dd>{ex.organizerName}</dd>
            </div>
          </dl>
        </div>
        <PaperIllustration theme={ex.selectedTheme} />
      </header>
      {canEnter && ex.drawNotice && (
        <p className="next-note" role="status">
          {ex.drawNotice}
        </p>
      )}
      {canEnter && ex.settingsNotice && (
        <p className="next-note" role="status">
          {ex.settingsNotice}
        </p>
      )}
      <div className={administration ? "detail-columns" : "detail-single"}>
        <div className="detail-main">
          <ExchangeStageCard
            stage={visibleAction}
            facts={stageFacts}
            busy={!!busy || (stage.action?.kind === "check_access" && !!real?.isRefreshing)}
            onAction={stageAction}
            onAdminister={administration ? toAdmin : undefined}
            feedback={feedbackAt("stage")}
          >
            {!drawn && drawConfirmation}
          </ExchangeStageCard>
          {/* The organizer's note follows the stage, so the next step is on the first screen of a phone. */}
          {ex.description && (
            <section className="exchange-note" aria-label="Nota de quien organiza">
              <p className="handwritten-message">{ex.description}</p>
            </section>
          )}
          {canEnter && (
            <>
              {/* While people can still join, inviting is the organizer's tool right under the stage. */}
              {canInvite && (
                <section className="workshop-sheet invite-sheet" aria-labelledby="invitar-titulo">
                  <h2 id="invitar-titulo">Pasá la invitación.</h2>
                  {!shareUnavailable && <InvitationQR url={real ? `/unirse/${ex.inviteCode}` : '/?mode=demo'} name={ex.name} />}
                  {!real && <p className="field-help">El QR de ejemplo abre la demo; las invitaciones reales se crean con tu cuenta.</p>}
                  <p>
                    Compartí el enlace con tu familia o tus amigos.
                    {ex.requiresApproval && " Vos decidís quién entra."}
                  </p>
                  <div className="invite-actions">
                    <button
                      id="compartir-invitacion"
                      className="paper-button"
                      onClick={shareInvite}
                      disabled={shareUnavailable}
                    >
                      Compartir invitación
                    </button>
                    <button
                      className="paper-outline-button"
                      onClick={copyInvite}
                      disabled={shareUnavailable}
                    >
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
                  {shareUnavailable && (
                    <p className="field-help">
                      No hay una invitación vigente. Revisá el cierre de
                      inscripción antes de renovar el enlace.
                    </p>
                  )}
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
                      <input
                        readOnly
                        value={copyFallback}
                        onFocus={(e) => e.target.select()}
                      />
                      <small>
                        No pudimos usar el portapapeles. Seleccioná y copiá el
                        enlace.
                      </small>
                    </label>
                  )}
                  {real && (
                    <details className="workshop-options">
                      <summary>Reemplazar el enlace</summary>
                      <p>
                        El enlace anterior dejará de funcionar. Usalo si se
                        compartió con personas que no conocés.
                      </p>
                      {!renew ? (
                        <button
                          className="paper-text-button"
                          onClick={() => setRenew(true)}
                        >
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
                                  const token = await real.regenerateInviteLink(
                                    ex.id,
                                  );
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
                          <button
                            className="paper-text-button"
                            onClick={() => setRenew(false)}
                            disabled={!!busy}
                          >
                            Conservar enlace
                          </button>
                        </div>
                      )}
                    </details>
                  )}
                </section>
              )}
              {/* Once opened, the ideas are one tap away here; closed by default so the name is not on screen at a glance. */}
              {drawn && ex.assignment?.revealed && (settings.ideas || ex.assignment.receiverPreferences) && (
                <details className="workshop-sheet paper-ideas-shortcut">
                  <summary>
                    {settings.ideas
                      ? `Ideas de tu papelito · ${ex.assignment.wishes.length} ${ex.assignment.wishes.length === 1 ? "idea" : "ideas"}`
                      : "Gustos de tu papelito"}
                  </summary>
                  <PaperIdeas assignment={ex.assignment} onTogglePurchased={togglePurchased} />
                </details>
              )}
              {settings.ideas && settings.ideasPublic && !closed && (
                <GroupIdeas
                  key={`group-ideas:${ex.id}`}
                  exchange={ex}
                  onShareIdeas={() => navigate?.("deseos_lista")}
                  onChangeVisibility={editable ? () => revealControl(IDEAS_PUBLIC_CONTROL_ID) : undefined}
                />
              )}
              {/* Whoever organizes finds the switch from the same place the group's ideas would be. */}
              {editable && settings.ideas && !settings.ideasPublic && (
                <section className="workshop-sheet group-ideas group-ideas-off" aria-labelledby="ideas-grupo-titulo">
                  <h2 id="ideas-grupo-titulo">Ideas de todo el grupo</h2>
                  <p>Por ahora, cada idea la ve solo quien le regala a esa persona.</p>
                  <button className="paper-text-button" onClick={() => revealControl(IDEAS_PUBLIC_CONTROL_ID)}>
                    Elegir si todo el grupo ve las ideas
                  </button>
                </section>
              )}
              {drawn && settings.messages && <AnonymousMessages key={`${ex.id}:${ex.currentDrawVersion}`} exchangeId={ex.id} version={ex.currentDrawVersion || 1} />}
              <section className="workshop-sheet" aria-labelledby="la-gente-titulo">
                <div className="section-heading">
                  <h2 id="la-gente-titulo">La gente del intercambio</h2>
                  <span className="count-stamp" aria-label={`${approved.length} personas aprobadas`}>{approved.length}</span>
                </div>
                <ul className="participant-list">
                  {approved.map((p) => (
                    <li key={p.id}>
                      <span
                        className="participant-avatar"
                        style={{ background: p.avatarColor }}
                        aria-hidden="true"
                      >
                        {p.alias.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <strong>
                          {p.alias}
                          {p.isOrganizer && <small> · Organiza</small>}
                          {p.represented && <small> · A cargo de un adulto</small>}
                        </strong>
                        {settings.ideas && (
                          <span>
                            {p.wishCount
                              ? `${p.wishCount} ${p.wishCount === 1 ? "idea compartida" : "ideas compartidas"}`
                              : "Todavía sin ideas de regalo"}
                          </span>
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
                {settings.ideas ? (
                  stage.action?.kind !== "add_wishes" && (
                    <button
                      className="paper-outline-button"
                      onClick={() => navigate?.("deseos_lista")}
                    >
                      Preparar mis deseos
                    </button>
                  )
                ) : (
                  <p className="field-help">
                    {settings.ideasNote
                      ? ideasElsewhere(settings.ideasNote)
                      : "En este intercambio no hace falta preparar ideas de regalo en Papelito."}
                  </p>
                )}
                {confirmingMember && memberConfirm && (
                  <div className="confirmation-note" role="group" aria-labelledby="member-confirm-title">
                    <h3 id="member-confirm-title" tabIndex={-1} ref={memberConfirmTitle}>
                      {memberConfirm.action === "reject"
                        ? `¿Rechazar a ${confirmingMember.alias}?`
                        : `¿Quitar a ${confirmingMember.alias} del intercambio?`}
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
                          if (!real) { setMemberConfirm(null); say("members", DEMO_ONLY_MESSAGE); return; }
                          const done = await run(
                            confirmingMember.id,
                            "members",
                            () => real.manageMember(confirmingMember.id, "rejected"),
                            memberConfirm.action === "reject"
                              ? `Rechazaste la solicitud de ${confirmingMember.alias}.`
                              : `${confirmingMember.alias} ya no participa.`,
                          );
                          if (done) setMemberConfirm(null);
                        }}
                      >
                        {memberConfirm.action === "reject" ? "Sí, rechazar" : "Sí, quitar"}
                      </button>
                      <button
                        className="paper-text-button"
                        disabled={!!busy}
                        onClick={() => setMemberConfirm(null)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
                {owner && pending.length > 0 && (
                  <div className="pending-members">
                    <h3>Están tocando la puerta</h3>
                    {pending.map((p, index) => (
                      <div key={p.id} className="pending-row">
                        <strong>{p.alias}</strong>
                        <div className="workshop-actions">
                          <button
                            id={index === 0 ? "primera-solicitud" : undefined}
                            className="paper-button"
                            disabled={!!busy}
                            onClick={() =>
                              !real ? say("members", DEMO_ONLY_MESSAGE) : void run(
                                p.id,
                                "members",
                                () => real.manageMember(p.id, "approved"),
                                `${p.alias} ya está en el intercambio.`,
                              )
                            }
                          >
                            Aprobar a {p.alias}
                          </button>
                          <button
                            className="paper-text-button"
                            disabled={!!busy}
                            onClick={() => setMemberConfirm({ id: p.id, action: "reject" })}
                          >
                            Rechazar a {p.alias}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {feedbackAt("members")}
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
                          onClick={() =>
                            void run(
                              p.id,
                              "members",
                              () => real!.manageMember(p.id, "approved"),
                              `${p.alias} volvió al intercambio.`,
                            )
                          }
                        >
                          Volver a aprobar a {p.alias}
                        </button>
                      </div>
                    ))}
                  </details>
                )}
              </section>
            </>
          )}
          {(canEnter || ex.currentUserMemberStatus === "pending") && (
            <section className="exchange-more" aria-labelledby="mas-titulo">
              <h2 id="mas-titulo">Más del intercambio</h2>
              {canEnter && (
                <>
                  <ExchangeCalendar exchange={ex} />
                  {settings.gathering && <BudgetPoll key={`poll:${ex.id}`} exchange={ex} state={budgetPoll} />}
                  <RepresentedParticipants key={`represented:${ex.id}`} exchange={ex} />
                  {!editable && <ExchangeSettingsPanel key={`settings:${ex.id}`} exchange={ex} />}
                </>
              )}
              <OrganizationTools key={`organization:${ex.id}`} exchange={ex} />
            </section>
          )}
        </div>
        {administration && <aside className="detail-aside">{administration}</aside>}
      </div>
    </div>
  );
}
