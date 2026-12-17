// Component harness: renders themed surfaces (invitación, enlace personal,
// papelito cerrado/abierto, selector y comparativa de variantes) with fictitious
// data and full production CSS for Playwright contrast and screenshot checks.
import "./fake-process";
import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import "@/app/paper.css";
import "@/app/workshop.css";
import "@/app/themes-tokens.css";
import "@/app/themes-app.css";
import "@/app/themes-reveal.css";
import "@/app/themes-public.css";
import { JoinInvitationCard } from "@/components/JoinInvitationCard";
import { PersonalPapelito } from "@/components/PersonalPapelito";
import { RibbonReveal } from "@/components/RibbonReveal";
import { PaperIllustration } from "@/components/PaperIllustration";
import { ThemePicker } from "@/components/ThemePicker";
import { ThemeHeaderBand, ThemeSealEmblem } from "@/components/themes";
import {
  THEME_CONFIG,
  THEME_KEYS,
  getThemeMeta,
  getThemeVariant,
  normalizeThemeKey,
  type ThemeVariant,
} from "@/lib/theme";
import type { PersonalLinkPreview, PersonalPapelito as PersonalData } from "@/lib/repositories/personal-links";
import type { Assignment, ThemeKey } from "@/types";

const params = new URLSearchParams(window.location.search);
if (params.get("highContrast") === "true") {
  document.documentElement.dataset.highContrast = "true";
}
if (params.get("largeText") === "true") {
  document.documentElement.dataset.largeText = "true";
}
if (params.get("reducedMotion") === "true") {
  document.documentElement.dataset.reducedMotion = "true";
}

function parseVariant(raw: string | null): ThemeVariant {
  if (raw === "1") return 1;
  if (raw === "2") return 2;
  return 0;
}

const theme: ThemeKey = normalizeThemeKey(params.get("theme"));
const variant: ThemeVariant = parseVariant(params.get("variant"));
const mode = params.get("mode") ?? "all";
const extraThemes = params.get("extraThemes") !== "0";

function makeAssignment(targetTheme: ThemeKey, reveal = false): Assignment {
  return {
    id: `asg-${targetTheme}`,
    exchangeId: `exc-ficticio-${targetTheme}`,
    giverId: "usr-a",
    receiverId: "usr-b",
    receiverName: "Sofía Castro",
    receiverAlias: "Sofi",
    receiverAvatarColor: "#7043A2",
    revealed: reveal,
    budgetAmount: 15000,
    currency: "CRC",
    wishes: [
      {
        id: "w-1",
        title: "Libro de relatos cortos",
        description: "Edición de bolsillo.",
        currency: "CRC",
        priority: "alta",
        createdAt: "2026-10-01",
      },
      {
        id: "w-2",
        title: "Taza de cerámica pintada a mano",
        description: "Cualquier tono cálido.",
        currency: "CRC",
        priority: "media",
        createdAt: "2026-10-02",
      },
      {
        id: "w-3",
        title: "Medias divertidas para diciembre",
        description: "Talla estándar.",
        currency: "CRC",
        priority: "baja",
        createdAt: "2026-10-03",
      },
    ],
  };
}

function SurfaceShowcase({ targetTheme, targetVariant }: { targetTheme: ThemeKey; targetVariant: ThemeVariant }) {
  const meta = getThemeMeta(targetTheme);
  const spec = getThemeVariant(targetTheme, undefined, targetVariant);
  const preview: PersonalLinkPreview = {
    state: "ready",
    alias: "Don Marcos",
    exchangeName: `Celebración ${meta.shortLabel}`,
    theme: targetTheme,
    themeVariant: targetVariant,
    eventDate: "2099-12-24",
    budgetAmount: 15000,
    currency: "CRC",
  };
  const personalOpen: PersonalData = {
    assignmentId: "asg-personal-ficticia",
    alias: "Don Marcos",
    exchangeName: `Celebración ${meta.shortLabel}`,
    theme: targetTheme,
    themeVariant: targetVariant,
    eventDate: "2099-12-24",
    receiverAlias: "Lucía Vega",
    receiverName: "Lucía Vega Mora",
    preferences: {
      interests: "Café chorreado y novelas históricas",
      colors: "Verde y terracota",
      sizes: "",
      avoid: "",
    },
    budgetAmount: 15000,
    currency: "CRC",
    wishes: [
      {
        id: "pw-1",
        title: "Taza de cerámica artesanal",
        description: "Color tierra o crema",
        url: "",
        hasPhoto: false,
        chosen: false,
      },
    ],
    firstOpenedAt: null,
    firstTimeNow: true,
    drawNotice: null,
    ideasEnabled: true,
    ideasNote: "",
    tastesEnabled: true,
    settingsNotice: null,
  };

  return (
    <div style={{ display: "grid", gap: "28px", maxWidth: "600px", margin: "24px auto", padding: "0 16px 40px" }}>
      { (mode === "all" || mode === "header") && (
        <div
          className={`workshop-page occasion-${targetTheme} theme-variant-${targetVariant}`}
          data-surface="header"
          data-theme={targetTheme}
          data-theme-variant={targetVariant}
          style={{ padding: 0, minHeight: "auto", background: "transparent" }}
        >
          <header className="exchange-invitation">
            <div className="theme-motifs theme-motifs--header-band" aria-hidden="true">
              <ThemeHeaderBand theme={targetTheme} variant={targetVariant} />
            </div>
            <div>
              <p className="workshop-step">{meta.phrases.detailKickerDrawn}</p>
              <h1>Celebración {meta.shortLabel}</h1>
              <p className="occasion-label">{meta.label}</p>
              <dl className="event-facts">
                <div><dt>Entrega</dt><dd>24 dic 2099</dd></div>
                <div><dt>Por regalo</dt><dd>₡15 000</dd></div>
              </dl>
            </div>
            <PaperIllustration theme={targetTheme} variant={targetVariant} />
          </header>
          <section className="stage-card" style={{ marginTop: "12px" }}>
            <p className="stage-stamp">Papelito disponible · {spec.name}</p>
            <h2>Tu papelito sigue aquí.</h2>
            <p className="stage-detail">{meta.phrases.revealClosedLead}</p>
            <div className="stage-actions">
              <button className="paper-button" type="button">Abrir mi papelito</button>
              <button className="paper-text-button" type="button">Ver ideas del grupo</button>
            </div>
          </section>
        </div>
      )}

      {(mode === "all" || mode === "join") && (
        <div data-surface="join">
          <JoinInvitationCard
            theme={targetTheme}
            variant={targetVariant}
            valid={true}
            name={`Celebración ${meta.shortLabel}`}
            organizerAlias="Mariana Soto"
            eventDate="2099-12-24"
            budgetAmount={15000}
            currency="CRC"
            description="Traé algo sencillo y con cariño para compartir entre todos."
            requiresApproval={true}
            isLoggedIn={false}
            hasConsented={false}
            actionSlot={<button className="paper-button" type="button">Entrar con Google</button>}
          />
        </div>
      )}

      {(mode === "all" || mode === "reveal-closed") && (
        <div data-surface="reveal-closed">
          <RibbonReveal
            assignment={makeAssignment(targetTheme, false)}
            exchangeName={`Celebración ${meta.shortLabel}`}
            theme={targetTheme}
            variant={targetVariant}
            onReveal={async () => params.get("failReveal") !== "1"}
            onTogglePurchased={async () => true}
            onBack={() => undefined}
          />
        </div>
      )}

      {(mode === "all" || mode === "reveal-open") && (
        <div data-surface="reveal-open">
          <RibbonReveal
            assignment={makeAssignment(targetTheme, true)}
            exchangeName={`Celebración ${meta.shortLabel}`}
            theme={targetTheme}
            variant={targetVariant}
            onReveal={async () => true}
            onTogglePurchased={async () => true}
            onBack={() => undefined}
          />
        </div>
      )}

      {(mode === "all" || mode === "personal-closed") && (
        <div data-surface="personal-closed" className="join-page" style={{ minHeight: "auto", padding: 0, background: "transparent" }}>
          <article className="join-invitation personal-papelito">
            <PersonalPapelito initialPreview={preview} />
          </article>
        </div>
      )}

      {(mode === "all" || mode === "personal-open") && (
        <div data-surface="personal-open" className="join-page" style={{ minHeight: "auto", padding: 0, background: "transparent" }}>
          <article className="join-invitation personal-papelito">
            <PersonalPapelito initialPreview={preview} initialPapelito={personalOpen} />
          </article>
        </div>
      )}

      {mode === "all" && (
        <div data-surface="picker" className="workshop-sheet" style={{ margin: 0 }}>
          <ThemePicker
            value={targetTheme}
            onChange={() => undefined}
            legend="Elegí un tema"
            labelMode="full"
            extraThemesEnabled={extraThemes}
          />
        </div>
      )}
    </div>
  );
}

function VariantsSheet({ targetThemes }: { targetThemes: ThemeKey[] }) {
  return (
    <div style={{ padding: "24px", background: "#FAF8FC", display: "grid", gap: "20px", maxWidth: "1240px", margin: "0 auto" }}>
      {targetThemes.map((t) => {
        const meta = THEME_CONFIG[t];
        return (
          <section key={t} style={{ display: "grid", gap: "10px" }}>
            <h2 style={{ margin: 0, font: "800 22px/1.15 var(--font-heading)", color: "#46245D" }}>
              {meta.label} — 3 variantes
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "14px" }}>
              {([0, 1, 2] as const).map((v) => {
                const spec = meta.variants[v];
                return (
                  <article
                    key={v}
                    className={`occasion-${t} theme-variant-${v}`}
                    data-variant-tile={`${t}-${v}`}
                    style={{
                      position: "relative",
                      overflow: "hidden",
                      backgroundColor: "var(--occasion-paper)",
                      backgroundImage: "var(--occasion-pattern)",
                      backgroundSize: "var(--occasion-pattern-size, auto)",
                      border: "1.5px solid var(--occasion-border)",
                      borderTop: "6px solid var(--occasion-ribbon)",
                      borderRadius: "10px",
                      padding: "42px 14px 14px",
                      boxShadow: "4px 5px 0 var(--occasion-shadow)",
                      display: "grid",
                      gap: "10px",
                    }}
                  >
                    <div className="theme-motifs theme-motifs--header-band" aria-hidden="true">
                      <ThemeHeaderBand theme={t} variant={v} />
                    </div>
                    <div style={{ position: "relative", zIndex: 1, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span className="join-theme-badge" style={{ margin: 0 }}>v{v} · {spec.name}</span>
                      <span
                        style={{
                          width: "28px",
                          height: "28px",
                          borderRadius: "50%",
                          backgroundColor: spec.seal,
                          border: "2px solid #46245D",
                          display: "grid",
                          placeItems: "center",
                        }}
                      >
                        <ThemeSealEmblem theme={t} ink={spec.sealInk} />
                      </span>
                    </div>
                    <div style={{ position: "relative", zIndex: 1, width: "210px", margin: "0 auto" }}>
                      <PaperIllustration theme={t} variant={v} />
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
if (mode === "variants") {
  const rawList = params.get("themes");
  const requested = rawList
    ? rawList.split(",").map((s) => normalizeThemeKey(s.trim()))
    : THEME_KEYS;
  root.render(<VariantsSheet targetThemes={requested} />);
} else {
  root.render(<SurfaceShowcase targetTheme={theme} targetVariant={variant} />);
}
