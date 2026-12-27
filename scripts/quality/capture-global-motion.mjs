import assert from "node:assert/strict";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, devices } from "@playwright/test";

const [origin, destination, mode = "all"] = process.argv.slice(2);
if (!origin || !destination || !["all", "profiles", "routes", "journey"].includes(mode)) {
  throw new Error("Use <local URL> <capture directory> [all|profiles|routes|journey].");
}
const base = new URL(origin);
assert(["localhost", "127.0.0.1"].includes(base.hostname));
const output = resolve(destination);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.RENAISSANCE_BROWSER || "msedge",
  ignoreDefaultArgs: ["--hide-scrollbars"],
});
const product = "9898929b-c9aa-4136-aecb-345098ee3d7c";
const missing = "00000000-0000-4000-8000-000000000001";
const studio = "/design/" + product;
const piece = "/collection/aurelia/" + product;
const desktop = { width: 1440, height: 900 };
const reports = [];
const only = process.env.RENAISSANCE_SCENARIO;
const go = (page, path) => page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded", timeout: 60_000 });
const delay = (ms) => new Promise((done) => setTimeout(done, ms));

async function visit(page, path) {
  const response = await go(page, path);
  await page.locator("html[data-scroll-policy]").waitFor({ timeout: 20_000, state: "attached" });
  // A middleware redirect or a streamed guard can change the effective pathname after DOMContentLoaded.
  await page.waitForTimeout(400);
  return { status: response.status(), final: new URL(page.url()).pathname };
}

async function screenshot(page, name) {
  await page.screenshot({ path: join(output, name + ".png"), timeout: 20_000 });
}

async function scenario(name, settings, run) {
  if (only && only !== name) return;
  const { record, ...options } = settings;
  const context = await browser.newContext({
    viewport: desktop,
    ...options,
    ...(record ? { recordVideo: { dir: output, size: { width: 960, height: 660 } } } : {}),
  });
  const page = await context.newPage();
  const result = { name, checks: [], pageErrors: [] };
  page.on("pageerror", (error) => result.pageErrors.push(error.message.split("\n")[0]));
  reports.push(result);
  try {
    await run(page, result);
  } catch (error) {
    result.error = error.message;
    result.location = error.stack?.split("\n").find((line) => line.includes("capture-global-motion.mjs"))?.trim();
    if (record) await screenshot(page, name + "-failure").catch(() => {});
  } finally {
    const video = page.video();
    await context.close();
    if (video) {
      result.video = name + ".webm";
      await rename(await video.path(), join(output, result.video));
    }
    console.log(name, result.error ?? result.checks.join(", "));
  }
}

function metrics(entries) {
  const inputs = entries.filter((sample) => sample.input !== undefined);
  const frames = entries.filter((sample) => sample.y !== undefined);
  const first = inputs[0];
  const initial = frames.findLast((frame) => frame.t <= first.t)?.y ?? 0;
  const last = frames.at(-1);
  const after = frames.filter((frame) => frame.t >= first.t);
  const observedChange = after.find((frame) => Math.abs(frame.y - initial) >= 1);
  const finalInput = inputs.at(-1);
  const settlementDistance = Math.max(2, Math.abs(last.target - initial) * .05);
  const settled = after.find((frame) => frame.t >= finalInput.t && Math.abs(frame.y - last.target) <= settlementDistance);
  const reverse = inputs.find((input) => input.input < 0);
  const reverseFrame = reverse && frames.find((frame, index) => frame.t >= reverse.t && frame.y < (frames[index - 1]?.y ?? 0));
  const intervals = after.slice(1).map((frame, index) => frame.t - after[index].t).sort((first, second) => first - second);
  return {
    firstFrameMs: observedChange && Math.round(observedChange.t - first.t),
    settle95Ms: settled && Math.round(settled.t - finalInput.t),
    reverseMs: reverseFrame && Math.round(reverseFrame.t - reverse.t),
    finalY: last.y,
    target: last.target,
    peakVelocityPxPerFrame: Math.round(Math.max(...frames.map((frame) => Math.abs(frame.v))) * 10) / 10,
    frameP95Ms: Math.round(intervals[Math.floor(intervals.length * .95)]),
  };
}

async function measure(page, deltas, gap) {
  await page.evaluate(() => window.memoraResetScroll());
  await page.waitForFunction(() => scrollY === 0 && window.memoraReadScroll()?.target === 0);
  await page.evaluate(() => {
    const rows = [];
    const wheel = (e) => rows.push({ t: performance.now(), input: e.deltaY });
    addEventListener("wheel", wheel, { capture: true, passive: true });
    let id;
    const frame = (t) => {
      const source = window.memoraReadScroll();
      const incoming = document.querySelector("[data-assembly-scroll]");
      rows.push({
        t, y: scrollY, target: source.target, v: source.velocity,
        rawAssembly: incoming?.dataset.assemblyScroll, renderedAssembly: incoming?.dataset.assemblyProgress,
      });
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    window.finishScrollStudy = () => {
      cancelAnimationFrame(id);
      removeEventListener("wheel", wheel, true);
      delete window.finishScrollStudy;
      return rows;
    };
  });
  await page.mouse.move(1010, 400);
  await delay(40);
  for (const delta of deltas) {
    await page.mouse.wheel(0, delta);
    if (gap) await delay(gap);
  }
  await delay(1100);
  const samples = await page.evaluate(() => window.finishScrollStudy());
  return { ...metrics(samples), samples };
}

async function profiles() {
  for (const profile of ["responsive", "balanced", "cinematic", "duration", "selected"]) {
    await scenario("profile-" + profile, {}, async (page, result) => {
      await page.addInitScript((value) => { window.memoraScrollStudy = value; }, profile);
      await visit(page, "/");
      await page.waitForFunction(() => typeof window.memoraResetScroll === "function");
      await page.locator("[data-curtain-active]").waitFor({ state: "attached" });
      await page.evaluate(() => document.querySelector("#capabilities").scrollIntoView({ behavior: "instant" }));
      await page.locator("[data-assembly-live=true]").waitFor({ state: "attached", timeout: 25000 });
      await page.waitForTimeout(350);
      result.patterns = {
        single: await measure(page, [160], 0),
        repeated: await measure(page, [115, 115, 115], 64),
        fine: await measure(page, [3, 5, 8, 12, 17, 21, 21, 14, 9, 5, 3], 14),
        fast: await measure(page, [100, 110, 120, 105, 70, 48, 20], 12),
        reverse: await measure(page, [210, 170, 130, -230, -130], 48),
      };
      assert(result.patterns.single.finalY > 90);
      assert(result.patterns.fine.finalY > 40);
      assert.equal(result.patterns.single.target,
        Math.round(160 * ({ responsive: .9, balanced: .8, cinematic: .7, duration: .8, selected: .9 })[profile]));
      assert(result.patterns.reverse.reverseMs !== undefined);
      result.checks.push("single wheel, repeated wheel, fine and fast delta sequences, reversal");
    });
  }
}

const paths = ["/", "/collection", "/collection/aurelia", piece, "/collection/catalog",
  "/collection/guest-cart", "/product/" + product, "/about", "/blog", "/sizing", "/experts",
  studio, "/design/edit/" + missing, "/design/shared", "/cart", "/checkout",
  "/profile", "/profile/guest-orders", "/account", "/account/orders", "/account/reset-password",
  "/forgot-password", "/auth/error", "/auth/callback", "/reset-password",
  "/consultation", "/consultation/guest", "/account/consultation", "/privacy/biometrics", "/privacy/requests",
  "/orders", "/orders/" + missing, "/orders/" + missing + "/delivery", "/orders/" + missing + "/personalize",
  "/account/claims", "/account/memory", "/memory/invitation", "/memory/redeem", "/demo", "/demo/webar",
  "/renaissance-missing-page"];
const capturePaths = new Set(["/", "/collection", "/collection/aurelia", piece, studio, "/cart", "/checkout", "/orders", "/profile"]);

async function routeInventory() {
  for (const [label, settings] of [
    ["desktop", {}],
    ["mobile-390", { ...devices["iPhone 13"], defaultBrowserType: "chromium" }],
    ["reduced", { reducedMotion: "reduce" }],
  ]) {
    await scenario("route-matrix-" + label, settings, async (page, result) => {
      result.routes = [];
      for (const [index, path] of paths.entries()) {
        const errorStart = result.pageErrors.length;
        const row = { requested: path };
        result.routes.push(row);
        try {
          if (path === "/demo/webar") {
            const guard = await page.request.get(new URL(path, base).href);
            if (guard.status() === 404) {
              Object.assign(row, { status: 404, final: path, guarded: true });
              console.log(label, row.requested, "404 QA guard");
              continue;
            }
          }
          Object.assign(row, await visit(page, path));
          Object.assign(row, await page.evaluate(() => ({
            motion: document.documentElement.dataset.scrollPolicy,
            smoother: document.documentElement.classList.contains("lenis"),
            heading: document.querySelector("h1")?.textContent.trim(),
            main: document.querySelector("main")?.getAttribute("aria-label"),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            pinCount: document.querySelectorAll(".pin-spacer").length,
            shellLoading: !!document.querySelector("[data-loading-region]"),
            canvas: document.querySelectorAll("canvas").length,
          })));
          if (capturePaths.has(path)) await screenshot(page, label + "-route-" + index);
        } catch (error) {
          row.error = error.message.split("\n")[0];
        }
        row.pageErrors = result.pageErrors.slice(errorStart);
        console.log(label, row.requested, row.final ?? row.error, row.motion ?? "", row.overflow ?? "");
        await writeFile(join(output, "routes-" + label + ".json"), JSON.stringify(result.routes, null, 2));
      }
      result.checks.push(result.routes.length + " route entries inspected");
    });
  }
}

async function journey() {
  await scenario("home-lifecycle", {}, async (page, result) => {
    const cdp = await page.context().newCDPSession(page);
    await page.addInitScript(() => {
      window.motionVitals = { lcp: 0, cls: 0, longTasks: [] };
      const watch = (type, callback) => {
        const observer = new PerformanceObserver((list) => list.getEntries().forEach(callback));
        observer.observe({ type, buffered: true });
      };
      watch("largest-contentful-paint", (entry) => { window.motionVitals.lcp = Math.round(entry.startTime); });
      watch("layout-shift", (entry) => { if (!entry.hadRecentInput) window.motionVitals.cls += entry.value; });
      watch("longtask", (entry) => { window.motionVitals.longTasks.push(Math.round(entry.duration)); });
    });
    await visit(page, "/");
    await page.locator("[data-curtain-active]").waitFor({ state: "attached" });
    await page.waitForTimeout(700);
    result.vitals = await page.evaluate(() => window.motionVitals);
    result.cycles = [];
    for (let cycle = 0; cycle < 3; cycle++) {
      await page.evaluate(() => document.querySelector("#capabilities").scrollIntoView({ behavior: "instant" }));
      await page.locator("[data-assembly-live=true]").waitFor({ state: "attached", timeout: 25000 });
      const before = await page.evaluate(() => ({
        triggers: window.memoraReadScroll(true).triggers,
        canvases: document.querySelectorAll("[data-curtain-incoming] canvas").length,
      }));
      assert.equal(before.triggers.filter((id) => id === "memora-flagship-hero").length, 1);
      assert.equal(before.canvases, 1);
      await page.getByRole("button", { name: "Open menu" }).click();
      await page.getByRole("navigation", { name: "Store menu" }).getByRole("link", { name: "Collection", exact: true }).click();
      await page.waitForURL("**/collection");
      await page.waitForFunction(() => window.memoraReadScroll?.(true).triggers.every((id) => !id?.startsWith("memora-flagship")));
      assert.equal(await page.locator("[data-curtain-incoming] canvas").count(), 0);
      await cdp.send("HeapProfiler.collectGarbage");
      const memory = await cdp.send("Runtime.getHeapUsage");
      result.cycles.push({ before, afterCollectionMB: Math.round(memory.usedSize / 10000) / 100 });
      await page.getByRole("link", { name: "Memora home" }).click();
      await page.waitForURL(base.href);
      await page.locator("[data-curtain-active]").waitFor({ state: "attached" });
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => !document.documentElement.classList.contains("lenis"));
    assert.equal(await page.locator("[data-curtain-incoming] canvas").count(), 0);
    assert.equal(await page.locator("[data-curtain-active]").count(), 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator("[data-curtain-active]").waitFor({ state: "attached" });
    await page.evaluate(() => scrollTo(0, 500));
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => scrollY === 0 && document.documentElement.classList.contains("lenis"));
    result.checks.push("three client route round trips, trigger/canvas cleanup, live reduced motion, Home reload");
  });

  await scenario("desktop-navigation", { record: true }, async (page, result) => {
    await visit(page, "/");
    await page.mouse.move(1400, 700);
    await page.mouse.wheel(0, 138);
    await page.waitForFunction(() => scrollY > 55);
    const menu = page.getByRole("button", { name: "Open menu" });
    await menu.click();
    await page.getByRole("navigation", { name: "Store menu" }).waitFor();
    await page.waitForFunction(() => getComputedStyle(document.documentElement).overflow === "hidden");
    assert(await page.evaluate(() => document.activeElement.matches("[data-nav-link]")));
    for (let next = 0; next < 16; next++) {
      await page.keyboard.press("Tab");
      assert(await page.evaluate(() => document.activeElement.closest("[data-nav-state]") !== null));
    }
    await screenshot(page, "desktop-menu-open");
    await page.keyboard.press("Escape");
    assert.equal(await menu.evaluate((node) => node === document.activeElement), true);
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-dialog-scroll-lock"));
    result.checks.push("open, focus containment, Escape, restore focus and scroll lock");
    await menu.click();
    await page.getByRole("button", { name: "Close menu" }).click();
    await menu.click();
    const nav = page.getByRole("navigation", { name: "Store menu" });
    await nav.getByRole("link", { name: "Collection", exact: true }).click();
    await page.waitForURL("**/collection");
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-dialog-scroll-lock"));
    await page.getByRole("heading", { name: "Memora collections" }).waitFor({ state: "attached" });
    await page.locator("[data-storefront-cover]").waitFor({ state: "detached" });
    await page.locator("#storefront-content").focus();
    assert(await page.evaluate(() => document.activeElement?.id === "storefront-content"));
    await page.keyboard.press("PageDown");
    await page.waitForFunction(() => scrollY > 400);
    await delay(780);
    const paged = await page.evaluate(() => scrollY);
    await page.keyboard.press("PageUp");
    await page.waitForFunction((previous) => scrollY < previous - 400, paged);
    await delay(780);
    await page.keyboard.press("Space");
    await page.waitForFunction(() => scrollY > 400);
    await delay(780);
    await page.keyboard.press("Home");
    await page.waitForFunction(() => scrollY < 50);
    result.checks.push("Page Up, Page Down, Space and Home");
    await delay(780);
    const scrollbar = await page.evaluate(() => innerWidth - (innerWidth - document.documentElement.clientWidth) / 2);
    if (scrollbar < desktop.width) {
      await page.mouse.move(scrollbar, 70);
      await page.mouse.down();
      await page.mouse.move(scrollbar, 155, { steps: 10 });
      await page.mouse.up();
      await page.waitForFunction(() => scrollY > 100);
      result.checks.push("native scrollbar thumb dragging");
    }
    const chapter = page.getByRole("link", { name: /Aurelia/ }).first();
    await chapter.click();
    await page.waitForURL("**/collection/aurelia");
    await page.getByRole("link", { name: "View pieces" }).click();
    await page.waitForURL("**/collection/aurelia#pieces");
    const gallery = page.getByRole("region", { name: "Design gallery" });
    await gallery.waitFor();
    await page.waitForFunction(() => {
      const anchor = document.getElementById("pieces");
      return anchor && Math.abs(anchor.getBoundingClientRect().top - parseFloat(getComputedStyle(anchor).scrollMarginTop)) < 8;
    });
    await screenshot(page, "desktop-discovery-rail");
    const next = gallery.getByRole("button", { name: "Next design" });
    if (await next.isVisible()) {
      await next.click();
      await gallery.getByText(/^2 \/ /).waitFor();
      await gallery.getByRole("button", { name: "Previous design" }).click();
      await gallery.getByText(/^1 \/ /).waitFor();
      result.checks.push("native horizontal gallery, previous and next");
    }
    await gallery.locator('a[href$="' + product + '"]').click();
    await page.waitForURL((url) => url.pathname === piece);
    await page.getByRole("heading", { name: /Signet Ring/ }).waitFor();
    await screenshot(page, "desktop-product-ready");
    const material = page.getByRole("group", { name: "Material", exact: true }).getByRole("button", { pressed: false }).first();
    if (await material.isVisible()) {
      const name = (await material.innerText()).trim();
      await material.click();
      await page.getByRole("button", { name, exact: true, pressed: true }).waitFor();
      result.checks.push("immediate published material selection");
    }
    const launch = page.locator('a[href^="' + studio + '"]').first();
    await launch.click();
    await page.waitForURL("**" + studio + "**");
    await page.waitForFunction(() => document.documentElement.dataset.scrollPolicy === "precision" &&
      !document.documentElement.classList.contains("lenis"));
    await page.locator("canvas").first().waitFor({ timeout: 25_000 }).catch(() => {});
    await screenshot(page, "desktop-studio-ready");
    result.checks.push("Home to Collection, chapter anchor, Product Detail and native Studio policy");
    await page.goBack();
    await page.waitForURL((url) => url.pathname === piece);
    await page.goForward();
    await page.waitForURL("**" + studio + "**");
    result.checks.push("Back and Forward");
  });

  await scenario("cart-checkout-order-guards", { record: true }, async (page, result) => {
    result.routes = [];
    for (const path of ["/cart", "/checkout", "/profile", "/orders", "/orders/" + missing, "/orders/" + missing + "/delivery"]) {
      const route = await visit(page, path);
      assert(await page.evaluate(() => !document.documentElement.classList.contains("lenis")));
      const state = await page.locator("main").first().innerText({ timeout: 8000 }).catch(() => "");
      result.routes.push({ path, ...route, state: state.split("\n").filter(Boolean).slice(0, 3) });
      const field = page.locator("main input:not([type=hidden])").first();
      if (await field.isVisible()) {
        await field.focus();
        assert(await field.evaluate((node) => node === document.activeElement));
      }
      await screenshot(page, "transaction-" + result.routes.length);
    }
    result.checks.push("guest Cart, Checkout, authentication, Orders Gallery, order delivery guard");
  });

  await scenario("studio-controls-and-overlays", { record: true }, async (page, result) => {
    await visit(page, studio);
    const save = page.getByRole("button", { name: "Save design" });
    await save.waitFor();
    await save.focus();
    await page.keyboard.press("Enter");
    const dropdown = page.getByRole("menu");
    await dropdown.waitFor();
    assert.equal(await dropdown.evaluate((node) => getComputedStyle(node).animationName), "memora-surface-in");
    await page.keyboard.press("ArrowDown");
    if (await dropdown.locator('[role="menuitem"]:not([data-disabled])').count()) {
      await page.waitForFunction(() => document.activeElement.getAttribute("role") === "menuitem");
    } else {
      assert(await dropdown.evaluate((node) => node.contains(document.activeElement)));
      result.checks.push("disabled save options maintain their session guard");
    }
    await screenshot(page, "studio-save-menu");
    await page.keyboard.press("Escape");
    await dropdown.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Save design");

    const add = page.getByRole("button", { name: "Add second ring" });
    await add.click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    assert.equal(await dialog.evaluate((node) => getComputedStyle(node).animationName), "memora-surface-in");
    await page.waitForFunction(() => document.activeElement.closest('[role="dialog"]') !== null);
    await screenshot(page, "studio-ring-dialog");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.textContent.includes("Add second ring"));
    assert.equal(await page.locator('[data-slot="dialog-overlay"]').count(), 0);

    const ready = page.getByRole("button", { name: "Zoom in" });
    await ready.waitFor({ timeout: 25000 });
    await page.waitForFunction(() => {
      const button = document.querySelector('button[aria-label="Zoom in"]');
      return button && !button.disabled;
    }, undefined, { timeout: 25000 });
    const canvas = page.locator("canvas").first();
    await canvas.evaluate((node) => { node.dataset.qaOriginal = "true"; });
    await ready.click();
    await page.getByRole("button", { name: "Zoom out" }).click();
    const available = page.getByRole("button", { name: "Rose Gold 18K", exact: true });
    await available.click();
    assert.equal(await available.getAttribute("aria-pressed"), "true");
    assert.equal(await canvas.getAttribute("data-qa-original"), "true");
    await screenshot(page, "studio-rose-gold");
    result.checks.push("real Studio dropdown, modal enter/exit, Escape, focus return, zoom and immediate material change on the same canvas");
  });

  await scenario("mobile-touch", { ...devices["iPhone 13"], defaultBrowserType: "chromium", record: true }, async (page, result) => {
    const session = await page.context().newCDPSession(page);
    const swipe = async (x, y, dx, dy) => {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let step = 1; step <= 12; step++) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove", touchPoints: [{ x: x + dx * step / 12, y: y + dy * step / 12 }],
        });
        await delay(16);
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    await visit(page, "/");
    await swipe(180, 730, 0, -360);
    await page.waitForFunction(() => scrollY > 210);
    await swipe(180, 320, 0, 210);
    await screenshot(page, "mobile-home-touch");
    await visit(page, "/collection");
    await swipe(140, 730, 0, -394);
    await page.waitForFunction(() => scrollY > 210);
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute("data-dialog-scroll-lock")), false);
    await screenshot(page, "mobile-collection-touch");
    await visit(page, "/collection/aurelia#pieces");
    const rail = page.getByRole("region", { name: "Design gallery" }).locator("ul");
    await rail.waitFor();
    if (await rail.locator("li").count() > 1) {
      const bounds = await rail.boundingBox();
      const mid = Math.min(740, Math.round(bounds.y + bounds.height / 2));
      await swipe(315, mid, -216, 0);
      await page.waitForFunction(() => document.querySelector(".motion-design-rail").scrollLeft > 60);
      result.checks.push("native horizontal gallery swipe");
    }
    result.checks.push("native vertical touch on Home and Collection, reverse swipe");
  });
}

try {
  if (["all", "profiles"].includes(mode)) await profiles();
  if (["all", "journey"].includes(mode)) await journey();
  if (["all", "routes"].includes(mode)) await routeInventory();
} finally {
  await browser.close();
  await writeFile(join(output, (only ?? mode) + ".json"), JSON.stringify(reports, null, 2));
  if (reports.some((result) => result.error || result.pageErrors.length ||
      result.routes?.some((route) => route.error || route.overflow > 0))) process.exitCode = 1;
}
