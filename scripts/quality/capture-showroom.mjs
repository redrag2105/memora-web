import assert from "node:assert/strict";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { assemblyGeometry } from "./assembly-capture.mjs";

const [origin, path] = process.argv.slice(2);
assert(origin && path, "Use a local URL and an output directory.");
const base = new URL(origin);
assert(["localhost", "127.0.0.1"].includes(base.hostname));
const output = resolve(path);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.RENAISSANCE_BROWSER || "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const reports = [];
const desktop = { width: 1440, height: 900 };
const expected = ["/collection/aurelia", "/collection/nocturne", "/collection/rose-memory"];
const screenshotStyle = "nextjs-portal { display: none }";
const take = (page, filename) => page.screenshot({ path: join(output, filename + ".png"), style: screenshotStyle });
const links = (page) => page.locator("[data-showroom-gallery] a");
const waitGallery = async (page) => {
  await page.locator("[data-showroom-gallery]").waitFor({ timeout: 15000 });
  assert.deepEqual(await links(page).evaluateAll((items) => items.map((link) => link.getAttribute("href"))), expected);
};

async function run(name, options, capture) {
  const { record, ...settings } = options;
  const context = await browser.newContext({
    viewport: desktop, ...settings,
    ...(record ? { recordVideo: { dir: output, size: settings.viewport ?? { width: 1280, height: 800 } } } : {}),
  });
  const page = await context.newPage();
  const report = { name, errors: [] };
  reports.push(report);
  page.on("pageerror", (error) => report.errors.push(error.message.split("\n")[0]));
  try {
    await capture(page, report);
  } catch (error) {
    report.errors.push(error.message);
  } finally {
    const video = page.video();
    await context.close();
    if (video) await rename(await video.path(), join(output, name + ".webm"));
    console.log(name, report.errors.length ? report.errors : "captured");
    await writeFile(join(output, "showroom-qa.json"), JSON.stringify(reports, null, 2));
  }
}

async function readyImages(page) {
  await page.locator("#showroom img").evaluateAll(async (images) => {
    await Promise.all(images.map((image) => { image.loading = "eager"; return image.decode(); }));
  });
}

async function staticGallery(viewport) {
  await run(viewport.width + "x" + viewport.height, { viewport, reducedMotion: "reduce" }, async (page, report) => {
    await page.goto(new URL("#showroom", base).href);
    await waitGallery(page);
    await readyImages(page);
    const positions = await links(page).evaluateAll((items) => items.map((item) => {
      const rect = item.getBoundingClientRect();
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    }));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
    if (viewport.width <= 760) {
      for (const [index, position] of positions.entries()) {
        assert.equal(position.left, positions[0].left);
        assert.equal(position.width, positions[0].width);
        if (index) assert(position.top >= positions[index - 1].top + positions[index - 1].height, "vertical gallery must not overlap");
      }
    } else {
      assert(positions[1].left > positions[0].left && positions[1].top === positions[0].top);
      assert(positions[0].height > positions[1].height);
    }
    assert.equal(await page.locator("#showroom canvas").count(), 0);
    await page.locator("#showroom").screenshot({ path: join(output, "gallery-" + viewport.width + ".png"), style: screenshotStyle });
    if (viewport.width === 1440 || viewport.width === 390) {
      for (const [index, location] of expected.entries()) {
        await links(page).nth(index).screenshot({ path: join(output, location.split("/").at(-1) + "-" + viewport.width + ".png"), style: screenshotStyle });
      }
    }
    report.positions = positions;
  });
}

async function transition() {
  await run("handoff-frames", {}, async (page, report) => {
    await page.addInitScript(() => { window.memoraAssemblyInspect = true; });
    await page.goto(base.href);
    await waitGallery(page);
    await page.locator("[data-assembly-active]").waitFor({ state: "attached" });
    const { start, travel } = await assemblyGeometry(page);
    await page.evaluate((top) => scrollTo(0, top), start * .48);
    await page.locator("[data-assembly-live=true]").waitFor({ state: "attached", timeout: 35_000 });
    await readyImages(page);
    const frames = [];
    for (let percent = 0; percent <= 100; percent += 10) {
      const progress = .947 + (.988 - .947) * percent / 100;
      await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), Math.round(start + travel * progress));
      await page.waitForFunction((p) => {
        const got = document.querySelector("[data-assembly-scroll]").dataset.assemblyScroll;
        return Math.abs(Number(got) - p) < .001;
      }, progress);
      await page.waitForTimeout(180);
      const filename = "handoff-" + String(percent).padStart(3, "0");
      await take(page, filename);
      frames.push(filename + ".png");
      (report.frames ??= []).push(await page.evaluate(() => {
        const stage = document.querySelector("[data-assembly-scroll]");
        const showroom = document.querySelector("#showroom");
        const inspection = stage.querySelector("canvas")?.dataset.assemblyInspection;
        return { raw: Number(stage.dataset.assemblyRaw), scroll: Number(stage.dataset.assemblyScroll),
          pose: Number(stage.dataset.assemblyProgress), entry: Number(showroom.style.getPropertyValue("--showroom-entry")),
          top: showroom.getBoundingClientRect().top, model: inspection && JSON.parse(inspection) };
      }));
    }
    assert(report.frames[0].entry < .02);
    assert(report.frames.at(-1).entry > .98);
    assert(report.frames.at(-1).model.departure > .98);
    assert(report.frames.every((frame, index) => !index || frame.entry >= report.frames[index - 1].entry));
    await page.evaluate((top) => scrollTo(0, top), start + travel * .950);
    await page.waitForFunction(() => Number(document.querySelector("#showroom").style.getPropertyValue("--showroom-entry")) < .02);
    await take(page, "handoff-reverse-confirmed");
    const width = 384, height = 240, gap = 12, columns = 3;
    const thumbnails = await Promise.all(frames.map(async (file, index) => ({
      input: await sharp(join(output, file)).resize(width, height).png().toBuffer(),
      left: gap + index % columns * (width + gap), top: gap + Math.floor(index / columns) * (height + gap),
    })));
    await sharp({ create: {
      width: columns * (width + gap) + gap,
      height: Math.ceil(frames.length / columns) * (height + gap) + gap,
      channels: 3, background: "#142B40",
    } }).composite(thumbnails).png().toFile(join(output, "handoff-contact-sheet.png"));
  });
}

async function movement() {
  await run("gallery-walk", { record: true }, async (page, report) => {
    await page.addInitScript(() => {
      window.galleryVitals = { lcp: 0, cls: 0, longTasks: [] };
      for (const type of ["largest-contentful-paint", "layout-shift", "longtask"]) {
        new PerformanceObserver((list) => list.getEntries().forEach((entry) => {
          if (type === "largest-contentful-paint") window.galleryVitals.lcp = Math.round(entry.startTime);
          if (type === "longtask") window.galleryVitals.longTasks.push(Math.round(entry.duration));
          if (type === "layout-shift" && !entry.hadRecentInput) window.galleryVitals.cls += entry.value;
        })).observe({ type, buffered: true });
      }
    });
    await page.goto(base.href);
    await waitGallery(page);
    await page.waitForTimeout(650);
    report.vitals = await page.evaluate(() => window.galleryVitals);
    const { start, travel } = await assemblyGeometry(page);
    await page.evaluate((y) => scrollTo(0, y), start * .55);
    await page.locator("[data-assembly-live=true]").waitFor({ state: "attached", timeout: 35_000 });
    await page.evaluate((y) => scrollTo(0, y), start + travel * .925);
    await page.mouse.move(1120, 705);
    report.intervals = [];
    for (const [label, delta, count, interval] of [
      ["slow wheel", 32, 13, 140], ["fine trackpad-like deltas", 13, 14, 20],
      ["normal wheel", 106, 3, 180], ["stop", 0, 1, 660],
      ["reverse", -132, 6, 76], ["fast forward", 225, 5, 36], ["reverse correction", -100, 2, 35],
    ]) {
      const before = await page.evaluate(() => scrollY);
      for (let index = 0; index < count; index++) {
        if (delta) await page.mouse.wheel(0, delta);
        await page.waitForTimeout(interval);
      }
      await page.waitForTimeout(210);
      report.intervals.push({ label, before, after: await page.evaluate(() => scrollY) });
    }
    const first = links(page).first();
    await first.scrollIntoViewIfNeeded();
    await first.hover({ position: { x: 200, y: 150 } });
    await first.locator("[data-showroom-detail]").waitFor();
    await page.waitForTimeout(460);
    await take(page, "aurelia-detail-hover");
    await links(page).nth(1).hover({ position: { x: 160, y: 100 } });
    await links(page).nth(2).hover({ position: { x: 160, y: 100 } });
    await page.mouse.move(2, 2);
    await page.waitForTimeout(450);
    assert.equal(await first.locator("[data-showroom-detail]").evaluate((node) => getComputedStyle(node).opacity), "0");
    await first.focus();
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => document.activeElement?.getAttribute("href") === "/collection/nocturne");
    if (await page.evaluate(() => typeof window.memoraReadScroll === "function")) {
      const owned = () => window.memoraReadScroll?.(true).triggers.filter((id) => id?.startsWith("memora-showroom"));
      assert.equal((await page.evaluate(owned)).length, 3);
      await page.keyboard.press("Enter");
      await page.waitForURL("**/collection/nocturne");
      await page.waitForFunction(() => window.memoraReadScroll?.(true).triggers
        .every((id) => !id?.startsWith("memora-showroom")));
      report.triggerCleanup = true;
    } else {
      await page.keyboard.press("Enter");
      await page.waitForURL("**/collection/nocturne");
    }
    await page.goBack();
    await page.waitForURL(base.href);
    await waitGallery(page);
    assert.equal(await page.locator("#showroom canvas").count(), 0);
  });
}

async function fallbacks() {
  await run("no-javascript", { javaScriptEnabled: false }, async (page) => {
    await page.goto(new URL("#showroom", base).href);
    await waitGallery(page);
    assert(await links(page).first().isVisible());
    await links(page).first().click();
    await page.waitForURL("**/collection/aurelia");
  });
  await run("no-webgl-and-image-failure", {}, async (page) => {
    await page.addInitScript(() => { Object.defineProperty(window, "WebGL2RenderingContext", { value: undefined }); });
    await page.route("**/_next/image?**", (route) => route.request().url().includes("gallery") ? route.abort() : route.continue());
    await page.goto(base.href);
    await waitGallery(page);
    await links(page).first().scrollIntoViewIfNeeded();
    await page.waitForFunction(() => !document.querySelector("[data-showroom-gallery] a:first-child img"));
    assert.equal(await page.locator("canvas").count(), 0);
    await take(page, "fallback-image");
    await links(page).first().click();
    await page.waitForURL("**/collection/aurelia");
  });
  await run("slow-gallery-media", { reducedMotion: "reduce" }, async (page, report) => {
    let release;
    const held = new Promise((done) => { release = done; });
    await page.route("**/_next/image?**", async (route) => {
      if (route.request().url().includes("gallery")) await held;
      await route.continue();
    });
    await page.goto(new URL("#showroom", base).href, { waitUntil: "domcontentloaded" });
    try {
      await waitGallery(page);
      report.before = await links(page).evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
      assert(await page.getByRole("link", { name: "Explore Aurelia" }).isVisible());
    } finally {
      release();
    }
    await readyImages(page);
    report.after = await links(page).evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
    assert.deepEqual(report.before, report.after);
  });
  await run("phone-touch", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, record: true },
    async (page, report) => {
      await page.goto(base.href);
      await waitGallery(page);
      await page.locator("[data-assembly-active]").waitFor({ state: "attached" });
      const { start, travel } = await assemblyGeometry(page);
      await page.evaluate((y) => scrollTo(0, y), start * .55);
      await page.locator("[data-assembly-live=true]").waitFor({ state: "attached", timeout: 35_000 });
      await page.evaluate((y) => scrollTo(0, y), start + travel * .931);
      await page.waitForTimeout(500);
      const session = await page.context().newCDPSession(page);
      const before = await page.evaluate(() => scrollY);
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 170, y: 728 }] });
      for (let step = 1; step <= 15; step++) {
        await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 170, y: 728 - step * 25 }] });
        await page.waitForTimeout(14);
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForFunction((start) => scrollY > start + 160, before);
      report.scroll = await page.evaluate(() => scrollY) - before;
      await page.waitForFunction(() => Number(document.querySelector("#showroom").style.getPropertyValue("--showroom-entry")) > .98);
      await links(page).last().tap();
      await page.waitForURL("**/collection/rose-memory");
    });
}

try {
  const group = process.argv[4] ?? "all";
  if (group === "all" || group === "static") {
    for (const [width, height] of [[320, 760], [375, 812], [390, 844], [430, 932], [768, 1024], [1024, 768],
      [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1080]]) await staticGallery({ width, height });
  }
  if (group === "all" || group === "transition") await transition();
  if (group === "all" || group === "movement") await movement();
  if (group === "all" || group === "fallbacks") await fallbacks();
} finally {
  await browser.close();
}
if (reports.some(({ errors }) => errors.length)) process.exitCode = 1;
