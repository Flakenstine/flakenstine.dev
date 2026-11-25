import { defineConfig, devices } from "@playwright/test";

const port = 4322;

/** Runs against the production build: `pnpm build && pnpm test`. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    // The head needs WebGL, and CI has no GPU.
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"], testMatch: /pages\.spec/ },
  ],
  webServer: {
    command: "pnpm start",
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    env: {
      PORT: `${port}`,
      // Enough for the health check. Nothing listens there, so no mail is sent.
      EMAIL_HOST: "127.0.0.1",
      EMAIL_PORT: "9",
      EMAIL_USER: "test@example.com",
      EMAIL_PASSWORD: "test",
    },
  },
});
