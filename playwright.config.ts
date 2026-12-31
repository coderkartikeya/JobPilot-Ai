import { defineConfig } from "@playwright/test";

// Not 3000, so tests never run against your own dev server.
const PORT = 3210;
export const BASE_URL = `http://localhost:${PORT}`;

// Runs against the production build: `npm run build` first, with local Supabase running.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  use: { baseURL: BASE_URL, channel: "chrome", trace: "retain-on-failure" },
  webServer: {
    // A model that isn't there: tailoring must work without AI, and tests stay quick and repeatable.
    env: { OLLAMA_MODEL: "missing-in-tests" },
    command: `npm run start -- -p ${PORT}`, url: BASE_URL, reuseExistingServer: true,
  },
});
