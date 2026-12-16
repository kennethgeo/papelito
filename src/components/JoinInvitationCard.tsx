import type { ReactNode } from "react";
import Link from "next/link";
import type { Currency, ThemeKey } from "@/types";
import {
  getThemeMeta,
  normalizeThemeKey,
  themeVariantForId,
  type ThemeVariant,
} from "@/lib/theme";
import { formatEventDate, formatMoney } from "@/lib/event-dates";
import "@/app/themes-tokens.css";
import "@/app/themes-public.css";
import { RibbonLogo } from "./RibbonLogo";
import { PaperIllustration } from "./PaperIllustration";
import { ThemeHeaderBand } from "./themes";

export interface JoinInvitationCardProps {
  theme: ThemeKey;
  exchangeId?: string;
  variant?: ThemeVariant;
  valid: boolean;
  reason?: string;
  name?: string;
  organizerAlias?: string;
  eventDate?: string;
  budgetAmount?: number;
  currency?: string;
  description?: string;
  requiresApproval?: boolean;
  isLoggedIn?: boolean;
  hasConsented?: boolean;
  actionSlot?: ReactNode;
  footerHref?: string;
  footerLabel?: string;
}

export function JoinInvitationCard({
  theme,
  exchangeId,
  variant,
  valid,
  reason,
  name,
  organizerAlias,
  eventDate,
  budgetAmount,
  currency,
  description,
  requiresApproval,
  isLoggedIn,
  hasConsented,
  actionSlot,
  footerHref = "/",
  footerLabel = "Volver al inicio",
}: JoinInvitationCardProps) {
  const key = normalizeThemeKey(theme);
  const resolvedVariant = variant ?? themeVariantForId(exchangeId);
  const meta = getThemeMeta(key);
  const safeCurrency: Currency = currency === "USD" ? "USD" : "CRC";

  return (
    <article
      className={`join-invitation occasion-${key} theme-variant-${resolvedVariant}`}
      data-theme={key}
      data-theme-variant={resolvedVariant}
    >
      {valid && (
        <div className="theme-motifs theme-motifs--header-band" aria-hidden="true">
          <ThemeHeaderBand theme={key} variant={resolvedVariant} exchangeId={exchangeId} />
        </div>
      )}
      <RibbonLogo size="sm" />
      {!valid ? (
        <div className="join-body">
          <p className="workshop-step">Invitación</p>
          <h1>Invitación no disponible</h1>
          <p>{reason}</p>
          <p className="field-help">
            Pedile a quien organiza una invitación nueva. Si ya formás parte
            del intercambio, lo encontrás en tus intercambios.
          </p>
          <Link className="paper-button" href={footerHref}>
            Ir a mis intercambios
          </Link>
        </div>
      ) : (
        <div className="join-body">
          <p className="workshop-step">{meta.phrases.joinLead}</p>
          <span className="join-theme-badge">{meta.label}</span>
          <h1>{name}</h1>
          <p className="occasion-label">Organiza {organizerAlias}</p>
          <dl className="event-facts">
            <div>
              <dt>Entrega</dt>
              <dd>{formatEventDate(eventDate || "")}</dd>
            </div>
            <div>
              <dt>Por regalo</dt>
              <dd>{formatMoney(budgetAmount || 0, safeCurrency)}</dd>
            </div>
          </dl>
          {description && <p className="handwritten-message">{description}</p>}
          <div className="join-art" aria-hidden="true">
            <PaperIllustration theme={key} variant={resolvedVariant} exchangeId={exchangeId} />
          </div>
          <ol className="join-steps" aria-label="Cómo unirte">
            <li className={isLoggedIn ? "done" : undefined}>Entrá con tu cuenta.</li>
            <li className={hasConsented ? "done" : undefined}>
              Confirmá los documentos de Papelito (una sola vez).
            </li>
            <li>
              {requiresApproval
                ? "Pedí tu lugar: quien organiza lo confirma."
                : "Unite al intercambio."}
            </li>
          </ol>
          <p className="join-privacy">
            El grupo ve tu nombre visible. Tus ideas de regalo solo las ve la
            persona a la que le toque regalarte.
          </p>
          {actionSlot}
          <p className="join-footer">
            <Link href={footerHref}>{footerLabel}</Link>
          </p>
        </div>
      )}
    </article>
  );
}
