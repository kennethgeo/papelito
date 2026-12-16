"use client";

import type { ReactNode } from "react";
import type { ExchangeStage, StageActionKind } from "@/lib/dashboard/exchange-stage";

/**
 * Top of the exchange page: where the group is and the one action that moves
 * it forward. Everything else on the page is secondary to this button.
 */
export function ExchangeStageCard({
  stage,
  facts,
  busy,
  onAction,
  onAdminister,
  feedback,
  children,
}: {
  stage: ExchangeStage;
  facts?: Array<{ label: string; value: string | number }>;
  busy: boolean;
  onAction: (kind: StageActionKind) => void;
  /** Present for whoever organizes: a link to «Administrar intercambio». */
  onAdminister?: () => void;
  feedback?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="workshop-sheet stage-card" aria-labelledby="stage-title" aria-busy={stage.key === "checking_budget_poll"} data-stage={stage.key}>
      <p className="stage-stamp">
        <span className="visually-hidden">Etapa: </span>
        {stage.label}
      </p>
      <h2 id="stage-title" tabIndex={-1}>{stage.title}</h2>
      <p className="stage-detail">{stage.detail}</p>
      {facts && facts.length > 0 && (
        <dl className="stage-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {(stage.action || stage.secondary || onAdminister) && (
        <div className="stage-actions">
          {stage.action && (
            <button key={`action-${stage.action.kind}`} className="paper-button stage-action" disabled={busy} onClick={() => onAction(stage.action!.kind)}>
              {stage.action.label}
            </button>
          )}
          {stage.secondary && (
            <button key={`secondary-${stage.secondary.kind}`} className="paper-text-button" disabled={busy} onClick={() => onAction(stage.secondary!.kind)}>
              {stage.secondary.label}
            </button>
          )}
          {onAdminister && (
            <button className="paper-text-button" onClick={onAdminister}>
              Administrar intercambio
            </button>
          )}
        </div>
      )}
      {feedback}
      {children}
    </section>
  );
}
