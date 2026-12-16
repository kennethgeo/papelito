// Shim minimal global process for Next modules evaluated inside browser Vite harnesses.
const g = globalThis as { process?: { env: Record<string, string | undefined> } };
if (!g.process) {
  g.process = { env: { NODE_ENV: "production" } };
}
