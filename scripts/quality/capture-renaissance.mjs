import { mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const [origin, destination, profile = "flagship"] = process.argv.slice(2);
if (!origin || !destination || !["baseline", "flagship"].includes(profile)) {
  throw new Error("Usage: node scripts/quality/capture-renaissance.mjs <local URL> <capture directory> [baseline|flagship]");
}
const base = new URL(origin);
if (!["localhost", "127.0.0.1"].includes(base.hostname)) throw new Error("Use a local QA server.");

const output = resolve(destination);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge" });
const results = [];
const sizes = profile === "baseline" ? [[1440, 900], [390, 844]] :
  [[1440, 900], [390, 844], [320, 760], [375, 812], [430, 932], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]];
const routes = [["home", "/"], ["collection", "/collection"], ["cart", "/cart"], ["checkout", "/checkout"],
  ["sign-in", "/profile"], ["orders", "/order-status"], ["claims", "/account/claims"], ["memory", "/account/memory"],
  ["shared-design", "/design/shared"], ["consultation", "/consultation"], ["about", "/about"],
  ["sizing", "/sizing"], ["not-found", "/renaissance-missing-page"]];

async function capture(page, name, url, frames) {
  const errors = [];
  const onError = (error) => errors.push(error.message.split("\n")[0]);
  const onConsole = (message) => {
    if (message.type() === "error" && /hydration|hydrated/i.test(message.text())) {
      errors.push(message.text().split("\n")[0]);
    }
  };
  page.on("pageerror", onError);
  page.on("console", onConsole);
  const result = { name, url, frames: [], errors };
  results.push(result);
  try {
    const response = await page.goto(new URL(url, base).href, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.evaluate(() => document.fonts.ready);
    if (profile === "baseline" && name.startsWith("home")) {
      const file = `${name}-startup.png`;
      await page.screenshot({ path: join(output, file), timeout: 20_000, caret: "initial" });
      result.frames.push(file);
      await page.locator("#curtain-left").waitFor({ state: "hidden", timeout: 18_000 });
    }
    if (profile === "flagship" && page.viewportSize()?.width >= 1280) {
      await page.getByRole("navigation", { name: "Primary" }).waitFor({ timeout: 15_000 });
    }
    result.status = response?.status();
    result.finalPath = new URL(page.url()).pathname;
    for (const [frame, fraction] of frames) {
      await page.evaluate((position) => window.scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * position,
        behavior: "instant" }), fraction);
      await page.waitForTimeout(420);
      await page.evaluate(() => Promise.race([
        Promise.allSettled([...document.images].filter((image) => {
          const box = image.getBoundingClientRect();
          return box.top < innerHeight && box.bottom > 0;
        }).map((image) => image.decode())),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]));
      const file = `${name}-${frame}.png`;
      await page.screenshot({ path: join(output, file), timeout: 20_000, caret: "initial" });
      result.frames.push(file);
    }
    Object.assign(result, await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      heading: document.querySelector("h1")?.textContent?.trim(),
      fonts: [...document.fonts].filter((font) => font.status === "loaded").map((font) => font.family),
      vitals: window.renaissanceVitals,
    })));
  } catch (error) {
    result.error = error.message.split("\n")[0];
  } finally {
    page.off("pageerror", onError);
    page.off("console", onConsole);
    process.stdout.write(`${name}: ${result.status ?? result.error} (${result.frames.length} screenshots)\n`);
  }
}

async function checkHomepage(page, width) {
  const result = { name: `interaction-${width}`, checks: [], frames: [] };
  results.push(result);
  try {
    await page.goto(base.href, { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: "Discover the engraving" }).click();
    await page.waitForURL("**/#capabilities");
    if (width < 500) {
      await page.getByText("SoundWave", { exact: true }).tap();
    } else {
      const fingerprint = page.getByRole("radio", { name: "Fingerprint" });
      await fingerprint.focus();
      await fingerprint.press("ArrowRight");
    }
    const range = page.getByRole("slider", { name: "Engraving reveal" });
    const sample = page.getByRole("img", { name: "An illustrative gold signet with a linear soundwave engraved in its face" });
    await sample.scrollIntoViewIfNeeded();
    assert(await page.getByRole("radio", { name: "SoundWave" }).isChecked(), "SoundWave did not become selected");
    if (width < 500) {
      const dimensions = await range.boundingBox();
      await range.tap({ position: { x: dimensions.width - 8, y: dimensions.height / 2 } });
      assert(Number(await range.inputValue()) >= 90, "Touch placement did not reveal the engraving");
    }
    await range.focus();
    await range.press("End");
    assert.equal(await range.inputValue(), "100", "End did not reveal the full engraving");
    assert.equal(await range.getAttribute("aria-valuetext"), "100% engraving revealed", "The accessible value did not update");
    await sample.evaluate((element) => element.decode());
    const file = `home-${width}-soundwave.png`;
    await page.screenshot({ path: join(output, file), caret: "initial" });
    result.frames.push(file);
    await range.press("Home");
    assert.equal(await range.inputValue(), "0", "Home did not restore the trace");
    result.checks.push("Engraving deep link, native radio switch, and both keyboard slider endpoints");
    if (width < 500) result.checks.push("Touch switching and range input");
    await page.getByRole("link", { name: "Explore the collection" }).click();
    await page.waitForURL("**/collection", { timeout: 65_000 });
    await page.goBack({ waitUntil: "domcontentloaded", timeout: 65_000 });
    assert.equal(new URL(page.url()).pathname, "/", "Browser Back did not return to the homepage");
    result.checks.push("Collection navigation and browser Back");
  } catch (error) {
    result.error = error.message.split("\n")[0];
  }
  process.stdout.write(`${result.name}: ${result.error ?? result.checks.join(", ")}\n`);
}

try {
  for (const [width, height] of sizes) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: width < 500 });
    await context.addInitScript(() => {
      window.renaissanceVitals = { lcp: 0, cls: 0, longTasks: 0 };
      for (const [type, record] of [
        ["largest-contentful-paint", (entry) => { window.renaissanceVitals.lcp = Math.round(entry.startTime); }],
        ["layout-shift", (entry) => { if (!entry.hadRecentInput) window.renaissanceVitals.cls += entry.value; }],
        ["longtask", () => { window.renaissanceVitals.longTasks++; }],
      ]) {
        if (PerformanceObserver.supportedEntryTypes.includes(type)) {
          new PerformanceObserver((list) => list.getEntries().forEach(record)).observe({ type, buffered: true });
        }
      }
    });
    const page = await context.newPage();
    const heroFrames = width === 390 || width === 1440 ? [["top", 0], ["scroll-25", .25],
      ["scroll-50", .5], ["scroll-75", .75], ["end", 1]] : [["top", 0]];
    if (profile === "baseline") {
      for (const [name, url] of routes) await capture(page, `${name}-${width}`, url, name === "home" ? heroFrames : [["top", 0]]);
    } else {
      await capture(page, `home-${width}`, "/", heroFrames);
      if (width === 1440 || width === 390) await checkHomepage(page, width);
      if (width === 390) {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await capture(page, "home-reduced-motion-390", "/", [["top", 0], ["scroll-50", .5]]);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  await writeFile(join(output, "manifest.json"), JSON.stringify({ base: base.origin, profile, results }, null, 2));
}

if (results.some(({ error, errors, overflow }) =>
  error || errors?.length || (profile === "flagship" && overflow > 0))) {
  process.exitCode = 1;
}
