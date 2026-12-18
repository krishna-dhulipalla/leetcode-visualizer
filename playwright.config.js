import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  workers: 1,
  timeout: 60000,
  expect: { timeout: 20000 },
  use: {
    baseURL: "http://127.0.0.1:4192",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH }
  },
  webServer: {
    command: "npm run preview -- --port 4192 --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:4192"
  }
});
