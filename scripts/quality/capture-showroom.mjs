import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { showroomCampaign } from "../../lib/catalog/showroom-campaign.ts";

const [origin, folder, group = "all"] = process.argv.slice(2);
assert(origin && folder, "Use a local URL and an output directory.");
const base = new URL(origin);
assert(["localhost", "127.0.0.1"].includes(base.hostname));

if (group !== "scrollbars") {
  const renamed = { static: "fit", transition: "motion", movement: "motion", hover: "fit", fallbacks: "fallback" };
  process.argv[4] = renamed[group] ?? group;
  await import("./capture-gallery-journey.mjs");
}

if (group === "scrollbars" || group === "all") {
  const output = resolve(folder);
  await mkdir(output, { recursive: true });
  const { templateId } = showroomCampaign[0];
  const order = "/orders/00000000-0000-4000-8000-000000000001";
  const customerRoutes = ["/", "/collection", "/collection/aurelia", "/collection/nocturne", "/collection/rose-memory",
    "/collection/lavender", "/collection/lumiere", "/collection/catalog", "/collection/guest-cart",
    "/collection/aurelia/" + templateId, "/product/" + templateId, "/design/" + templateId,
    "/design/shared", "/design/edit/00000000-0000-4000-8000-000000000001", "/cart", "/checkout", "/profile",
    "/forgot-password", "/auth/error", "/reset-password", "/account/reset-password", "/account", "/account/orders",
    "/account/memory", "/account/claims", "/account/consultation", "/profile/guest-orders", "/order-status", order,
    order + "/delivery", order + "/personalize", "/memory/invitation", "/about", "/blog", "/sizing", "/experts",
    "/privacy/requests", "/privacy/biometrics", "/consultation", "/consultation/guest"];
  const routes = process.argv.length > 5 ? process.argv.slice(5) : customerRoutes;
  const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge" });
  const report = { name: "customer-scrollbars", errors: [], routes: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(10000);
    page.setDefaultNavigationTimeout(30000);
    for (const route of routes) {
      try {
        await page.goto("about:blank");
        const response = await page.goto(new URL(route, base).href, { waitUntil: "domcontentloaded" }).catch(async (error) => {
          if (!error.message.includes("net::ERR_ABORTED")) throw error;
          await page.waitForURL((url) => url.origin === base.origin && url.pathname !== route);
          return null;
        });
        await page.locator("body").waitFor();
        await page.evaluate(() => scrollTo(0, 0));
        const state = await page.evaluate(() => {
          const root = document.scrollingElement;
          return { path: location.pathname, documentRoot: root.tagName,
            scrollbar: getComputedStyle(root).scrollbarWidth, legacyScrollbar: getComputedStyle(root, "::-webkit-scrollbar").display,
            gutter: innerWidth - root.clientWidth, overflow: root.scrollWidth - root.clientWidth,
            room: root.scrollHeight - root.clientHeight };
        });
        assert.equal(state.documentRoot, "HTML");
        assert.equal(state.scrollbar, "none");
        assert.equal(state.legacyScrollbar, "none");
        assert.equal(state.gutter, 0);
        assert.equal(state.overflow, 0);
        if (state.room > 65) {
          await page.mouse.move(24, 740);
          await page.mouse.wheel(0, 285);
          await page.waitForFunction(() => scrollY > 35);
          state.wheel = await page.evaluate(() => scrollY);
          await page.keyboard.press("Home");
          await page.waitForFunction(() => scrollY < 10);
        }
        report.routes.push({ route, status: response?.status(), ...state });
      } catch (error) {
        report.errors.push(route + " · " + error.message.split("\n")[0]);
      }
    }
  } finally {
    await browser.close();
    await writeFile(join(output, "showroom-qa.json"), JSON.stringify([report], null, 2));
  }
  console.log(report.name, report.errors.length ? report.errors : "passed");
  if (report.errors.length) process.exitCode = 1;
}
