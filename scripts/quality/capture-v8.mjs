import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { assemblyCues, assemblyPace, assemblyScrollAt, sampleAssemblyPose } from "../../components/showcase/assembly/assembly-score.ts";
import { cargoClearances } from "../../components/showcase/assembly/assembly-blocking.ts";
import { assemblyGeometry, recordAssembly } from "./assembly-capture.mjs";
import { captureCurtain, recordCurtain } from "./curtain-capture.mjs";

const [origin, folder, action = "all"] = process.argv.slice(2);
assert(origin && folder, "Use a local URL and an output directory.");
const base = new URL(origin);
assert(["localhost", "127.0.0.1"].includes(base.hostname));
const output = resolve(folder);
await mkdir(output, { recursive: true });
const desktop = { width: 1440, height: 900 }, phone = { width: 390, height: 844 };
const chrome = "nextjs-portal{display:none}";
const cleanStage = chrome + "[data-nav-state],[data-curtain-incoming] header,[data-curtain-incoming] > div > p,[data-assembly-annotation]{visibility:hidden!important}";
const live = "[data-curtain-incoming][data-assembly-live=true]";
const browser = await chromium.launch({
  channel: process.env.RENAISSANCE_BROWSER || "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const reports = [];

async function inspect(name, viewport, run) {
  const context = await browser.newContext({ viewport, hasTouch: viewport.width < 500 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    const result = await run(page);
    errors.push(...(result.errors ?? []));
    if (result.error) errors.push(result.error);
    reports.push({ ...result, name, errors });
    console.log(name, errors.length ? errors : "captured");
  } catch (error) {
    reports.push({ name, errors: [...errors, error.message] });
    console.log(name, error.message);
  } finally {
    await context.close();
    await writeFile(join(output, "v8-checks.json"), JSON.stringify(reports, null, 2));
  }
}

async function seek(page, geometry, scroll) {
  await page.evaluate(({ y }) => window.scrollTo({ top: y, behavior: "instant" }),
    { y: Math.round(geometry.start + geometry.travel * scroll) });
  await page.waitForFunction((target) => {
    const progress = Number(document.querySelector("[data-assembly-scroll]")?.dataset.assemblyScroll);
    return Math.abs(progress - Math.min(1, target)) < .0014;
  }, scroll);
  await page.waitForTimeout(75);
}

async function ready(page, record = false) {
  await page.addInitScript(() => { window.memoraAssemblyInspect = true; });
  await page.goto(base.href, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.locator("[data-assembly-active]").waitFor({ state: "attached" });
  const geometry = await assemblyGeometry(page);
  await page.evaluate((top) => scrollTo(0, top), geometry.start + geometry.travel * .028);
  await page.locator(live + " canvas").waitFor({ state: "attached", timeout: 33000 });
  if (record) await page.waitForTimeout(220);
  return geometry;
}

const keyframes = [
  ["foundation", .048], ["stone-alignment", .158], ["stone-descent", .217], ["stone-contact", assemblyCues["stone-seat"] + .002],
  ["fingerprint-transfer", .411], ["fingerprint-macro", .46], ["soundwave-transfer", .555], ["finished-pair", .663],
  ["ring-insertion", .735], ["open-box", assemblyCues["ring-placement"] + .002], ["lid-sweep", .787], ["closed-box", .813],
  ["vehicle-arrival", .841], ["door-open", .867], ["cargo-lift", .874], ["cargo-crossing", .885], ["cargo-loaded", .899],
  ["door-closure", .915], ["vehicle-departure", .943], ["vehicle-clear", .974],
].map(([name, pose]) => [name, assemblyScrollAt(pose)]).concat([["gallery-arrival", 1.055]]);

async function stage(page, viewport) {
  const geometry = await ready(page);
  const samples = [];
  for (const [name, at] of keyframes) {
    await seek(page, geometry, at);
    await page.waitForFunction((target) => {
      const entry = document.querySelector("[data-assembly-live=true] canvas")?.dataset.assemblyInspection;
      return entry && Math.abs(JSON.parse(entry).scroll - Math.min(target, 1)) < .0014;
    }, at);
    const data = await page.locator(live).evaluate((section) => ({
      pose: Number(section.dataset.assemblyProgress),
      raw: Number(section.dataset.assemblyRaw),
      annotation: section.querySelector("[data-active][data-assembly-annotation]")?.dataset.assemblyAnnotation,
      state: JSON.parse(section.querySelector("canvas").dataset.assemblyInspection),
      entry: Number(document.querySelector("#showroom").style.getPropertyValue("--showroom-entry")),
    }));
    samples.push({ name, at, ...data });
    await page.screenshot({ path: join(output, viewport.width + "-" + name + ".png"), style: chrome });
  }
  const key = (name) => samples.find((row) => row.name === name).state;
  assert(key("stone-descent").stoneLift > 0);
  assert(Math.abs(key("stone-contact").stoneLift) < .003);
  assert(key("open-box").pose > assemblyCues["ring-placement"] && key("open-box").pose < assemblyCues["ring-placement"] + .004);
  assert(Math.abs(key("open-box").contactGap) < .002);
  assert.equal(key("open-box").boxScale, 1);
  assert.equal(key("closed-box").boxScale, 1);
  assert(Math.abs(key("closed-box").lidAngle) < .001);
  assert(Math.abs(key("door-open").doorAngle) > 2);
  assert(key("cargo-lift").boxInVan[1] > 0);
  assert(key("cargo-loaded").cargo > .99);
  assert(Math.abs(key("door-closure").doorAngle) < .05);
  assert.equal(key("vehicle-clear").vanVisible, false);
  for (const { entry, state } of samples) {
    if (state.pose <= assemblyCues["door-closed"]) assert.equal(entry, 0, "Keep the cargo sequence visible until departure");
  }
  assert(samples.every(({ state }) => state.geometryClearance.doorClear && state.geometryClearance.passageClear));
  await seek(page, geometry, keyframes.find(([name]) => name === "open-box")[1]);
  const reverse = JSON.parse(await page.locator(live + " canvas").getAttribute("data-assembly-inspection"));
  assert.equal(reverse.boxScale, key("open-box").boxScale);
  assert(Math.abs(reverse.lidAngle - key("open-box").lidAngle) < .002);
  return { geometry, samples, reverse };
}

async function opening(page) {
  const samples = [];
  for (const delay of [0, 100, 250, 500]) {
    await page.goto(base.href, { waitUntil: "domcontentloaded" });
    await page.locator("[data-curtain-active]").waitFor({ state: "attached" });
    if (delay) await page.waitForTimeout(delay);
    const trigger = await page.locator("#capabilities").evaluate((anchor) =>
      anchor.offsetTop - parseFloat(getComputedStyle(anchor).scrollMarginTop));
    await page.mouse.move(1110, 660);
    await page.mouse.wheel(0, Math.round(trigger * .52));
    await page.waitForFunction(() => Number(document.querySelector("[data-curtain-scene]").style
      .getPropertyValue("--curtain-progress")) > .08);
    await page.screenshot({ path: join(output, "opening-" + delay + ".png"), style: chrome });
    await page.mouse.wheel(0, -Math.round(trigger * .52));
    await page.waitForFunction(() => scrollY < 15 &&
      document.querySelector("[data-curtain-scene]").getAttribute("data-curtain-state") === "covered");
    const result = await page.locator("[data-flagship-hero]").evaluate((hero) => ({
      height: hero.clientHeight,
      imageTransform: getComputedStyle(hero.querySelector("[data-hero-entrance]")).transform,
      focus: document.activeElement?.tagName,
      usableLinks: [...hero.querySelectorAll("a")].filter((link) => !link.inert).length,
    }));
    assert(result.height > 0 && result.usableLinks === 2);
    samples.push({ delay, ...result });
  }
  return { samples };
}

async function fallbacks(page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(new URL("?v8-check=reduced#capabilities", base).href);
  await page.locator("ol[aria-label^='The Art of Becoming']").waitFor();
  assert.equal(await page.locator("canvas").count(), 0);
  assert.equal(await page.locator("[data-curtain-active]").count(), 0);
  await page.screenshot({ path: join(output, "reduced-storyboard.png"), style: chrome });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(base.href);
  assert.equal(await page.locator("[data-curtain-active]").count(), 0);
  await page.setViewportSize(desktop);
  await page.addInitScript(() => { Object.defineProperty(window, "WebGL2RenderingContext", { value: undefined }); });
  await page.goto(new URL("?v8-check=no-webgl#capabilities", base).href);
  await page.locator("ol[aria-label^='The Art of Becoming']").waitFor();
  assert.equal(await page.locator("canvas").count(), 0);
  await page.goto(new URL("#showroom", base).href);
  await page.locator("#showroom h2").waitFor();
  const hashPosition = await page.evaluate(() => scrollY);
  assert(hashPosition > 200);
  await page.evaluate(() => history.replaceState(history.state, "", "/"));
  await page.reload();
  await page.waitForFunction(() => scrollY === 0);
  return { shortViewport: true, reducedMotion: true, noWebGL: true, hashPosition, reload: 0 };
}

async function previewRecovery(page, permanentFailure) {
  await page.addInitScript(() => {
    window.memoraAssemblyInspect = true;
    sessionStorage.setItem("memora:home-opening:v1", "seen");
  });
  let attempts = 0;
  await page.route((url) => url.pathname === "/api/catalog/studio" && url.searchParams.has("ring") &&
    !url.searchParams.has("part"), (route) => {
    attempts++;
    return permanentFailure || attempts <= 2
      ? route.fulfill({ status: 503, json: { message: "Test preview outage" } }) : route.continue();
  });
  await page.goto(new URL("#capabilities", base).href, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.locator("[data-assembly-active]").waitFor({ state: "attached" });
  const geometry = await assemblyGeometry(page);
  await seek(page, geometry, .046);
  await expectPreviewRequests();
  if (permanentFailure) {
    const frames = [];
    for (const scroll of [.046, .052, .046]) {
      await seek(page, geometry, scroll);
      frames.push(await page.locator('[data-curtain-incoming] [style*="stone.webp"]').evaluate((node) =>
        Number(getComputedStyle(node).opacity)));
    }
    assert(frames[0] > 0 && frames[1] > frames[0] && frames[1] < 1);
    assert(Math.abs(frames[0] - frames[2]) < .1);
    assert.equal(await page.locator("[data-assembly-active]").count(), 1);
    assert.equal(await page.locator("[data-curtain-incoming] canvas").count(), 0);
    return { attempts, frames };
  }
  await page.locator(live + " canvas[data-assembly-inspection]").waitFor({ state: "attached", timeout: 35000 });
  await seek(page, geometry, .61);
  assert(await page.locator(live).evaluate((node) => Number(node.dataset.assemblyProgress)) > .6);
  return { attempts, live: true };

  async function expectPreviewRequests() {
    for (let step = 0; attempts < 4 && step < 80; step++) await page.waitForTimeout(100);
    assert.equal(attempts, 4, "The two published rings load again once");
  }
}

async function posters(page, viewport) {
  const geometry = await ready(page, true);
  await seek(page, geometry, .008);
  const chapter = page.locator(live);
  const shown = await chapter.screenshot({ style: cleanStage });
  const still = await chapter.screenshot({ style: cleanStage + "[data-assembly-live] canvas{visibility:hidden!important}[data-assembly-live] [class*='poster']{visibility:visible!important}" });
  const stem = viewport.width === 390 ? "form-mobile" : "form";
  await writeFile(join(output, stem + "-live.png"), shown);
  await writeFile(join(output, stem + "-poster.png"), still);
  if (action === "posters") await sharp(shown).webp({ quality: 85 }).toFile(join(output, stem + ".webp"));
  return { viewport, dimensions: await sharp(shown).metadata().then(({ width, height }) => ({ width, height })) };
}

function verifyScore() {
  let previous = 0;
  const speeds = [];
  for (let i = 1; i <= 1024; i++) {
    const scroll = i / 1024;
    const current = sampleAssemblyPose(scroll);
    assert(current >= previous && current >= 0 && current <= 1);
    speeds.push((current - previous) * 1024);
    previous = current;
  }
  const minimum = Math.min(...speeds), maximum = Math.max(...speeds);
  assert(minimum > .15 && maximum < 2.3, "Equal scroll steps must advance the pose without a stall or a speed spike");
  for (const [scroll, pose] of assemblyPace) {
    assert(Math.abs(sampleAssemblyPose(scroll) - pose) < 1e-9);
    if (scroll <= 0 || scroll >= 1) continue;
    const delta = .00001;
    const before = (pose - sampleAssemblyPose(scroll - delta)) / delta;
    const after = (sampleAssemblyPose(scroll + delta) - pose) / delta;
    assert(Math.abs(before - after) < .05);
  }
  const cargo = cargoClearances();
  assert(cargo.side > 0 && cargo.top > 0 && cargo.front > 0 && cargo.rear > 0 && cargo.doorClear && cargo.passageClear);
  const travelFor = (from, to) => assemblyScrollAt(assemblyCues[to]) - assemblyScrollAt(assemblyCues[from]);
  const departure = travelFor("vehicle-depart", "vehicle-clear");
  for (const [from, to] of [
    ["lid-lower", "box-close"], ["vehicle-enter", "vehicle-stop"], ["vehicle-stop", "door-open"],
    ["door-open", "cargo-dock"], ["cargo-lift", "cargo-level"], ["cargo-level", "cargo-loaded"], ["door-close", "door-closed"],
  ]) {
    assert(travelFor(from, to) > departure * 1.15, `Give ${from} to ${to} more scroll than departure`);
  }
  const curves = Array.from({ length: 401 }, (_, i) => {
    const progress = i / 400, pose = sampleAssemblyPose(progress);
    return { progress, pose, velocity: i ? (pose - sampleAssemblyPose((i - 1) / 400)) * 400 : 0 };
  });
  return { cargo, curves, speed: { minimum, maximum } };
}

try {
  const score = verifyScore();
  await writeFile(join(output, "motion-curve.json"), JSON.stringify(score, null, 2));
  if (action === "all" || action === "posters") {
    for (const viewport of [desktop, phone]) await inspect("poster-" + viewport.width, viewport, (page) => posters(page, viewport));
  }
  if (action === "all" || action === "stage") {
    for (const viewport of [desktop, phone]) await inspect("assembly-" + viewport.width, viewport, (page) => stage(page, viewport));
  }
  if (action === "all" || action === "curtain") {
    for (const viewport of [desktop, phone]) await inspect("curtain-" + viewport.width, viewport, (page) =>
      captureCurtain(page, viewport, base, output, "v8"));
  }
  if (action === "all" || action === "interruptions") {
    await inspect("opening-interruptions", desktop, opening);
    await inspect("fallbacks-and-reload", desktop, fallbacks);
  }
  if (action === "all" || action === "recovery") {
    await inspect("persistent-preview-outage", desktop, (page) => previewRecovery(page, true));
    await inspect("transient-preview-outage", desktop, (page) => previewRecovery(page, false));
  }
  if (action === "all" || action === "record") {
    for (const mode of ["slow", "wheel", "reverse", "fast", "trackpad", "touch"]) {
      const result = await recordAssembly(browser, mode === "touch" ? phone : desktop, base, output, mode, "v8");
      reports.push(result);
      console.log(result.name, result.endY ?? result.error);
    }
  }
  if (action === "all" || action === "hero-video") {
    reports.push(await recordCurtain(browser, desktop, base, output, false, { version: "v8" }));
  }
} finally {
  await browser.close();
  await writeFile(join(output, "v8-checks.json"), JSON.stringify(reports, null, 2));
}
if (reports.some(({ errors, error }) => errors?.length || error)) process.exitCode = 1;
