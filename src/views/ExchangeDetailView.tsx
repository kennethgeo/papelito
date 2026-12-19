"use client";

import { useEffect } from "react";
import { useOptionalDemoData } from "@/context/DemoDataContext";
import { useOptionalRealData } from "@/context/RealDataContext";
import { getThemeMeta, THEME_CONFIG, themeClassNames, themeVariantForId } from "@/lib/theme";
import { formatEventDate, formatMoney } from "@/lib/event-dates";
import { getCostaRicaTodayDate } from "@/lib/date/costa-rica";
import { shortCountdownText } from "@/lib/calendar";
import { PaperIllustration } from "@/components/PaperIllustration";
import { ThemeHeaderBand, ThemeSealEmblem } from "@/components/themes";
import { AnonymousMessages } from "@/components/AnonymousMessages";
import { ExchangeCalendar } from "@/components/ExchangeCalendar";
import { BudgetPoll, POLL_CONTROL_ID, POLL_SECTION_ID, RepresentedParticipants, useBudgetPoll } from "@/components/SelectedExchangeTools";
import { OrganizationTools } from "@/components/OrganizationTools";
import { ExchangeSettingsPanel, IDEAS_PUBLIC_CONTROL_ID } from "@/components/ExchangeSettingsPanel";
import { DEADLINE_CONTROL_ID } from "@/components/ExchangeDetailsEditor";
import { GroupIdeas } from "@/components/GroupIdeas";
import { PaperIdeas } from "@/components/PaperIdeas";
import { ExchangeStageCard } from "@/components/ExchangeStageCard";
import { ExchangeNotLoaded } from "@/components/ExchangeNotLoaded";
import { DEFAULT_EXCHANGE_SETTINGS, ideasElsewhere } from "@/lib/exchange-settings";
import { exchangeStage, type StageActionKind } from "@/lib/dashboard/exchange-stage";
import { drawNoticeText } from "@/lib/dashboard/draw-notice";
import { revealControl } from "@/lib/reveal-control";
import { requestFocus, revealSoon, takeFocus } from "@/lib/pending-focus";
import type { AdminSection } from "@/lib/view-history";

/**
 * An exchange as its people see it: the stage and its one action, adding a
 * wish, the ideas, the conversation and the people. Whoever organizes manages
 * it on its own screen, «Administrar intercambio»; the stage's shortcuts lead
 * straight to the right control there.
 */
export function ExchangeDetailView() {
  const real = useOptionalRealData();
  const demo = useOptionalDemoData();
  const exchange = real ? real.currentExchange : demo?.currentExchange;
  // Shared with the poll's own section: the stage must know whether it is still open.
  const budgetPoll = useBudgetPoll(
    exchange,
    !!exchange && (exchange.currentUserMemberStatus ?? "approved") === "approved" && (exchange.settings?.gathering ?? true),
  );
  const navigate = real?.navigateTo ?? demo?.navigateTo;
  const goBack = real?.goBack ?? demo?.goBack;
  const exchangeId = exchange?.id ?? "";
  // Coming back from administration to a control here (the budget poll).
  useEffect(() => {
    if (!exchangeId) return;
    const intent = takeFocus("intercambio_detalle", exchangeId);
    if (intent?.target) revealSoon(intent.target);
  }, [exchangeId]);

  if (!exchange) return <ExchangeNotLoaded />;

  const ex = exchange;
  const settings = ex.settings ?? DEFAULT_EXCHANGE_SETTINGS;
  const today = getCostaRicaTodayDate();
  // The server rejects a draw while the poll is open and «Encuesta de presupuesto y asistencia» is on;
  // while the answer is on its way or failed, it is unknown, and the draw waits too.
  const pollForStage = budgetPoll.status === "checking" || budgetPoll.status === "failed"
    ? budgetPoll.status
    : budgetPoll.poll && !budgetPoll.poll.closed ? "open" : "none";
  const stage = exchangeStage(ex, today, { budgetPoll: settings.gathering && ex.status === "inscripcion_abierta" ? pollForStage : "none" });
  const togglePurchased = (wishId: string) =>
    real ? real.toggleWishPurchased(ex.id, wishId) : demo?.toggleWishPurchased(ex.id, wishId);
  const approved = ex.participants.filter((p) => (p.status ?? "approved") === "approved");
  const pending = ex.participants.filter((p) => p.status === "pending");
  const missing = approved.filter((p) => !p.wishCount);
  const closed = ["finalizado", "cancelado"].includes(ex.status);
  const canEnter = (ex.currentUserMemberStatus ?? "approved") === "approved";
  const owner = ex.isCurrentUserOrganizer;
  const drawn = ex.status === "sorteado";
  // Adding a wish here needs an approved place, ideas on and a group still running.
  const canAddWish = canEnter && settings.ideas && !closed;
  const myShared = ex.myWishCount ?? 0;

  /** Opens administration, landing on a control when a shortcut asks for one. */
  function administer(section?: AdminSection, target?: string, openDraw = false) {
    if (target || openDraw) requestFocus({ view: "intercambio_administrar", exchangeId: ex.id, target, openDraw });
    navigate?.("intercambio_administrar", ex.id, section);
  }
  function stageAction(kind: StageActionKind) {
    switch (kind) {
      case "open_paper":
      case "view_paper":
        navigate?.("asignacion_revelar", ex.id);
        return;
      case "add_wishes":
        navigate?.("intercambio_deseo", ex.id);
        return;
      case "review_requests":
        administer("personas", "primera-solicitud");
        return;
      case "invite":
        administer("personas", "compartir-invitacion");
        return;
      case "prepare_draw":
        administer("sorteo", undefined, true);
        return;
      case "change_deadline":
        administer("datos", DEADLINE_CONTROL_ID);
        return;
      case "close_group":
        administer("cierre", "finalizar-intercambio");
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

  const stageFacts = canEnter && !drawn && !closed
    ? [
        { label: approved.length === 1 ? "Persona aprobada" : "Personas aprobadas", value: approved.length },
        ...(owner ? [{ label: "Por aprobar", value: pending.length }] : []),
        ...(settings.ideas ? [{ label: "Sin ideas de regalo", value: missing.length }] : []),
        { label: "Inscripción hasta", value: formatEventDate(ex.registrationDeadline) },
      ]
    : undefined;
  const shownStage = stage.action?.kind === "check_access" && !real ? { ...stage, action: null } : stage;
  const stageOffersWish = stage.action?.kind === "add_wishes";
  const showWishShortcut = canAddWish && !stageOffersWish;
  const drawNotice = drawNoticeText({
    status: ex.status,
    currentDrawVersion: ex.currentDrawVersion,
    drawNotice: ex.drawNotice,
    paper: ex.assignment ? (ex.assignment.revealed ? "abierto" : "sin_abrir") : "sin_asignacion",
  });
  const paperStates = approved.filter((p) => typeof p.paperOpened === "boolean");
  const openedCount = paperStates.filter((p) => p.paperOpened).length;
  // Once opened, the papelito keeps its own way back, unless the stage's button already is that.
  const showPaperAgain = canEnter && drawn && !!ex.assignment?.revealed && stage.action?.kind !== "view_paper";

  const variant = themeVariantForId(ex.id);
  const themeMeta = getThemeMeta(ex.selectedTheme);

  return (
    <div
      className={`workshop-page ${themeClassNames(ex.selectedTheme, ex.id)}`}
      data-theme={ex.selectedTheme}
      data-theme-variant={variant}
    >
      <div className="section-heading">
        <button className="paper-text-button back-link" onClick={() => goBack?.("intercambios_lista")}>
          ← Mis intercambios
        </button>
        {real && (
          <button className="paper-text-button" disabled={real.isRefreshing} onClick={() => void real.refreshNow()}>
            {real.isRefreshing ? "Actualizando…" : "Actualizar grupo"}
          </button>
        )}
      </div>
      <header className={`exchange-invitation${showWishShortcut ? " has-wish" : ""}`}>
        <div className="theme-motifs theme-motifs--header-band" aria-hidden="true">
          <ThemeHeaderBand theme={ex.selectedTheme} variant={variant} exchangeId={ex.id} />
        </div>
        <div>
          <p className="workshop-step">
            {closed
              ? themeMeta.phrases.detailKickerClosed
              : drawn
                ? themeMeta.phrases.detailKickerDrawn
                : themeMeta.phrases.detailKickerOpen}
          </p>
          <h1>{ex.name}</h1>
          <p className="occasion-label">{THEME_CONFIG[ex.selectedTheme].label}</p>
          <dl className="event-facts">
            <div className="event-fact-delivery">
              <dt>Entrega</dt>
              <dd>
                <span>{formatEventDate(ex.eventDate, true)}</span>
                {!closed && <small className="event-countdown">{shortCountdownText(ex.eventDate, today)}</small>}
              </dd>
            </div>
            <div className="event-fact-budget">
              <dt>Por regalo</dt>
              <dd>{formatMoney(ex.budgetAmount, ex.currency)}</dd>
            </div>
            <div className="event-fact-organizer">
              <dt>Organiza</dt>
              <dd>{ex.organizerName}</dd>
            </div>
          </dl>
          {/* A secondary way in, on the first screen of a phone even when the stage asks for something else.
              When the stage itself offers adding a wish, that is the one button. */}
          {showWishShortcut && (
            <div className="header-wish">
              <button className="paper-outline-button header-wish-add" onClick={() => navigate?.("intercambio_deseo", ex.id)}>
                <span aria-hidden="true">+</span> Agregar un deseo
              </button>
            </div>
          )}
        </div>
        <PaperIllustration theme={ex.selectedTheme} exchangeId={ex.id} />
      </header>
      {canEnter && drawNotice && (
        <p className="next-note" role="status">
          {drawNotice}
        </p>
      )}
      {canEnter && ex.settingsNotice && (
        <p className="next-note" role="status">
          {ex.settingsNotice}
        </p>
      )}
      <div className="detail-layout">
        <div className="detail-main">
          <ExchangeStageCard
            stage={shownStage}
            facts={stageFacts}
            busy={stage.action?.kind === "check_access" && !!real?.isRefreshing}
            onAction={stageAction}
            onAdminister={owner && canEnter ? () => administer() : undefined}
          />
          {/* The name never shows here: the whole card is the way back to the papelito. */}
          {showPaperAgain && (
            <button className="paper-again" aria-label="Volver a ver mi papelito" onClick={() => navigate?.("asignacion_revelar", ex.id)}>
              <span className="paper-again-art" aria-hidden="true">
                <span className="paper-again-seal">
                  <ThemeSealEmblem theme={ex.selectedTheme} />
                </span>
              </span>
              <span className="paper-again-text">
                <span className="paper-again-kicker">Tu papelito</span>
                <span className="paper-again-title">Volver a ver mi papelito</span>
                <span className="paper-again-hint">Lo abriste y sigue guardado acá.</span>
              </span>
              <span className="paper-again-go" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d="M5 12h13M13 6l6 6-6 6" />
                </svg>
              </span>
            </button>
          )}
          {canEnter && (
            <>
              {canAddWish ? (
                <section className="workshop-sheet wish-entry" aria-labelledby="mis-deseos-aqui">
                  <h2 id="mis-deseos-aqui">Tus deseos para este intercambio</h2>
                  <p>
                    {myShared
                      ? `Compartiste ${myShared} ${myShared === 1 ? "idea" : "ideas"} acá. `
                      : "Todavía no compartiste ideas acá. "}
                    {settings.ideasPublic ? "Las ve todo el grupo." : "Las ve quien te regala."}
                  </p>
                  <div className="workshop-actions">
                    <button className="paper-text-button" onClick={() => navigate?.("deseos_lista")}>
                      Ver Mis deseos
                    </button>
                  </div>
                </section>
              ) : (
                !settings.ideas && (
                  <p className="field-help wish-entry-note">
                    {settings.ideasNote ? ideasElsewhere(settings.ideasNote) : "En este intercambio no hace falta preparar ideas de regalo en Papelito."}
                  </p>
                )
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
                  onShareIdeas={canAddWish ? () => navigate?.("intercambio_deseo", ex.id) : undefined}
                  onChangeVisibility={owner && !closed ? () => administer("funciones", IDEAS_PUBLIC_CONTROL_ID) : undefined}
                />
              )}
              {/* Whoever organizes finds the switch from the same place the group's ideas would be. */}
              {owner && !closed && settings.ideas && !settings.ideasPublic && (
                <section className="workshop-sheet group-ideas group-ideas-off" aria-labelledby="ideas-grupo-titulo">
                  <h2 id="ideas-grupo-titulo">Ideas de todo el grupo</h2>
                  <p>Por ahora, cada idea la ve solo quien le regala a esa persona.</p>
                  <button className="paper-text-button" onClick={() => administer("funciones", IDEAS_PUBLIC_CONTROL_ID)}>
                    Elegir si todo el grupo ve las ideas
                  </button>
                </section>
              )}
              {drawn && settings.messages && (
                <AnonymousMessages key={`${ex.id}:${ex.currentDrawVersion}`} exchangeId={ex.id} version={ex.currentDrawVersion || 1} />
              )}
            </>
          )}
        </div>
        {(ex.description || canEnter || ex.currentUserMemberStatus === "pending") && (
          <aside className="detail-aside">
            {/* The organizer's note follows the stage on mobile, and anchors the side column on desktop. */}
            {ex.description && (
              <section className="exchange-note" aria-label="Nota de quien organiza">
                <p className="handwritten-message">{ex.description}</p>
              </section>
            )}
            {(canEnter || ex.currentUserMemberStatus === "pending") && (
              <section className="exchange-more" aria-labelledby="mas-titulo">
                <h2 id="mas-titulo">Más del intercambio</h2>
                <div className="exchange-more-list">
                  {canEnter && (
                    <>
                      <ExchangeCalendar exchange={ex} />
                      {settings.gathering && <BudgetPoll key={`poll:${ex.id}`} exchange={ex} state={budgetPoll} />}
                      <RepresentedParticipants key={`represented:${ex.id}`} exchange={ex} />
                      <ExchangeSettingsPanel key={`settings:${ex.id}`} exchange={ex} readOnly />
                    </>
                  )}
                  <OrganizationTools key={`organization:${ex.id}`} exchange={ex} />
                </div>
              </section>
            )}
            {canEnter && (
              <section className="workshop-sheet detail-people" aria-labelledby="la-gente-titulo">
                <div className="section-heading">
                  <h2 id="la-gente-titulo">La gente del intercambio</h2>
                  <span className="count-stamp" aria-label={`${approved.length} personas aprobadas`}>
                    {approved.length}
                  </span>
                </div>
                {/* After the draw, the group sees who already opened their papelito (never whom it names). */}
                {drawn && paperStates.length > 0 && (
                  <p className="people-paper-summary">
                    {openedCount === paperStates.length
                      ? "Todas las personas ya abrieron su papelito."
                      : `${openedCount} de ${paperStates.length} ya ${openedCount === 1 ? "abrió" : "abrieron"} su papelito.`}
                  </p>
                )}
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
                        {drawn && typeof p.paperOpened === "boolean" && (
                          <span className={`paper-status${p.paperOpened ? " is-open" : ""}`}>
                            {p.paperOpened ? "Abrió su papelito" : "Papelito sin abrir"}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {owner && !closed && (
                  <p className="field-help people-admin">
                    {pending.length > 0 && ex.status === "inscripcion_abierta"
                      ? `${pending.length} ${pending.length === 1 ? "persona espera" : "personas esperan"} tu aprobación. `
                      : ""}
                    <button
                      className="paper-text-button"
                      onClick={() => (pending.length > 0 && ex.status === "inscripcion_abierta" ? administer("personas", "primera-solicitud") : administer("personas"))}
                    >
                      {pending.length > 0 && ex.status === "inscripcion_abierta" ? "Revisar solicitudes" : "Gestionar personas e invitaciones"}
                    </button>
                  </p>
                )}
              </section>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
