import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const origin = new URL(process.argv[2] ?? "http://localhost:5176");
assert(["localhost", "127.0.0.1"].includes(origin.hostname), "Use a local QA server");
const output = resolve(process.argv[3] ?? "coverage/renaissance/anthology/after");
const marks = [0, 10, 25, 50, 75, 90, 100];
const chapterIds = ["aurelia", "nocturne", "roseraie"];
const viewports = [[1440, 900], [1920, 1080], [1280, 720], [1024, 768], [320, 720], [375, 812],
  [390, 844], [430, 932], [768, 1024], [844, 390]];
const report = { origin: origin.origin, cases: [] };
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "chrome" });
await mkdir(output, { recursive: true });

function observeVitals() {
  window.anthologyVitals = { lcp: null, cls: 0, longTasks: [] };
  const handlers = {
    "largest-contentful-paint": (entry) => { window.anthologyVitals.lcp = Math.round(entry.startTime); },
    "layout-shift": (entry) => { if (!entry.hadRecentInput) window.anthologyVitals.cls += entry.value; },
    "longtask": (entry) => { window.anthologyVitals.longTasks.push(Math.round(entry.duration)); },
  };
  for (const [type, handler] of Object.entries(handlers)) {
    if (PerformanceObserver.supportedEntryTypes.includes(type)) {
      new PerformanceObserver((list) => list.getEntries().forEach(handler)).observe({ type, buffered: true });
    }
  }
}

async function open(page, path = "/collection") {
  const response = await page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded", timeout: 75_000 });
  assert.equal(response?.status(), 200);
  await page.locator("[data-cabinet-state=ready]").waitFor({ timeout: 40_000 });
  await page.evaluate(() => document.fonts.ready);
}

async function shot(page, name, fullPage = false) {
  const path = join(output, name + ".png");
  await page.screenshot({ path, fullPage, style: "nextjs-portal{display:none}" });
  return path;
}

async function caseFor(name, options, test) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const result = { name, errors: [], passed: false };
  report.cases.push(result);
  await page.addInitScript(observeVitals);
  page.on("pageerror", (error) => result.errors.push(error.message));
  try {
    await test(page, result);
    assert.deepEqual(result.errors, []);
    result.passed = true;
  } catch (error) {
    result.failure = error.message;
    process.exitCode = 1;
    await shot(page, name + "-failure").catch(() => undefined);
  } finally {
    await context.close();
    if (page.video()) {
      await page.video().saveAs(join(output, name + ".webm"));
      result.video = name + ".webm";
    }
    console.log(name, result.passed ? "passed" : result.failure);
    await writeFile(join(output, "browser.json"), JSON.stringify(report, null, 2));
  }
}

async function metrics(page) {
  return page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    mainCanvases: document.querySelectorAll("main canvas").length,
    scroll: window.memoraReadScroll?.(true),
    vitals: window.anthologyVitals,
    assets: performance.getEntriesByType("resource").filter(({ name }) => /\/showcase\/(?:gallery|cabinet|anthology)\//.test(name))
      .map(({ name, encodedBodySize }) => ({ asset: new URL(name).pathname, bytes: encodedBodySize })),
  }));
}

async function scrollToChapterFrame(page, id, position) {
  await page.evaluate(({ id, position }) => {
    const target = document.getElementById(id);
    window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - innerHeight * position, behavior: "instant" });
  }, { id, position });
  await page.waitForTimeout(350);
}

async function chapterLayout(chapter) {
  return chapter.evaluate((section) => {
    const fabric = section.querySelector("[data-anthology-fabric]").getBoundingClientRect();
    const textile = section.querySelector("[data-fabric-artwork]").getBoundingClientRect();
    const gallery = section.querySelector("[data-chapter-gallery]").getBoundingClientRect();
    const title = section.querySelector("h2").getBoundingClientRect();
    const previous = section.previousElementSibling;
    const previousContent = previous?.querySelectorAll("[data-chapter-gallery], h2, dl, a") ?? [];
    const previousBottom = Math.max(-Infinity, ...Array.from(previousContent, (item) => item.getBoundingClientRect().bottom));
    const boundary = section.getBoundingClientRect().top;
    return {
      imageSide: gallery.top > title.bottom ? "stacked" : gallery.left < title.left ? "left" : "right",
      beforeGap: previousContent.length ? Math.round(fabric.top - previousBottom) : null,
      afterGap: Math.round(Math.min(gallery.top, title.top) - fabric.bottom),
      crossesBoundary: fabric.top < boundary && fabric.bottom > boundary,
      fullWidth: fabric.left <= 0 && fabric.right >= innerWidth &&
        textile.left <= fabric.left && textile.right >= fabric.right,
    };
  });
}

async function transitionFrames(page, id, result) {
  const paths = [];
  const states = [];
  for (const mark of marks) {
    await scrollToChapterFrame(page, id, .91 - mark / 100 * .64);
    const layout = await chapterLayout(page.locator("#" + id));
    assert(layout.fullWidth && layout.crossesBoundary && layout.afterGap >= 0 && (layout.beforeGap ?? 0) >= 0);
    paths.push(await shot(page, `${id}-transition-${mark}`));
    states.push(await page.locator(`#${id}`).evaluate((chapter) => ({
      top: Math.round(chapter.getBoundingClientRect().top),
      transform: getComputedStyle(chapter.querySelector("[data-anthology-artwork]")).transform,
    })));
  }
  assert(states[0].top > states.at(-1).top, `${id} frame positions ${states.map(({ top }) => top).join(", ")}`);
  assert.notEqual(states[0].transform, states.at(-1).transform);
  await scrollToChapterFrame(page, id, .91);
  paths.push(await shot(page, `${id}-transition-reverse`));
  result[id] = states;
  const tiles = await Promise.all(paths.map(async (path, index) => ({
    input: await sharp(path).resize(320, 200, { fit: "contain", background: "#f8f6f1" }).png().toBuffer(),
    left: index % 4 * 320, top: Math.floor(index / 4) * 200,
  })));
  await sharp({ create: { width: 1280, height: 400, channels: 3, background: "#f8f6f1" } })
    .composite(tiles).png().toFile(join(output, id + "-contact-sheet.png"));
}

try {
  for (const [width, height] of process.argv.includes("--motion-only") ? [] : viewports) {
    await caseFor(`layout-${width}`, { viewport: { width, height }, reducedMotion: "reduce", hasTouch: width <= 768,
      isMobile: width < 500 }, async (page, result) => {
      await open(page);
      await page.waitForTimeout(360);
      assert.equal(await page.locator("main h1").count(), 1);
      const anchorLinks = await page.locator("[data-cabinet-state] li a").evaluateAll((links) => links.map((link) => link.hash));
      assert.deepEqual(anchorLinks, chapterIds.map((id) => "#" + id));
      await shot(page, `cabinet-${width}`);
      const targets = [];
      const chapters = [];
      for (const id of chapterIds) {
        await scrollToChapterFrame(page, id, .10);
        const chapter = page.locator("#" + id);
        assert.equal(await chapter.locator("figure").count(), 3);
        assert.equal(await chapter.getByRole("link").count(), 1);
        const layout = await chapterLayout(chapter);
        assert.equal(layout.imageSide, width < 768 ? "stacked" : id === "nocturne" ? "right" : "left");
        assert(layout.fullWidth && layout.crossesBoundary && layout.afterGap >= 0 && (layout.beforeGap ?? 0) >= 0);
        chapters.push({ id, ...layout });
        await chapter.locator("[data-anthology-fabric] img").evaluate((img) => img.decode());
        await chapter.locator("[data-anthology-frame=primary] img").evaluate((img) => img.decode());
        targets.push(await chapter.getByRole("link").evaluate((anchor) => ({
          href: anchor.getAttribute("href"), height: Math.round(anchor.getBoundingClientRect().height),
        })));
        if (width === 1440 || width === 390) await shot(page, `${id}-${width}`);
      }
      assert.deepEqual(targets.map(({ href }) => href), ["/collection/aurelia", "/collection/nocturne", "/collection/rose-memory"]);
      assert(targets.every(({ height }) => height >= 44));
      if (width === 1440 || width === 390) {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await shot(page, `anthology-full-${width}`, true);
      }
      result.targets = targets;
      result.chapters = chapters;
      result.metrics = await metrics(page);
      assert.equal(result.metrics.overflow, 0);
      assert.equal(result.metrics.mainCanvases, 0);
    });
  }

  await caseFor("desktop-relay", { viewport: { width: 1440, height: 900 },
    recordVideo: { dir: output, size: { width: 1440, height: 900 } } }, async (page, result) => {
    await open(page);
    await page.waitForTimeout(1000);
    await shot(page, "cabinet-settled");
    const first = page.getByRole("link", { name: "Aurelia", exact: true });
    await first.focus();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.hash), "#nocturne");
    await shot(page, "cabinet-keyboard");
    await page.keyboard.press("Enter");
    await page.waitForURL((url) => url.hash === "#nocturne");
    await page.waitForFunction(() => Math.abs(document.getElementById("nocturne").getBoundingClientRect().top - 75) < 6);
    assert.equal(await page.evaluate(() => document.activeElement.id), "nocturne");
    await page.goBack();
    await page.waitForURL((url) => !url.hash);
    await page.waitForFunction(() => window.scrollY < 15 && document.activeElement.id === "cabinet-anchor-nocturne");
    await page.waitForTimeout(120);

    for (const id of chapterIds) await transitionFrames(page, id, result);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.mouse.move(565, 525);
    const timing = page.evaluate(async () => {
      const frames = [];
      let prior = performance.now();
      const end = prior + 2100;
      await new Promise((resolve) => {
        function sample(time) {
          frames.push(time - prior);
          prior = time;
          if (time < end) requestAnimationFrame(sample);
          else resolve();
        }
        requestAnimationFrame(sample);
      });
      frames.shift();
      frames.sort((a, b) => a - b);
      return { samples: frames.length, medianMs: frames[Math.floor(frames.length * .5)], p95Ms: frames[Math.floor(frames.length * .95)] };
    });
    for (const delta of [22, 27, 39, 48, 76, 106, 122, 169, 207, 290, 880, -120, -750, -950]) {
      await page.mouse.wheel(0, delta);
      await page.waitForTimeout(112);
    }
    result.frameTiming = await timing;
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.waitForTimeout(420);
    assert.equal((await metrics(page)).overflow, 0);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("about:blank");
    await open(page, "/collection#roseraie");
    await page.waitForFunction(() => document.getElementById("roseraie").getBoundingClientRect().top < 160);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.getElementById("roseraie")?.getBoundingClientRect().top < 160);
    await page.getByRole("link", { name: "Explore Roseraie" }).click();
    await page.waitForURL("**/collection/rose-memory");
    await page.locator("[data-design-state=ready]").waitFor();
    const destination = await metrics(page);
    assert(!destination.scroll?.triggers?.some((id) => id?.startsWith("anthology-")));
    await page.goBack();
    await page.waitForURL((url) => url.hash === "#roseraie");
    await page.locator("#roseraie").waitFor();
    await page.goForward();
    await page.waitForURL("**/collection/rose-memory");
    await page.goBack();
    await page.locator("#roseraie").waitFor();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => [...document.querySelectorAll("[data-anthology-artwork]")].every((art) =>
      getComputedStyle(art).transform === "none"));
    result.resources = await metrics(page);
  });

  await caseFor("mobile-relay", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    recordVideo: { dir: output, size: { width: 390, height: 844 } } }, async (page) => {
    await open(page);
    await page.getByRole("link", { name: "Roseraie", exact: true }).tap();
    await page.waitForURL((url) => url.hash === "#roseraie");
    await page.waitForTimeout(510);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 170, y: 688 }] });
    for (const y of [630, 582, 535, 490, 448, 391, 330]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 170, y }] });
      await page.waitForTimeout(28);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(530);
    assert(await page.locator("#roseraie").evaluate((node) => node.getBoundingClientRect().top < 0));
    await shot(page, "mobile-ros-scroll");
  });

  await caseFor("degraded-media", { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }, async (page) => {
    await page.addInitScript(() => Object.defineProperty(window, "WebGL2RenderingContext", { value: undefined }));
    await page.route("**/aurelia-exhibition.webp", (route) => route.abort());
    await page.route("**/*.woff2", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 350));
      await route.continue();
    });
    await open(page, "/collection#aurelia");
    await page.locator("#aurelia [data-anthology-frame=primary] img[src*='/cabinet/']").waitFor();
    await shot(page, "campaign-fallback");
    await page.locator("#aurelia").getByRole("link").click();
    await page.waitForURL("**/collection/aurelia");
    await page.locator("[data-design-state=ready]").waitFor();
  });
} finally {
  await browser.close();
}
