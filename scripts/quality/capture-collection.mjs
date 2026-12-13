import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const base = new URL(process.argv[2] ?? "http://localhost:5176");
assert(["127.0.0.1", "localhost"].includes(base.hostname), "Run against a local browser QA server");
const output = resolve(process.argv[3] ?? "coverage/renaissance/collection/after");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "chrome" });
const screenshotStyle = "nextjs-portal { display: none }";
const sizes = [[1440, 900], [1920, 1080], [1280, 720], [1024, 768], [320, 720], [375, 812], [390, 844],
  [430, 932], [768, 1024], [844, 390]];
const report = { environment: base.origin, catalog: "configured public catalog", cases: [] };
const cabinet = "[data-collection-cabinet]";
const salons = "[data-collection-salon]";
const exhibit = (page) => page.locator(`${cabinet} li[data-chapter] > a`);

async function open(page, path, ready) {
  const response = await page.goto(new URL(path, base).href, { waitUntil: "commit", timeout: 90_000 });
  assert.equal(response?.status(), 200);
  await page.locator(ready).first().waitFor({ timeout: 60_000 });
}

async function decodeVisible(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.race([
      Promise.allSettled([...document.querySelectorAll("main img")].filter((image) => {
        const bounds = image.getBoundingClientRect();
        return bounds.top < innerHeight && bounds.bottom > 0;
      }).map((image) => image.decode())),
      new Promise((done) => setTimeout(done, 2500)),
    ]);
  });
}

async function shot(page, name) {
  await page.screenshot({ path: join(output, name + ".png"), style: screenshotStyle, timeout: 20_000 });
}

async function catalogShape(page) {
  return page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    title: document.querySelector("main h1")?.textContent?.trim(),
    titleFont: getComputedStyle(document.querySelector("main h1")).fontFamily,
    links: [...document.querySelectorAll("main [data-chapter] > a")].map((link) => {
      const rect = link.getBoundingClientRect();
      return { path: new URL(link.href).pathname, top: Math.round(rect.top), bottom: Math.round(rect.bottom) };
    }),
    canvases: document.querySelectorAll("canvas").length,
    routeTriggers: window.memoraReadScroll?.(true)?.triggers,
    vitals: window.collectionVitals,
    posterBytes: performance.getEntriesByType("resource")
      .filter(({ name }) => name.includes("/showcase/cabinet/")).reduce((bytes, { transferSize }) => bytes + transferSize, 0),
  }));
}

function observeVitals(page) {
  return page.addInitScript(() => {
    window.collectionVitals = { lcp: null, cls: 0, longTasks: [] };
    for (const type of ["largest-contentful-paint", "layout-shift", "longtask"]) {
      if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (type === "largest-contentful-paint") window.collectionVitals.lcp = Math.round(entry.startTime);
          if (type === "layout-shift" && !entry.hadRecentInput) window.collectionVitals.cls += entry.value;
          if (type === "longtask") window.collectionVitals.longTasks.push(Math.round(entry.duration));
        }
      }).observe({ type, buffered: true });
    }
  });
}

async function run(name, options, callback) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const entry = { name, errors: [] };
  report.cases.push(entry);
  page.on("pageerror", (error) => entry.errors.push(error.message));
  try {
    await callback(page, entry);
    assert.deepEqual(entry.errors, []);
    entry.passed = true;
  } catch (error) {
    entry.passed = false;
    entry.failure = error.message;
    await shot(page, name + "-failure").catch(() => undefined);
    process.exitCode = 1;
  } finally {
    await context.close();
    entry.recording = await page.video()?.path();
    console.log(name, entry.passed ? "passed" : entry.failure);
    await writeFile(join(output, "browser.json"), JSON.stringify(report, null, 2));
  }
}

try {
  for (const [width, height] of process.argv.includes("--interactions-only") ? [] : sizes) {
    await run(`responsive-${width}`, { viewport: { width, height }, reducedMotion: "reduce", isMobile: width < 500,
      hasTouch: width < 500 }, async (page, entry) => {
      await observeVitals(page);
      await open(page, "/collection", "[data-cabinet-state=ready]");
      await decodeVisible(page);
      await shot(page, `cabinet-${width}`);
      entry.cabinet = await catalogShape(page);
      assert.equal(entry.cabinet.overflow, 0);
      assert.equal(entry.cabinet.canvases, 0);
      assert.equal(entry.cabinet.links.length, 3);
      assert.match(entry.cabinet.titleFont, /Memora Manrope/);
      if (width === 1440 && height === 900) assert(entry.cabinet.links.every(({ bottom }) => bottom < height));

      await open(page, "/collection/aurelia", "[data-design-state=ready]");
      await page.locator(`${salons} [data-loaded-region=salon-portrait] img`).waitFor();
      await decodeVisible(page);
      await shot(page, `salon-${width}`);
      entry.salon = await catalogShape(page);
      assert.equal(entry.salon.overflow, 0);
      assert.equal(entry.salon.canvases, 0);
    });
  }

  await run("desktop-browsing", { viewport: { width: 1440, height: 900 },
    recordVideo: { dir: output, size: { width: 1440, height: 900 } } }, async (page, entry) => {
    await observeVitals(page);
    await open(page, "/collection", `${cabinet} h1`);
    await shot(page, "first-render");
    await page.waitForFunction(() => document.querySelector("[data-exhibit-arrival][style*='transform']"), null, { timeout: 15_000 });
    await shot(page, "opening-midpoint");
    await page.waitForTimeout(900);
    await shot(page, "settled");
    const links = exhibit(page);
    for (let index = 0; index < 3; index++) {
      await links.nth(index).hover();
      await page.waitForTimeout(430);
      await shot(page, `hover-${index + 1}`);
    }
    for (const index of [0, 2, 1, 0, 2]) {
      const bounds = await links.nth(index).boundingBox();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 120);
    }
    await shot(page, "rapid-hover");
    await page.mouse.move(10, 78);
    await page.waitForTimeout(430);
    await shot(page, "pointer-left");
    await page.mouse.wheel(0, 650);
    await page.waitForFunction(() => window.scrollY > 180);
    await shot(page, "scroll-down");
    await page.mouse.wheel(0, -900);
    await page.waitForFunction(() => window.scrollY < 6);
    await shot(page, "scroll-back");
    await links.nth(0).focus();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("href")), "/collection/nocturne");
    assert.equal(await links.nth(1).evaluate((link) => getComputedStyle(link).outlineStyle), "solid");
    await shot(page, "keyboard-focus");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/collection/nocturne");
    await page.locator("[data-design-state=ready]").waitFor();
    await shot(page, "arrive-nocturne");
    await page.getByRole("link", { name: "Explore designs" }).click();
    await page.waitForURL((url) => url.pathname === "/collection/nocturne" && url.hash === "#pieces");
    await page.waitForFunction(() => document.querySelector("#pieces").getBoundingClientRect().top < 130);
    await shot(page, "design-grid");
    const product = page.locator("#pieces li a").first();
    const productPath = await product.getAttribute("href");
    await product.click();
    await page.waitForURL(new URL(productPath, base).href);
    await page.getByRole("link", { name: "Design this piece" }).waitFor();
    assert(await page.locator("[data-luminous] [data-brand-symbol]").first().isVisible());
    await shot(page, "product-detail");
    await page.getByRole("link", { name: "Design this piece" }).click();
    await page.waitForURL("**/design/**");
    await page.locator("#storefront-content:not([inert]) main").first().waitFor();
    await page.waitForTimeout(500);
    await shot(page, "studio");
    await page.goBack();
    await page.waitForURL(new URL(productPath, base).href);
    await page.goBack();
    await page.waitForURL("**/collection/nocturne#pieces");
    await page.goBack();
    await page.waitForURL("**/collection/nocturne");
    await page.goBack();
    await page.waitForURL("**/collection");
    await exhibit(page).first().waitFor();
    await shot(page, "back-restoration");
    await page.goForward();
    await page.waitForURL("**/collection/nocturne");
    await page.locator("[data-design-state=ready]").waitFor();
    entry.backForward = true;

    await open(page, "/collection", "[data-cabinet-state=ready]");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await exhibit(page).first().hover();
    await page.waitForTimeout(500);
    entry.reducedTransform = await page.locator("[data-exhibit-arrival]").first().evaluate((node) =>
      [getComputedStyle(node).transform, getComputedStyle(node.firstElementChild).transform]);
    assert.deepEqual(entry.reducedTransform, ["none", "none"]);
    await shot(page, "reduced-motion");
    entry.resources = await catalogShape(page);
    assert.equal(entry.resources.canvases, 0);
    assert.deepEqual(entry.resources.routeTriggers ?? [], []);
  });

  await run("mobile-touch", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    recordVideo: { dir: output, size: { width: 390, height: 844 } } }, async (page) => {
    await open(page, "/collection", "[data-cabinet-state=ready]");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 170, y: 690 }] });
    for (const y of [640, 580, 520, 450, 380, 315]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 170, y }] });
      await page.waitForTimeout(24);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForFunction(() => scrollY > 180);
    await shot(page, "mobile-scroll");
    await exhibit(page).nth(1).tap();
    await page.waitForURL("**/collection/nocturne");
    await page.locator("[data-design-state=ready]").waitFor();
    await shot(page, "mobile-salon-arrival");
    await page.goBack();
    await page.waitForURL("**/collection");
  });

  await run("public-fallbacks", { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }, async (page) => {
    await page.route("**/showcase/cabinet/aurelia.webp", (route) => route.abort());
    await open(page, "/collection", "[data-cabinet-state=ready]");
    await page.waitForFunction(() => !document.querySelector("[data-collection-cabinet] [data-chapter=aurelia] img"));
    await shot(page, "poster-missing");
    await exhibit(page).first().click();
    await page.waitForURL("**/collection/aurelia");
    await page.locator("[data-design-state=ready]").waitFor();
    await open(page, "/collection/lavender", "[data-design-state=unmapped]");
    assert.equal(await page.locator("#pieces li a").count(), 0);
    await shot(page, "salon-unmapped");
  });
} finally {
  await browser.close();
}
