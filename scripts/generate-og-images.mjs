import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const outDir = path.join(repoRoot, "public");

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(repoRoot, "node_modules/playwright/index.js"));
const { build: viteBuild } = await import(path.join(repoRoot, "node_modules/vite/dist/node/index.js"));

const VIRTUAL_ID = "\0og-renderer-entry.tsx";
const ENTRY_SOURCE = `
import React from "react";
import { createRoot } from "react-dom/client";
import { THEME_KEYS, getThemeMeta, getThemeVariant } from "@/lib/theme";
import { PaperBrand } from "@/components/PaperBrand";
import { SealedPapelitoEnvelope } from "@/components/SealedPapelitoEnvelope";
import { ThemeHeaderBand, ThemeCardMotif } from "@/components/themes";
import "@/app/themes-tokens.css";
import "@/app/themes-reveal.css";

function OgCard({ themeKey }: { themeKey: (typeof THEME_KEYS)[number] }) {
  const meta = getThemeMeta(themeKey);
  const spec = getThemeVariant(themeKey, undefined, 0);
  return (
    <div className={\`og-canvas occasion-\${themeKey} theme-variant-0\`} data-theme={themeKey}>
      <div className="og-sheet">
        <div className="theme-motifs theme-motifs--header-band og-band" aria-hidden="true">
          <ThemeHeaderBand theme={themeKey} variant={0} />
        </div>
        <div className="og-corner" aria-hidden="true">
          <ThemeCardMotif theme={themeKey} variant={0} />
        </div>
        <div className="og-grid">
          <div className="og-copy">
            <div className="og-brand-row">
              <PaperBrand size="md" />
            </div>
            <span className="og-theme-pill">{meta.label}</span>
            <h1>Te invitaron a un intercambio de Papelito</h1>
            <p className="og-lead">
              {meta.tagline}. Abrí este enlace para ver la invitación y sumarte al grupo.
            </p>
            <div className="og-meta-note">
              <span className="og-dot" style={{ backgroundColor: spec.ribbon }} />
              <span>Invitación privada · Amigo secreto en Costa Rica</span>
            </div>
          </div>
          <div className="og-art" aria-hidden="true">
            <div className="og-envelope-frame">
              <SealedPapelitoEnvelope theme={themeKey} variant={0} style="envelope" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const themeParam = new URLSearchParams(window.location.search).get("theme") ?? "general";
const target = (THEME_KEYS as readonly string[]).includes(themeParam)
  ? (themeParam as (typeof THEME_KEYS)[number])
  : "general";

const rootEl = document.getElementById("root")!;
createRoot(rootEl).render(<OgCard themeKey={target} />);
`;

const virtualPlugin = {
  name: "og-virtual-entry",
  resolveId(id) {
    if (id === "/og-entry.tsx" || id === VIRTUAL_ID) return VIRTUAL_ID;
    return null;
  },
  load(id) {
    if (id === VIRTUAL_ID) return ENTRY_SOURCE;
    return null;
  },
};

const buildResult = await viteBuild({
  configFile: false,
  logLevel: "error",
  root: repoRoot,
  plugins: [virtualPlugin],
  resolve: {
    alias: [{ find: /^@\//, replacement: `${path.join(repoRoot, "src")}/` }],
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    write: false,
    minify: false,
    cssCodeSplit: false,
    lib: {
      entry: "/og-entry.tsx",
      formats: ["iife"],
      name: "OgRenderer",
      fileName: "og-renderer",
    },
  },
});

const outputs = (Array.isArray(buildResult) ? buildResult : [buildResult]).flatMap((r) =>
  "output" in r ? r.output : [],
);
const jsBundle = outputs.find((o) => o.type === "chunk")?.code ?? "";
const cssBundle = outputs
  .filter((o) => o.type === "asset" && o.fileName.endsWith(".css"))
  .map((o) => String(o.source))
  .join("\n");

const customCss = `
  @font-face {
    font-family: "Bricolage Grotesque";
    src: url("/fonts/bricolage-grotesque-latin-ext.woff2") format("woff2");
    font-weight: 400 800;
    font-style: normal;
  }
  @font-face {
    font-family: "Bricolage Grotesque";
    src: url("/fonts/bricolage-grotesque-latin.woff2") format("woff2");
    font-weight: 400 800;
    font-style: normal;
  }
  @font-face {
    font-family: "Source Sans 3";
    src: url("/fonts/source-sans-3-latin.woff2") format("woff2");
    font-weight: 400 700;
    font-style: normal;
  }
  :root {
    --font-heading: "Bricolage Grotesque", system-ui, sans-serif;
    --font-body: "Source Sans 3", system-ui, sans-serif;
    --paper-ink: #46245D;
    --paper-purple: #7043A2;
    --paper-yellow: #F7D85B;
    --paper-lilac: #EDE5F5;
    --paper-white: #FFFEFC;
    --bg-app: #F8F5FB;
    --text-secondary: #5D4A6B;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 1200px;
    height: 630px;
    overflow: hidden;
    font-family: var(--font-body);
    color: var(--paper-ink);
  }
  .og-canvas {
    width: 1200px;
    height: 630px;
    display: grid;
    place-items: center;
    padding: 40px 46px;
    background-color: var(--occasion-paper-alt, #EDE5F5);
    background-image: var(--occasion-pattern);
    background-size: var(--occasion-pattern-size, auto);
  }
  .og-sheet {
    position: relative;
    width: 100%;
    height: 100%;
    background-color: var(--occasion-paper, #FFFEFC);
    background-image: var(--occasion-pattern);
    background-size: var(--occasion-pattern-size, auto);
    border: 2.5px solid var(--occasion-border, #CEBED9);
    border-top: 9px solid var(--occasion-ribbon, #7043A2);
    border-radius: 16px;
    box-shadow: 12px 14px 0 var(--occasion-shadow, rgba(70, 36, 93, 0.16));
    padding: 58px 54px 44px;
    overflow: hidden;
    display: flex;
    align-items: center;
  }
  .og-band {
    height: 40px;
  }
  .og-band .theme-header-band-svg {
    width: 1120px;
    height: 40px;
  }
  .og-corner {
    position: absolute;
    right: 22px;
    bottom: 18px;
    width: 72px;
    height: 60px;
    opacity: 0.7;
    pointer-events: none;
  }
  .og-corner svg { width: 100%; height: 100%; display: block; }
  .og-grid {
    position: relative;
    z-index: 2;
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.9fr);
    gap: 44px;
    align-items: center;
  }
  .og-brand-row {
    margin-bottom: 18px;
  }
  .paper-brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--paper-ink);
  }
  .paper-brand svg { width: 42px; height: 44px; transform: rotate(-6deg); }
  .paper-wordmark {
    font: 800 38px/0.95 var(--font-heading);
    letter-spacing: -1.8px;
  }
  .wordmark-dot { color: var(--paper-purple); }
  .og-theme-pill {
    display: inline-block;
    padding: 6px 16px;
    border-radius: 999px;
    background-color: var(--occasion-badge-bg, #EDE5F5);
    color: var(--occasion-badge-ink, #46245D);
    border: 1.5px solid var(--occasion, #7043A2);
    font: 700 20px/1.2 var(--font-body);
    margin-bottom: 16px;
  }
  .og-copy h1 {
    margin: 0 0 16px;
    font: 800 50px/1.05 var(--font-heading);
    letter-spacing: -1.5px;
    color: var(--paper-ink);
  }
  .og-lead {
    margin: 0 0 24px;
    font: 400 24px/1.35 var(--font-body);
    color: #4D375D;
    max-width: 34ch;
  }
  .og-meta-note {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    background-color: rgba(255, 254, 252, 0.92);
    border: 1.5px solid var(--occasion-border, #CEBED9);
    border-radius: 8px;
    font: 600 18px/1.2 var(--font-body);
    color: var(--paper-ink);
  }
  .og-dot {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .og-art {
    display: flex;
    justify-content: center;
    align-items: center;
  }
  .og-envelope-frame {
    padding: 24px;
    border-radius: 16px;
    border: 2px dashed var(--occasion-border, #CEBED9);
    background-color: rgba(255, 254, 252, 0.72);
    transform: rotate(-3deg);
    box-shadow: 8px 10px 0 var(--occasion-shadow, #EDE5F5);
  }
  .og-envelope-frame .reveal-letter {
    position: relative;
    display: block;
    width: 300px;
    height: 194px;
    margin: 0;
    background-color: var(--occasion-paper-alt, #FEF3D6);
    border: 2.5px solid var(--occasion, #7043A2);
    box-shadow: 6px 8px 0 var(--occasion-shadow, #EDE5F5);
    overflow: hidden;
  }
  .og-envelope-frame .reveal-flap {
    height: 88px;
  }
  .og-envelope-frame .reveal-seal {
    width: 44px;
    height: 44px;
  }
`;

const THEME_LIST = [
  "navidad",
  "amistad",
  "cumpleanos",
  "general",
  "dia_madre",
  "fiestas_patrias",
  "oficina",
  "ano_nuevo",
];

const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.route("http://og-render.papelito.test/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/bundle.js") {
      return route.fulfill({ contentType: "text/javascript", body: jsBundle });
    }
    if (pathname === "/bundle.css") {
      return route.fulfill({ contentType: "text/css", body: `${cssBundle}\n${customCss}` });
    }
    if (pathname.startsWith("/fonts/")) {
      const fontPath = path.join(repoRoot, "public", pathname.slice(1));
      if (fs.existsSync(fontPath)) {
        return route.fulfill({ contentType: "font/woff2", body: fs.readFileSync(fontPath) });
      }
    }
    return route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="es"><meta charset="utf-8"><link rel="stylesheet" href="/bundle.css"><body><div id="root"></div><script src="/bundle.js"></script></body></html>',
    });
  });

  for (const theme of THEME_LIST) {
    await page.goto(`http://og-render.papelito.test/?theme=${theme}`);
    await page.locator(`[data-theme="${theme}"] .reveal-seal`).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const dest = path.join(outDir, `og-theme-${theme}.png`);
    await page.screenshot({ path: dest, type: "png", fullPage: false });
    console.log("Generated", path.relative(repoRoot, dest));
  }
} finally {
  await browser.close();
}
