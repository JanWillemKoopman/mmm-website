import { defineConfig } from "@playwright/test";
/** Schermtests tegen de lokale teststapel. Eerst tests/stack/start.sh, dan npm run test:integration (vult de testdata), npm run build en npm run test:e2e. */
const port = Number(process.env.E2E_PORT ?? 3200);
export default defineConfig({
  testDir: "tests/e2e", timeout: 30_000, retries: process.env.CI ? 1 : 0, workers: 3, reporter: process.env.CI ? "github" : "line",
  use: { baseURL: `http://127.0.0.1:${port}`, locale: "nl-NL", timezoneId: "Europe/Amsterdam", viewport: { width: 1440, height: 900 }, screenshot: "only-on-failure" },
  projects: [{ name: "inloggen", testMatch: /setup\.ts/ }, { name: "dashboard", testMatch: /\.spec\.ts/, dependencies: ["inloggen"] }],
  webServer: { command: `npx next start -p ${port}`, url: `http://127.0.0.1:${port}/login`, reuseExistingServer: false, timeout: 30_000 },
});
