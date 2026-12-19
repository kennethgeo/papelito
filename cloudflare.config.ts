import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "papelitocr",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-10-30",
    compatibilityFlags: ["nodejs_compat"],
    workersDev: true,
    previewUrls: false,
    observability: {
      enabled: true,
      headSamplingRate: 1,
      redactQueryString: true,
      logs: { enabled: true, invocationLogs: true },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      DATABASE_URL: bindings.secret(),
      NEON_AUTH_BASE_URL: bindings.secret(),
      NEON_AUTH_COOKIE_SECRET: bindings.secret(),
      INVITATION_TOKEN_SECRET: bindings.secret(),
      PUSH_VAPID_PUBLIC_KEY: bindings.secret(),
      PUSH_VAPID_PRIVATE_KEY: bindings.secret(),
      PAPELITO_APP_URL: bindings.text("https://papelitocr.pages.dev"),
      // Temas Día de la Madre, Fiestas Patrias, Oficina y Año Nuevo. Activado el
      // 2026-12-19, después de aplicar y verificar 20261216_exchange_themes.sql en
      // producción (ver docs/MIGRACIONES.md). "0" los vuelve a ocultar sin romper
      // los intercambios que ya los usan. Cada publicación reemplaza las variables
      // del panel de Cloudflare con las de aquí.
      PAPELITO_EXTRA_THEMES: bindings.text("1"),
    },
  }),
});
