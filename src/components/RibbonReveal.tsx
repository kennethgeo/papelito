"use client";
import React, { useEffect, useRef, useState } from "react";
import type { Assignment, ThemeKey } from "@/types";
import { formatMoney as money } from "@/lib/event-dates";
import {
  getThemeMeta,
  getThemeVariant,
  normalizeThemeKey,
  themeVariantForId,
  type ThemeVariant,
} from "@/lib/theme";
import "@/app/themes-tokens.css";
import "@/app/themes-reveal.css";
import { PaperIdeas } from "./PaperIdeas";
import {
  ThemeHeaderBand,
  ThemeRevealObject,
  ThemeSealEmblem,
  ThemeSecretOrnament,
} from "./themes";

interface RibbonRevealProps {
  assignment: Assignment;
  exchangeName: string;
  theme?: ThemeKey;
  exchangeId?: string;
  variant?: ThemeVariant;
  onReveal: () => void | Promise<boolean>;
  onTogglePurchased: (wishId: string) => void | Promise<boolean>;
  onBack: () => void;
}

export function RibbonReveal({
  assignment,
  exchangeName,
  theme = "general",
  exchangeId,
  variant,
  onReveal,
  onTogglePurchased,
  onBack,
}: RibbonRevealProps) {
  const [opening, setOpening] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [showReveal, setShowReveal] = useState(assignment.revealed);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const [style, setStyle] = useState<"envelope" | "fold">("envelope");

  const key = normalizeThemeKey(theme);
  const resolvedVariant = variant ?? themeVariantForId(exchangeId);
  const meta = getThemeMeta(key);
  const spec = getThemeVariant(key, exchangeId, resolvedVariant);

  useEffect(() => {
    if (assignment.revealed && !opening) {
      queueMicrotask(() => setShowReveal(true));
    }
  }, [assignment.revealed, opening]);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        if (localStorage.getItem("papelito-reveal-style") === "fold") {
          setStyle("fold");
        }
      } catch {}
    });
  }, []);

  function chooseStyle(value: "envelope" | "fold") {
    setStyle(value);
    try {
      localStorage.setItem("papelito-reveal-style", value);
    } catch {}
  }

  async function openPaper() {
    if (inFlight.current) return;
    inFlight.current = true;
    setOpening(true);
    setError("");
    try {
      if ((await onReveal()) === false) {
        setError(
          "No se pudo abrir el papelito. Revisá tu conexión e intentá de nuevo.",
        );
      } else {
        setAnimating(true);
        const reduce =
          window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
          document.documentElement.dataset.reducedMotion === "true";
        if (!reduce) await new Promise((resolve) => setTimeout(resolve, 320));
        setShowReveal(true);
      }
    } catch {
      setError(
        "No pudimos confirmar la apertura. Intentá actualizar el intercambio.",
      );
    } finally {
      inFlight.current = false;
      setOpening(false);
      setAnimating(false);
    }
  }

  return (
    <div
      className={`paper-reveal occasion-${key} theme-variant-${resolvedVariant}`}
      data-theme={key}
      data-theme-variant={resolvedVariant}
    >
      <button className="paper-back" onClick={onBack}>
        Volver al intercambio
      </button>
      {error && (
        <p className="workshop-error" role="alert">
          {error}
        </p>
      )}
      {!showReveal ? (
        <section
          className={`paper-reveal-closed reveal-${style} ${animating ? "is-opening" : ""}`}
        >
          <div className="theme-motifs theme-motifs--header-band" aria-hidden="true">
            <ThemeHeaderBand theme={key} variant={resolvedVariant} exchangeId={exchangeId} />
          </div>
          <span className="reveal-theme-pill">{meta.label}</span>
          <p className="reveal-exchange-name">{exchangeName}</p>
          <h1>
            Hay un nombre
            <br />
            en tu papelito.
          </h1>
          <div
            className="reveal-choices"
            role="group"
            aria-label="Cómo abrir mi papelito"
          >
            <button
              className="paper-text-button"
              disabled={opening}
              aria-pressed={style === "envelope"}
              onClick={() => chooseStyle("envelope")}
            >
              Sobre
            </button>
            <button
              className="paper-text-button"
              disabled={opening}
              aria-pressed={style === "fold"}
              onClick={() => chooseStyle("fold")}
            >
              Papel doblado
            </button>
          </div>
          <div className="reveal-letter-stage">
            <div className={`reveal-letter letter-${style}`} aria-hidden="true">
              {style === "envelope" && (
                <svg
                  className="reveal-flap"
                  viewBox="0 0 286 84"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polygon points="0,0 143,74 286,0" className="reveal-flap-fill" />
                  <polyline
                    points="0,0 143,74 286,0"
                    fill="none"
                    className="reveal-flap-stroke"
                  />
                </svg>
              )}
              <div className="reveal-ribbon-v" />
              <div className="reveal-ribbon-h" />
              <div className="reveal-theme-object">
                <ThemeRevealObject
                  theme={key}
                  variant={resolvedVariant}
                  exchangeId={exchangeId}
                />
              </div>
              <div className="reveal-seal">
                <ThemeSealEmblem theme={key} ink={spec.sealInk} />
              </div>
            </div>
            <p className="reveal-letter-text">Un pequeño gran secreto.</p>
          </div>
          <p className="paper-reveal-hint">{meta.phrases.revealClosedLead}</p>
          <button
            className="paper-button"
            onClick={openPaper}
            disabled={opening}
          >
            {opening ? "Abriendo tu papelito…" : "Abrir mi papelito"}
          </button>
        </section>
      ) : (
        <>
          <section className="paper-name-note paper-secret-card">
            <span className="paper-secret-ribbon" aria-hidden="true" />
            <div className="paper-secret-top">
              <span className="paper-secret-seal" aria-hidden="true">
                <ThemeSealEmblem theme={key} ink={spec.sealInk} />
              </span>
              <span className="paper-name-tab">Este nombre es solo para vos</span>
            </div>
            <p>Te toca sorprender a</p>
            <h1>{assignment.receiverAlias || assignment.receiverName}</h1>
            {assignment.receiverAlias !== assignment.receiverName && (
              <span className="paper-person-name">
                {assignment.receiverName}
              </span>
            )}
            <p className="paper-secret-theme-lead">
              {meta.phrases.revealOpenLead}
            </p>
            <div className="paper-secret-ornament" aria-hidden="true">
              <ThemeSecretOrnament
                theme={key}
                variant={resolvedVariant}
                exchangeId={exchangeId}
              />
            </div>
            <div className="paper-name-footer">
              <span>{exchangeName}</span>
              <span>
                Regalo de{" "}
                <strong>
                  {money(assignment.budgetAmount, assignment.currency)}
                </strong>
              </span>
            </div>
            <svg
              className="paper-secret-face"
              viewBox="0 0 80 70"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M12 28c8-10 16-10 24 0m8 0c8-10 16-10 24 0M34 47h12"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          </section>
          <PaperIdeas
            assignment={assignment}
            onTogglePurchased={onTogglePurchased}
          />
        </>
      )}
    </div>
  );
}
