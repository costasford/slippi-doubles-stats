import { defineConfig, devices } from "@playwright/test";

// The browser smoke test (e2e/smoke.spec.ts), the owner's word of 5 Dec 2026 (OUTSTANDING.md 7a, "A browser smoke
// test gates the deploy — built"). It runs against the built page, web/dist, served by `vite preview`: the files
// GitHub Pages is about to publish. Build first (`npm run build`); `npm run smoke` then runs it.
const PORT = 4180;

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
