import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  timeout: 90000,
  use: {
    baseURL: "http://localhost:3377",
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command: "pnpm exec next dev --hostname localhost --port 3377",
    url: "http://localhost:3377",
    env: {
      LOCAL_DIR: "memory",
      ARCHIVE_E2E: "1",
      DATABASE_URL: "",
      APP_ORIGIN: "http://localhost:3377",
    },
    timeout: 90000,
  },
});
