import { defineConfig, devices } from "@playwright/test";

// The browser smoke test (e2e/smoke.spec.ts), the owner's word of 5 Dec 2026 (OUTSTANDING.md 7a, "A browser smoke
// test gates the deploy — built"). It runs against the built page, web/dist, served by `vite preview`: the files
// GitHub Pages is about to publish. Build first (`npm run build`); `npm run smoke` then runs it.
const PORT = 4180;
// SMOKE_BROWSER picks the engine: chromium (the deploy check), or firefox or webkit (.github/workflows/firefox.yml runs
// firefox, a check of its own that holds no deploy back; the owner's choice of 31 Dec 2026).
const BROWSER = process.env.SMOKE_BROWSER ?? "chromium";
const DEVICE: Record<string, string> = { chromium: "Desktop Chrome", firefox: "Desktop Firefox", webkit: "Desktop Safari" };
if (!DEVICE[BROWSER]) throw new Error(`SMOKE_BROWSER must be one of ${Object.keys(DEVICE).join(", ")}, not ${BROWSER}`);

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: BROWSER, use: { ...devices[DEVICE[BROWSER]] } }],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
