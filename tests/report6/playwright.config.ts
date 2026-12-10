import { defineConfig } from "@playwright/test";
import { artifactRoot, baseURL, desktop, launchOptions } from "./capture";
import path from "node:path";

export default defineConfig({
  testMatch: "customer-web.spec.ts",
  outputDir: path.join(artifactRoot, "runner"),
  preserveOutput: "never",
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  reporter: [["line"]],
  use: {
    baseURL,
    browserName: "chromium",
    channel: process.env.REPORT6_BROWSER_CHANNEL || undefined,
    launchOptions,
    ...desktop,
  },
});
