import { mkdir, rename, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { captureCurtain, recordCurtain, verifyCurtainHandoff } from "./curtain-capture.mjs";
import { captureAssembly, recordAssembly } from "./assembly-capture.mjs";

const [origin, destination, profile = "flagship"] = process.argv.slice(2);
if (!origin || !destination || !["baseline", "flagship", "flagship-v2", "flagship-v3", "flagship-v4", "flagship-v5", "flagship-v6", "flagship-v7"].includes(profile)) {
  throw new Error("Usage: node scripts/quality/capture-renaissance.mjs <local URL> <capture directory> [baseline|flagship|flagship-v2|flagship-v3|flagship-v4|flagship-v5|flagship-v6|flagship-v7]");
}
const base = new URL(origin);
if (!["localhost", "127.0.0.1"].includes(base.hostname)) throw new Error("Use a local QA server.");

const output = resolve(destination);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge" });
const results = [];
const sizes = profile === "baseline" ? [[1440, 900], [390, 844]] :
  [[1440, 900], [390, 844], [320, 760], [375, 812], [430, 932], [768, 1024], [1024, 768], [1280, 800], [1920, 1080],
    ...(["flagship-v2", "flagship-v3", "flagship-v4", "flagship-v5", "flagship-v6"].includes(profile) ? [[844, 390], [1440, 480]] : []),
    ...(profile === "flagship-v6" || profile === "flagship-v7" ? [[375, 667]] : []),
    ...(profile === "flagship-v7" ? [[844, 390], [1366, 768]] : [])];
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

async function captureFlagshipV2(page, width, height) {
  const result = { name: `v2-${width}x${height}`, errors: [], checks: [], frames: [] };
  results.push(result);
  page.on("pageerror", (error) => result.errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat/i.test(message.text())) result.errors.push(message.text());
  });
  async function frame(name, selector) {
    if (selector) {
      await page.locator(selector).evaluate((node) => node.scrollIntoView({ block: "start", behavior: "instant" }));
    }
    await page.waitForTimeout(160);
    await page.evaluate(() => Promise.race([
      Promise.allSettled([...document.images].filter((image) => {
        const { top, bottom } = image.getBoundingClientRect();
        return top < innerHeight && bottom > 0;
      }).map((image) => image.decode())),
      new Promise((resolve) => setTimeout(resolve, 1800)),
    ]));
    const file = `${width}x${height}-${name}.png`;
    await page.screenshot({ path: join(output, file), caret: "initial" });
    result.frames.push(file);
  }
  try {
    const response = await page.goto(base.href, { waitUntil: "domcontentloaded", timeout: 90_000 });
    result.status = response.status();
    assert.equal(result.status, 200);
    const detailed = height === 900 || height === 844;
    if (detailed) await frame("first");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(detailed ? 900 : 250);
    await frame("hero");
    result.vitals = await page.evaluate(() => window.renaissanceVitals);
    for (const [name, selector] of [["trace", "#capabilities"], ["gallery", "#showroom"], ["atelier", "#atelier"],
      ["journey", "#journey"], ["memory", "#memory"], ["closing", "#contact"]]) {
      assert.equal(await page.locator(selector).count(), 1, selector);
      if (detailed) await frame(name, selector);
    }
    result.overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(result.overflow, 0);

    if (detailed) {
      if (width >= 901) {
        await page.evaluate(() => window.scrollTo(0, 140));
        await frame("hero-scroll-140");
      }
      await page.evaluate(() => window.scrollTo(0, 320));
      await frame("hero-scroll");
      if (width >= 901) {
        await page.evaluate(() => window.scrollTo(0, 560));
        await frame("hero-scroll-560");
      }
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole("link", { name: "Discover the engraving", exact: true }).click();
      await page.waitForURL("**/#capabilities");
      const range = page.getByRole("slider", { name: "Engraving reveal" });
      await range.focus();
      await range.press("Home");
      assert.equal(await range.inputValue(), "0");
      await frame("trace-start", "#capabilities");
      const bounds = await range.boundingBox();
      const midpoint = { x: bounds.width / 2, y: bounds.height / 2 };
      if (width < 500) await range.tap({ position: midpoint });
      else await range.click({ position: midpoint });
      assert(Number(await range.inputValue()) > 35 && Number(await range.inputValue()) < 65);
      await frame("trace-midpoint", "#capabilities");
      await range.press("End");
      assert.equal(await range.getAttribute("aria-valuetext"), "Engraving the metal, 100%");
      await frame("fingerprint", "#capabilities");
      const radio = page.getByRole("radio", { name: "Fingerprint" });
      if (width < 500) await page.getByText("SoundWave", { exact: true }).tap();
      else { await radio.focus(); await radio.press("ArrowRight"); }
      assert(await page.getByRole("radio", { name: "SoundWave" }).isChecked());
      await frame("soundwave", "#capabilities");

      for (const name of ["Nocturne", "Roseraie", "Lumiere", "Aurelia"]) {
        const option = page.getByRole("button", { name, exact: true });
        await option.click();
        await page.getByRole("link", { name: `Explore ${name}`, exact: true }).waitFor();
        assert.equal(await option.getAttribute("aria-pressed"), "true");
        await page.getByRole("img", { name: `Illustrative ring for ${name}` }).evaluate((image) =>
          Promise.allSettled(image.getAnimations().map((animation) => animation.finished)));
        await frame(`collection-${name.toLowerCase()}`, "#showroom");
      }
      await page.getByText("Warm metal", { exact: true }).click();
      assert(await page.getByRole("radio", { name: "Warm metal" }).isChecked());
      await frame("atelier-warm", "#atelier");
      await page.getByText("How Memory Lens works", { exact: true }).click();
      await frame("memory-lens", "#memory");
    }

    if (detailed || height < 500 || width === 320) {
      const open = page.getByRole("button", { name: "Open menu" });
      await open.click();
      await page.getByRole("navigation", { name: "Store menu" }).waitFor();
      await page.waitForFunction(() => document.querySelector("#storefront-menu").getBoundingClientRect().height > 160
        && document.querySelector("[data-nav-state='open']").getBoundingClientRect().height > 200);
      await page.waitForTimeout(420);
      await frame("menu");
      await page.keyboard.press("Escape");
      await open.waitFor();
      assert(await open.evaluate((node) => node === document.activeElement));
      result.checks.push("Menu and Escape focus restoration");
    }
    if (detailed) {
      await page.getByRole("link", { name: "Explore the collection" }).click();
      await page.waitForURL("**/collection", { timeout: 65_000 });
      await page.goBack({ waitUntil: "domcontentloaded", timeout: 65_000 });
      assert.equal(new URL(page.url()).pathname, "/");
      result.checks.push("Native trace input, both sample modes, four collections, studio finish, Memory Lens, and Collection Back");
    }
  } catch (error) {
    result.error = error.message;
  } finally {
    process.stdout.write(`${result.name}: ${result.error ?? result.checks.join(", ")} (${result.frames.length} screenshots)\n`);
  }
}

async function captureFlagshipV3(page, width, height) {
  const result = { name: `v3-${width}x${height}`, frames: [], errors: [], checks: [], failedResponses: [] };
  results.push(result);
  page.on("pageerror", (error) => result.errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydration|hydrated/i.test(message.text())) result.errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) result.failedResponses.push([new URL(response.url()).pathname, response.status()]);
  });
  const file = (name) => `${width}x${height}-${name}.png`;
  async function frame(name) {
    await page.screenshot({ path: join(output, file(name)), caret: "initial" });
    result.frames.push(file(name));
  }
  const chapter = page.locator("#capabilities");
  const match = page.locator("[data-flagship-hero]");
  const open = page.getByRole("button", { name: "Open menu" });
  const detailed = width === 1440 && height === 900 || width === 390;
  try {
    const response = await page.goto(base.href, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200);
    const portrait = page.locator("[data-hero-object] img");
    if (detailed) await frame("first");
    await portrait.evaluate((image) => image.decode());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(850);
    await frame("hero-flat");
    result.vitals = await page.evaluate(() => window.renaissanceVitals);
    result.geometry = await page.evaluate(() => {
      const title = document.querySelector("#luminous-title");
      const accent = title.querySelector("em");
      const copy = title.nextElementSibling;
      const action = copy.nextElementSibling;
      const brand = document.querySelector("[data-nav-brand] [data-brand-layout]");
      const section = title.closest("section");
      return {
        heroHeight: section.offsetHeight,
        portrait: document.querySelector("[data-hero-object] img").currentSrc,
        title: [getComputedStyle(title).fontFamily, getComputedStyle(title).fontSize, getComputedStyle(title).fontWeight, getComputedStyle(title).lineHeight],
        accent: [getComputedStyle(accent).fontFamily, getComputedStyle(accent).lineHeight],
        copyGap: copy.getBoundingClientRect().top - title.getBoundingClientRect().bottom,
        cta: action.getBoundingClientRect().toJSON(),
        logo: brand.getBoundingClientRect().toJSON(),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert.equal(result.geometry.overflow, 0);
    assert(result.geometry.cta.bottom <= height);
    assert(result.geometry.logo.width >= 40);

    if (detailed) {
      await match.locator("[data-macro-photo] img").waitFor({ state: "attached" });
      const span = await match.evaluate((section, desktop) => {
        const stage = section.querySelector("[data-hero-stage]");
        return desktop ? section.offsetHeight - stage.offsetHeight + Math.min(265, innerHeight * .3) : stage.offsetHeight * .69;
      }, width >= 901);
      for (const step of width === 390 ? [45, 70, 90] : [20, 45, 75, 90]) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), Math.round(span * step / 100));
        await page.waitForTimeout(180);
        await frame(`match-${step}`);
      }
      assert(Number(await match.locator("[data-match-mark]").evaluate((node) => getComputedStyle(node).opacity)) > .5);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => getComputedStyle(document.querySelector("[data-hero-macro]")).visibility === "hidden");
      await page.evaluate((top) => window.scrollTo(0, top), Math.round(span * .5));
      await page.waitForTimeout(700);
      await frame("navbar-compact");
      await open.click();
      await page.getByRole("navigation", { name: "Store menu" }).waitFor();
      await page.waitForTimeout(1060);
      await frame("menu-open");
      await page.keyboard.press("Escape");
      assert(await open.evaluate((node) => node === document.activeElement));
      await page.waitForFunction(() => document.querySelector("[data-luminous]").dataset.navState === "compact");
      await page.evaluate(() => window.scrollTo(0, 0));
      const jump = page.getByRole("link", { name: "Discover the engraving", exact: true });
      if (width === 390) await jump.tap();
      else await jump.click();
      await page.waitForURL("**/#capabilities");
      await page.waitForFunction(() => Math.abs(document.querySelector("#capabilities").getBoundingClientRect().top - 84) < 8);
      await frame("trace-entry");
      const slider = chapter.getByRole("slider", { name: "Engraving reveal" });
      await slider.focus();
      await slider.press("Home");
      assert.equal(await slider.inputValue(), "0");
      await slider.press("End");
      assert.equal(await slider.inputValue(), "100");
      await page.reload();
      await page.waitForFunction(() => Math.abs(document.querySelector("#capabilities").getBoundingClientRect().top - 84) < 8);
      result.checks.push("Scrub forward and back, menu and Escape, native Trace range, anchor reload");
      await page.locator("#contact").evaluate((node) => node.scrollIntoView({ behavior: "instant" }));
      await page.waitForTimeout(450);
      await frame("footer-brand");
    }
  } catch (error) {
    result.error = error.message;
  }
  process.stdout.write(`${result.name}: ${result.error ?? result.checks.join(", ")} (${result.frames.length} screenshots)\n`);
}

async function captureFlagshipV4(page, width, height) {
  const result = { name: `v4-${width}x${height}`, frames: [], checks: [], errors: [], progress: [] };
  results.push(result);
  page.on("pageerror", (error) => result.errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat/i.test(message.text())) result.errors.push(message.text());
  });
  const hero = page.locator("[data-flagship-hero]");
  const chapter = page.locator("#capabilities");
  const full = width === 390 || width === 1440 && height === 900;
  async function frame(name) {
    const file = `${width}x${height}-${name}.png`;
    await page.screenshot({ path: join(output, file), caret: "initial" });
    result.frames.push(file);
  }
  async function radius(expected) {
    await page.waitForFunction((value) => {
      const shell = document.querySelector("[data-luminous]");
      return shell.style.borderTopLeftRadius !== "" && parseFloat(getComputedStyle(shell).borderTopLeftRadius) === value;
    }, expected);
  }
  try {
    const response = await page.goto(base.href, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200);
    const photo = hero.locator("[data-hero-object] img");
    await photo.evaluate((image) => image.decode());
    await page.evaluate(() => document.fonts.ready);
    await radius(0);
    await page.waitForTimeout(680);
    result.vitals = await page.evaluate(() => window.renaissanceVitals);
    result.overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(result.overflow, 0);
    assert((await hero.getByRole("link", { name: "Explore the collection" }).boundingBox()).y < height - 48);
    await frame("silk-00");

    if (full) {
      const layout = await hero.evaluate((el) => ({ height: el.offsetHeight, scrollHeight: document.documentElement.scrollHeight }));
      const distance = layout.height - height * (width >= 901 ? .22 : .34);
      for (let progress = 10; progress <= 100; progress += 10) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.round(distance * progress / 100));
        await page.waitForTimeout(170);
        result.progress.push(await page.evaluate((percent) => {
          const stage = document.querySelector("[data-hero-stage]");
          return {
            percent,
            scroll: window.scrollY,
            heroHeight: stage.parentElement.offsetHeight,
            traceHeading: document.querySelector("#engraving-title").getBoundingClientRect().top,
            tracePlate: document.querySelector("[data-trace-stage]").getBoundingClientRect().top,
          };
        }, progress));
        await frame(`silk-${progress}`);
      }
      assert(result.progress.every((step) => step.heroHeight === layout.height));
      assert(result.progress.at(-1).traceHeading < height && result.progress.at(-1).tracePlate < height);
      await radius(32);
      await frame("navbar-compact");
      const open = page.getByRole("button", { name: "Open menu" });
      await open.click();
      await radius(24);
      await page.waitForTimeout(1000);
      await frame("navbar-expanded");
      await page.keyboard.press("Escape");
      await radius(32);
      assert(await open.evaluate((el) => el === document.activeElement));
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await radius(0);
      result.checks.push("Stable hero height, both incoming elements, flat 0 → compact 32 → expanded 24 → compact 32 → flat 0");

      const jump = hero.getByRole("link", { name: "Discover the engraving" });
      if (width === 390) await jump.tap();
      else await jump.click();
      await page.waitForURL("**/#capabilities");
      await page.waitForFunction(() => Math.abs(document.querySelector("#capabilities").getBoundingClientRect().top - 84) < 8);
      await frame("trace-entry");
      await page.reload();
      await page.waitForFunction(() => Math.abs(document.querySelector("#capabilities").getBoundingClientRect().top - 84) < 8);
      const slider = chapter.getByRole("slider", { name: "Engraving reveal" });
      await slider.focus();
      await slider.press("Home");
      assert.equal(await slider.inputValue(), "0");
      await slider.press("End");
      assert.equal(await slider.inputValue(), "100");
      result.checks.push("Native anchor reload and untouched keyboard engraving controls");
    }
  } catch (error) {
    result.error = error.message;
  }
  process.stdout.write(`${result.name}: ${result.error ?? result.checks.join(", ")} (${result.frames.length} screenshots)\n`);
}

async function recordFlagshipV4() {
  const result = { name: "v4-continuous-scroll", errors: [], checks: [] };
  results.push(result);
  const viewport = { width: 1440, height: 900 };
  const context = await browser.newContext({ viewport, recordVideo: { dir: output, size: viewport } });
  const page = await context.newPage();
  try {
    await page.goto(base.href);
    await page.locator("[data-hero-object] img").evaluate((image) => image.decode());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(760);
    const devtools = await context.newCDPSession(page);
    await devtools.send("Performance.enable");
    const metrics = async () => (await devtools.send("Performance.getMetrics")).metrics.filter((metric) =>
      ["LayoutCount", "RecalcStyleCount", "ScriptDuration"].includes(metric.name));
    result.before = await metrics();
    result.intervals = await page.evaluate(async () => {
      const interval = [];
      const end = document.querySelector("#capabilities").offsetTop - 84;
      function travel(from, to, duration) {
        return new Promise((resolve) => {
          let last = performance.now();
          const start = last;
          function tick(now) {
            interval.push(now - last);
            last = now;
            const progress = Math.min(1, (now - start) / duration);
            window.scrollTo({ top: Math.round(from + (to - from) * progress), behavior: "instant" });
            if (progress < 1) requestAnimationFrame(tick);
            else resolve();
          }
          requestAnimationFrame(tick);
        });
      }
      await travel(0, end * .52, 2600);
      await new Promise((resolve) => setTimeout(resolve, 630));
      await travel(end * .52, end, 2400);
      await new Promise((resolve) => setTimeout(resolve, 780));
      await travel(end, 0, 1100);
      return interval;
    });
    result.after = await metrics();
    await devtools.detach();
    await page.waitForTimeout(730);
    const video = await page.video().path();
    await context.close();
    await rename(video, join(output, "silk-reveal-scroll.webm"));
    result.recording = "silk-reveal-scroll.webm";
    result.checks.push("Continuous forward and reverse browser recording with middle and chapter holds");
  } catch (error) {
    result.error = error.message;
  } finally {
    await context.close();
  }
}

async function verifyV2Fallbacks() {
  const result = { name: "v2-fallbacks", checks: [], errors: [], frames: [] };
  results.push(result);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  try {
    const page = await context.newPage();
    await page.route("**/v2-signet.webp", (route) => route.abort());
    await page.route((url) => url.searchParams.get("url") === "/showcase/v2-blank-signet.webp", (route) => route.abort());
    await page.goto(base.href, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelector("[data-hero-object] img")?.currentSrc.endsWith("/luminous-signet.webp"));
    result.checks.push("Eager hero image failure uses the photographic fallback");
    const scrollTransform = () => document.querySelector("[data-hero-object]")?.parentElement?.style.transform;
    await page.evaluate(() => window.scrollTo(0, 320));
    await page.waitForFunction(scrollTransform);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => !document.querySelector("[data-hero-object]")?.parentElement?.style.transform);
    await page.locator("#capabilities").evaluate((node) => node.scrollIntoView({ behavior: "instant" }));
    await page.getByText("The metal preview is unavailable.", { exact: false }).waitFor();
    assert(await page.getByRole("slider", { name: "Engraving reveal" }).isDisabled());
    result.checks.push("Hero fallback, unavailable engraving plate, and live reduced-motion cleanup");

    const slowAsset = "**/v2-roseraie.webp";
    await page.route(slowAsset, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1100));
      await route.abort();
    });
    await page.getByRole("button", { name: "Roseraie" }).click();
    assert(await page.getByRole("link", { name: "Explore Aurelia" }).isVisible());
    await page.getByText("That image couldn’t load.", { exact: false }).waitFor();
    assert(await page.getByRole("img", { name: "Illustrative ring for Aurelia" }).isVisible());
    await page.unroute(slowAsset);
    await page.getByRole("button", { name: "Roseraie" }).click();
    await page.getByRole("link", { name: "Explore Roseraie" }).waitFor();
    result.checks.push("Slow/failed collection image preserves the current plate and supports retry");

    await page.goto(new URL("#journey", base).href);
    await page.reload();
    await page.waitForFunction(() => {
      const heading = document.querySelector("#journey").getBoundingClientRect().top;
      return heading >= 60 && heading < 150;
    });
    await page.getByRole("link", { name: "Explore the collection" }).click();
    await page.waitForURL("**/collection");
    await page.goBack();
    await page.waitForURL("**/#journey");
    await page.goForward();
    await page.waitForURL("**/collection");
    result.checks.push("Anchor reload and browser Back/Forward");
  } catch (error) {
    result.error = error.message;
  } finally {
    await context.close();
  }
  const noScript = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  try {
    const page = await noScript.newPage();
    await page.goto(base.href);
    assert(await page.getByRole("heading", { level: 1 }).isVisible());
    assert(await page.getByRole("link", { name: "Explore the collection" }).isVisible());
    assert(await page.locator("[data-hero-object] img").evaluate((image) => image.complete && image.naturalWidth > 0));
    assert.equal(await page.locator("main canvas").count(), 0);
    result.checks.push("Static hero and collection link with JavaScript disabled, zero homepage canvases");
  } catch (error) {
    result.errors.push(error.message);
  } finally {
    await noScript.close();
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
    if (profile === "flagship-v7") {
      results.push(await captureCurtain(page, { width, height }, base, output, "v7"));
      await page.close();
      results.push(await captureAssembly(await context.newPage(), { width, height }, base, output));
    } else if (profile === "flagship-v5" || profile === "flagship-v6") {
      results.push(await captureCurtain(page, { width, height }, base, output, profile.slice(-2)));
    } else if (profile === "flagship-v4") {
      await captureFlagshipV4(page, width, height);
    } else if (profile === "flagship-v3") {
      await captureFlagshipV3(page, width, height);
    } else if (profile === "flagship-v2") {
      await captureFlagshipV2(page, width, height);
    } else if (profile === "baseline") {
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
  if (profile === "flagship-v2") await verifyV2Fallbacks();
  if (profile === "flagship-v4") await recordFlagshipV4();
  if (profile === "flagship-v7") {
    const desktop = { width: 1440, height: 900 };
    for (const mode of ["slow", "reverse", "fast", "wheel", "trackpad"]) results.push(await recordAssembly(browser, desktop, base, output, mode));
    results.push(await recordAssembly(browser, { width: 390, height: 844 }, base, output, "touch"));
  }
  if (profile === "flagship-v6") {
    results.push(await verifyCurtainHandoff(browser, base, output));
    const desktop = { width: 1440, height: 900 };
    for (const fast of [false, true]) results.push(await recordCurtain(browser, desktop, base, output, fast, { version: "v6" }));
    for (const input of ["wheel", "trackpad"]) results.push(await recordCurtain(browser, desktop, base, output, false, { version: "v6", input }));
    results.push(await recordCurtain(browser, { width: 390, height: 844 }, base, output, false, { version: "v6", input: "touch" }));
  }
  if (profile === "flagship-v5") {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      for (const fast of [false, true]) results.push(await recordCurtain(browser, viewport, base, output, fast));
    }
  }
} finally {
  await browser.close();
  const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  await writeFile(join(output, "manifest.json"), JSON.stringify({ base: base.origin, profile, head, browser: "Edge, unthrottled", results }, null, 2));
}

if (results.some(({ error, errors, overflow }) =>
  error || errors?.length || (profile !== "baseline" && overflow > 0))) {
  process.exitCode = 1;
}
