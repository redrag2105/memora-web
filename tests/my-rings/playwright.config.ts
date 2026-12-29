import { defineConfig, devices } from "@playwright/test";

const origin = new URL(process.env.MEMORA_MY_RINGS_ORIGIN ?? "http://localhost:5176");
if (origin.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) ||
    origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
  throw new Error("My Rings QA requires a local HTTP origin.");
}

export default defineConfig({
  testMatch: "my-rings.spec.ts",
  timeout: 120_000,
  expect: { timeout: 25_000 },
  workers: 1,
  reporter: "list",
  outputDir: process.env.MEMORA_MY_RINGS_OUTPUT ?? "test-results",
  use: {
    baseURL: origin.origin,
    channel: process.env.MEMORA_MY_RINGS_BROWSER ?? "msedge",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium", viewport: { width: 390, height: 844 } } },
    { name: "narrow", grep: /same-name physical ring/, use: {
      ...devices["iPhone 13"], defaultBrowserType: "chromium", viewport: { width: 320, height: 700 },
    } },
  ],
});
