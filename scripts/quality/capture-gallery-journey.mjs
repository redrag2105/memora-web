import assert from "node:assert/strict";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { assemblyCues, assemblyScrollAt } from "../../components/showcase/assembly/assembly-score.ts";
import { assemblyGeometry } from "./assembly-capture.mjs";
import { sampleShowroom, showroomLayouts, showroomScore } from "../../components/showcase/showroom-score.ts";

const [local, folder, group = "all"] = process.argv.slice(2);
assert(local && folder && ["127.0.0.1", "localhost"].includes(new URL(local).hostname));
const output = resolve(folder);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const reports = [];
const desktop = { width: 1440, height: 900 };
const paths = ["aurelia", "nocturne", "rose-memory"];
const score = showroomScore(paths.length);
const stage = "[data-showroom-stage]";
const gallery = "[data-showroom-gallery]";
const traces = (page, name) => page.screenshot({ path: join(output, name + ".png"), style: "nextjs-portal{display:none}" });

async function run(name, options, callback) {
  const { video, ...settings } = options;
  const context = await browser.newContext({ viewport: desktop, ...settings,
    ...(video ? { recordVideo: { dir: output, size: settings.viewport ?? desktop } } : {}) });
  const page = await context.newPage();
  const report = { name, errors: [] };
  reports.push(report);
  page.on("pageerror", (error) => report.errors.push(error.message.split("\n")[0]));
  try { await callback(page, report); }
  catch (error) { report.errors.push(error.stack); }
  finally {
    const recording = page.video();
    await context.close();
    if (recording) await rename(await recording.path(), join(output, name + ".webm"));
    await writeFile(join(output, "journey-qa.json"), JSON.stringify(reports, null, 2));
    console.log(name, report.errors.length ? report.errors.map((error) => error.split("\n")[0]) : "passed");
  }
}

async function ready(page, fragment = "#showroom") {
  await page.goto(new URL(fragment || "/", local).href, { waitUntil: "domcontentloaded", timeout: 50000 });
  const outcome = page.locator(`${gallery}, [data-showroom-state]`);
  await outcome.waitFor({ state: "attached", timeout: 18000 });
  const destinations = () => page.locator("[data-showroom-story] a").evaluateAll((links) => links.map(({ pathname }) => pathname));
  for (let attempt = 0; attempt < 3 && (await destinations()).length < 3; attempt++) {
    await page.waitForTimeout(1100);
    await page.reload({ waitUntil: "domcontentloaded" });
    await outcome.waitFor({ state: "attached" });
  }
  assert.deepEqual(await destinations(), paths.map((path) => "/collection/" + path));
}

async function pictureReadiness(page) {
  await page.locator("#showroom img").evaluateAll((images) => Promise.all(images.map((image) => {
    image.loading = "eager";
    return image.decode();
  })));
}

const geometry = (page) => page.locator("#showroom").evaluate((section) => {
  const overlap = Math.max(0, -parseFloat(getComputedStyle(section).marginTop));
  return {
    start: section.getBoundingClientRect().top + window.scrollY + overlap,
    travel: section.offsetHeight - innerHeight - overlap,
    overlap,
  };
});

async function seek(page, { start, travel }, value, expected) {
  await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), Math.round(start + travel * value));
  await page.waitForFunction(({ value, expected }) => {
    const section = document.querySelector("#showroom");
    return Math.abs(Number(section.dataset.showroomProgress) - value) < .006 &&
      (!expected || section.dataset.showroomBeat === expected);
  }, { value, expected });
}

function boxes() {
  const bounds = (node) => {
    const { x, y, width, height, bottom, top, right } = node.getBoundingClientRect();
    return { x, y, width, height, bottom, top, right };
  };
  const section = document.querySelector("#showroom");
  const headingLink = section.querySelector("[data-showroom-primary]");
  const cards = Array.from(section.querySelectorAll("[data-showroom-exhibition]"));
  const columns = cards.map((card) => ({
    panel: bounds(card), artwork: bounds(card.querySelector("[data-showroom-art]")),
    label: bounds(card.querySelector("[data-showroom-overview]")),
    modes: Array.from(card.querySelectorAll("[data-showroom-overview],[data-showroom-story],[data-showroom-rail]")).map((mode) => ({
      inert: mode.inert, opacity: getComputedStyle(mode).opacity, children: [...mode.querySelectorAll("h3, p, a, button > span:last-of-type")]
        .map(bounds),
    })),
  }));
  return { heading: bounds(section.querySelector("h2")), cta: bounds(headingLink), nav: bounds(document.querySelector("[data-nav-state]")),
    foot: bounds(section.querySelector("footer")), columns, overflow: document.documentElement.scrollWidth - innerWidth,
    rootScrollbar: getComputedStyle(document.scrollingElement).scrollbarWidth };
}

async function viewportFit(viewport) {
  return run(`fit-${viewport.width}x${viewport.height}`, { viewport }, async (page, report) => {
    await ready(page);
    await page.locator("[data-showroom-journey]").waitFor();
    await pictureReadiness(page);
    const geo = await geometry(page);
    const totalTravel = (geo.travel + geo.overlap) / viewport.height;
    assert(Math.abs(totalTravel - score.travel / 100) < .025);
    report.states = [];
    for (const [value, beat] of [[score.overview[0] / 2, "overview"], ...score.holds.map(({ destination }, index) => [destination, String(index)])]) {
      await seek(page, geo, value, beat);
      const measured = await page.evaluate(boxes);
      const inside = (box) => box.top >= measured.nav.bottom + 3 && box.bottom <= viewport.height && box.x >= 0 && box.right <= viewport.width + .1;
      assert(inside(measured.heading) && inside(measured.cta) && inside(measured.foot));
      assert.equal(measured.overflow, 0);
      assert.equal(measured.rootScrollbar, "none");
      for (const panel of measured.columns) {
        assert(inside(panel.panel));
        if (beat === "overview") {
          assert(Math.abs(panel.artwork.bottom - panel.label.top) < .8, "Each overview image ends at its own label");
          assert(Math.abs(panel.label.bottom - panel.panel.bottom) < .8);
        }
        const visible = panel.modes.find(({ inert }) => !inert);
        assert(visible && Number(visible.opacity) > .98);
        for (const box of visible.children) {
          assert(inside(box) && box.x >= panel.panel.x - .1 && box.right <= panel.panel.right + .1 && box.bottom <= panel.panel.bottom + .1);
        }
      }
      const card = beat === "overview" ? 0 : Number(beat);
      const photo = page.locator("[data-showroom-exhibition]").nth(card).locator("img");
      const appearance = () => photo.evaluate((image) => {
        const box = image.getBoundingClientRect();
        const panel = image.closest("[data-showroom-exhibition]").getBoundingClientRect();
        return { source: image.currentSrc, transform: getComputedStyle(image).transform, scale: getComputedStyle(image).scale,
          rect: [box.x - panel.x, box.y - panel.y, box.width, box.height] };
      });
      const before = await appearance();
      assert(before.source.includes("-view.webp"));
      await page.mouse.move(measured.columns[card].artwork.x + 53, measured.columns[card].artwork.y + 44);
      assert.deepEqual(await appearance(), before);
      assert.equal((await page.locator("#showroom canvas").count()), 0);
      const image = `${viewport.width}-${beat === "overview" ? beat : paths[card]}`;
      await traces(page, image);
      report.states.push({ beat, ...measured, photo: before, image });
    }
    await seek(page, geo, score.overview[0] * .25, "overview");
    const first = await page.evaluate(boxes);
    await seek(page, geo, score.overview[0] * .75, "overview");
    const second = await page.evaluate(boxes);
    for (const [index, before] of first.columns.entries()) {
      const after = second.columns[index];
      for (const key of ["x", "y", "width", "height"]) assert(Math.abs(before.panel[key] - after.panel[key]) < .8);
    }
    if (viewport.width === desktop.width) {
      await page.locator("[data-showroom-overview] a").first().focus();
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("href")), "/collection/aurelia");
      await seek(page, geo, score.holds[0].destination, "0");
      await page.getByRole("button", { name: "Introduce Roseraie" }).press("Enter");
      await page.waitForFunction(() => document.querySelector("#showroom").dataset.showroomBeat === "2" &&
        document.activeElement?.getAttribute("href") === "/collection/rose-memory");
      await page.setViewportSize({ width: 1350, height: 850 });
      await page.waitForFunction(() => Number(document.querySelector("#showroom").dataset.showroomProgress) > .65);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(() => !document.querySelector("#showroom").hasAttribute("data-showroom-journey"));
      assert.equal(await page.locator("#showroom [data-showroom-story]:not([inert]) a").count(), 3);
      await page.goto(new URL("?direct#atelier", local).href);
      await page.waitForFunction(() => Math.abs(document.querySelector("#atelier").getBoundingClientRect().top) < 160);
    }
  });
}

async function motion() {
  await run("delivery-gallery-atelier", { video: true }, async (page, report) => {
    await page.addInitScript(() => { window.memoraAssemblyInspect = true; });
    await ready(page, "");
    await page.locator("[data-assembly-active]").waitFor({ state: "attached" });
    const assembly = await assemblyGeometry(page);
    await page.evaluate((top) => scrollTo(0, top), assembly.start + .028 * assembly.travel);
    await page.locator("[data-assembly-live=true]").waitFor({ state: "attached", timeout: 45000 });
    const geo = await geometry(page);
    await page.evaluate((top) => scrollTo(0, top), assembly.start + assembly.travel * assemblyScrollAt(assemblyCues["lid-lower"]));
    await page.mouse.move(1300, 590);
    for (let i = 0; i < 84; i++) {
      await page.mouse.wheel(0, 78);
      await page.waitForTimeout(110);
      if (await page.evaluate((end) => scrollY > end, geo.start + geo.travel + 300)) break;
    }
    await page.waitForFunction(() => document.querySelector("#atelier").getBoundingClientRect().top < innerHeight &&
      document.querySelector("#showroom").dataset.showroomProgress === "1.0000");
    await traces(page, "natural-atelier-arrival");
    for (let i = 0; i < 48; i++) {
      await page.mouse.wheel(0, -105);
      await page.waitForTimeout(82);
      if (await page.evaluate((start) => scrollY < start + 40, geo.start)) break;
    }
    await page.waitForFunction(() => document.querySelector("#showroom").dataset.showroomBeat === "overview");
    await traces(page, "reverse-overview");
    const overview = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, Math.ceil(geo.travel * 1.35));
    await page.waitForFunction((start) => scrollY > start + 160, overview);
    await page.waitForTimeout(950);
    const afterPulse = await page.evaluate(() => scrollY);
    assert(afterPulse - overview < 480, "One large wheel pulse stays inside the Gallery journey");
    for (let i = 0; i < 32 && await page.evaluate((end) => scrollY < end, geo.start + geo.travel); i++) {
      await page.mouse.wheel(0, 145);
      await page.waitForTimeout(95);
    }
    await page.waitForFunction(() => document.querySelector("#showroom").dataset.showroomProgress === "1.0000");
    report.handoff = { galleryStart: geo.start, travel: geo.travel, wheelPulse: afterPulse - overview,
      atelierTop: await page.locator("#atelier").evaluate((node) => node.getBoundingClientRect().top) };
  });
  await run("transition-frames", {}, async (page, report) => {
    await ready(page);
    await page.locator("[data-showroom-journey]").waitFor();
    await pictureReadiness(page);
    const geo = await geometry(page);
    report.frames = [];
    const phases = [score.overview, ...score.holds.slice(0, -1).map((hold, i) => [hold.end, score.holds[i + 1].begin])];
    for (const [phase, [begin, end]] of phases.entries()) {
      let previousLeadWidth = 0;
      for (let step = 0; step <= 10; step++) {
        const progress = begin + (end - begin) * step / 10;
        await seek(page, geo, progress);
        const measured = await page.evaluate(boxes);
        assert.equal(measured.overflow, 0);
        assert(measured.columns.every(({ panel }) => panel.right <= desktop.width));
        if (phase === 0) {
          const leadWidth = measured.columns[0].panel.width;
          assert(leadWidth - previousLeadWidth > 1, "The lead panel must keep moving during the split and rise");
          previousLeadWidth = leadWidth;
        }
        for (const [index, { panel, artwork }] of measured.columns.entries()) {
          if (phase === 0) assert(artwork.bottom <= panel.bottom + .8, "Overview artwork stays inside its panel through the morph");
          for (const { panel: other } of measured.columns.slice(index + 1)) {
            assert(panel.right <= other.x + .8 || other.right <= panel.x + .8 ||
              panel.bottom <= other.top + .8 || other.bottom <= panel.top + .8);
          }
        }
        const img = `phase-${phase}-${step * 10}`;
        await traces(page, img);
        report.frames.push({ image: img, progress, boxes: measured.columns.map(({ panel }) => panel) });
      }
    }
    await seek(page, geo, score.holds[2].destination, "2");
    await page.locator("#showroom [data-showroom-story]:not([inert]) a").click();
    await page.waitForURL("**/collection/rose-memory");
    await page.locator("[data-collection-salon]").waitFor();
    if (await page.evaluate(() => typeof window.memoraReadScroll === "function")) {
      await page.waitForFunction(() => !window.memoraReadScroll(true).triggers.includes("memora-gallery-journey"));
      report.cleanup = true;
    }
    assert(await page.evaluate(() => scrollY) <= 2, "Explore Roseraie starts the destination at the top");
    await page.goBack();
    await page.waitForURL("**/#showroom");
    await page.locator("[data-showroom-gallery]").waitFor();
  });
}

async function fullJourney() {
  await run("assembly-through-atelier", { viewport: { width: 1280, height: 720 }, video: true }, async (page, report) => {
    await ready(page, "");
    await page.locator("[data-assembly-active]").waitFor({ state: "attached" });
    const assembly = await assemblyGeometry(page);
    await page.evaluate((top) => scrollTo(0, top), assembly.start + assembly.travel * .025);
    await page.locator("[data-assembly-live=true]").waitFor({ state: "attached", timeout: 45000 });
    const gallery = await geometry(page);
    const start = await page.evaluate(() => scrollY);
    report.arrivalGap = gallery.start - (assembly.start + assembly.travel * .988);
    assert(report.arrivalGap > 0);
    const end = gallery.start + gallery.travel + 430;
    await page.waitForTimeout(600);
    await page.evaluate(({ start, end }) => new Promise((done) => {
      let begin;
      function travel(now) {
        begin ??= now;
        const progress = Math.min(1, (now - begin) / 23000);
        scrollTo(0, start + (end - start) * progress);
        if (progress < 1) requestAnimationFrame(travel);
        else done();
      }
      requestAnimationFrame(travel);
    }), { start, end });
    await page.waitForTimeout(600);
    await page.waitForFunction(() => document.querySelector("#atelier").getBoundingClientRect().top < innerHeight / 2);
    await traces(page, "assembly-through-atelier-end");
  });
}

async function fallback() {
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1280, 580]]) {
    await run(`flow-${width}x${height}`, { viewport: { width, height }, hasTouch: width < 770, video: width === 390 }, async (page) => {
      await ready(page);
      assert.equal(await page.locator("[data-showroom-journey]").count(), 0);
      assert.equal(await page.locator("#showroom [data-showroom-story]:not([inert]) a").count(), 3);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      await pictureReadiness(page);
      await page.locator(stage).screenshot({ path: join(output, `flow-${width}.png`) });
      if (width === 390) {
        await page.locator("#showroom h2").scrollIntoViewIfNeeded();
        const cdp = await page.context().newCDPSession(page);
        const y = await page.evaluate(() => scrollY);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 175, y: 730 }] });
        for (let step = 1; step <= 12; step++) {
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 175, y: 730 - step * 24 }] });
          await page.waitForTimeout(22);
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForFunction((y) => scrollY > y + 100, y);
        await page.waitForTimeout(650);
        await page.getByRole("link", { name: "Explore Nocturne" }).tap();
        await page.waitForURL("**/collection/nocturne");
      }
    });
  }
  for (const [name, options] of [["reduced-motion", { reducedMotion: "reduce" }], ["no-js", { javaScriptEnabled: false }]]) {
    await run(name, options, async (page) => {
      await ready(page);
      assert.equal(await page.locator("[data-showroom-journey]").count(), 0);
      await page.getByRole("link", { name: "Explore Aurelia" }).click();
      await page.waitForURL("**/collection/aurelia");
    });
  }
}

async function assetFallback() {
  await run("image-error", {}, async (page, report) => {
    await ready(page);
    await page.locator("[data-showroom-journey]").waitFor();
    const blocked = [];
    await page.route("**/showroom-missing-*.webp", (route) => { blocked.push(route.request().url()); return route.abort(); });
    const fail = (value) => page.locator("#showroom img").evaluateAll((images, value) => images.forEach((image, index) => {
      const broken = `/showroom-missing-${value}-${index}.webp`;
      image.loading = "eager";
      image.parentElement.querySelectorAll("source").forEach((source) => { source.srcset = broken; });
      image.srcset = broken;
      image.src = broken;
    }), value);
    await fail("campaign");
    await page.waitForFunction(() => document.querySelectorAll("[data-showroom-image] source").length === 0);
    await fail("fallback");
    await page.waitForFunction(() => document.querySelectorAll("[data-showroom-image] img").length === 0);
    await seek(page, await geometry(page), score.overview[0] / 2, "overview");
    assert.equal(await page.locator("#showroom canvas").count(), 0);
    await traces(page, "image-error");
    report.aborted = blocked.length;
    assert(blocked.length >= 6);
    await page.locator("[data-showroom-overview]").first().getByRole("link").click();
    await page.waitForURL("**/collection/aurelia");
  });
  await run("slow-assets", { reducedMotion: "reduce" }, async (page, report) => {
    await ready(page, "");
    let release;
    const delayed = new Promise((resolve) => { release = resolve; });
    await page.route("**/_next/image?**", async (route) => {
      if (route.request().url().includes("showcase%2Fgallery")) await delayed;
      await route.continue();
    });
    try {
      await page.locator("#showroom").evaluate((section) => section.scrollIntoView({ block: "start", behavior: "instant" }));
      report.before = await page.locator("[data-showroom-exhibition]").evaluateAll((cards) => cards.map((card) => card.offsetHeight));
      assert(await page.getByRole("link", { name: "Explore Aurelia" }).isVisible());
    } finally { release(); }
    await pictureReadiness(page);
    report.after = await page.locator("[data-showroom-exhibition]").evaluateAll((cards) => cards.map((card) => card.offsetHeight));
    assert.deepEqual(report.before, report.after);
  });
}

try {
  for (let count = 1; count <= 5; count++) {
    const layouts = showroomLayouts(count, 1200, 550, 18);
    assert.equal(layouts.length, count + 1);
    for (const layout of layouts) assert(layout.every(({ x, y, width, height }) => x >= 0 && y >= 0 && x + width <= 1200.01 && y + height <= 550.01));
    for (const [index, { destination }] of showroomScore(count).holds.entries()) assert.equal(sampleShowroom(destination, showroomScore(count)).to, index);
  }
  if (group === "all" || group === "fit") {
    for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440], [1024, 768]]) {
      await viewportFit({ width, height });
    }
  }
  if (group === "all" || group === "motion") await motion();
  if (group === "all" || group === "full-run") await fullJourney();
  if (group === "all" || group === "fallback") await fallback();
  if (["all", "fallback", "assets"].includes(group)) await assetFallback();
} finally { await browser.close(); }
if (reports.some(({ errors }) => errors.length)) process.exitCode = 1;
