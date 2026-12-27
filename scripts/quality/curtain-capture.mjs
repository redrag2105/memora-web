import assert from "node:assert/strict";
import { rename } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const stops = [0, 10, 15, 20, 30, 35, 40, 50, 60, 70, 75, 80, 90, 100];
const heroSelector = "[data-flagship-hero]";
const sceneSelector = "[data-curtain-scene]";
const traceSelector = "[data-curtain-incoming]";

async function pixels(image) {
  return sharp(image).resize({ width: 192 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
}

function uncovered(frame, hero, trace, viewport, region) {
  const { width, height, channels } = frame.info;
  // Exclude the fixed navigation, whose state changes during the scroll.
  const x1 = region ? Math.floor(region.left * width / viewport.width) : 0;
  const x2 = region ? Math.min(width, Math.ceil(region.right * width / viewport.width)) : width;
  const y1 = Math.max(Math.ceil(100 * height / viewport.height), region ? Math.floor(region.top * height / viewport.height) : 0);
  const y2 = region ? Math.min(height, Math.ceil(region.bottom * height / viewport.height)) : height;
  let identified = 0;
  let tracePixels = 0;
  for (let y = y1; y < y2; y++) {
    for (let x = x1; x < x2; x++) {
      const at = (y * width + x) * channels;
      let delta = 0;
      let a = 0;
      let b = 0;
      for (let c = 0; c < 3; c++) {
        delta += Math.abs(hero.data[at + c] - trace.data[at + c]);
        a += Math.abs(hero.data[at + c] - frame.data[at + c]);
        b += Math.abs(trace.data[at + c] - frame.data[at + c]);
      }
      if (delta > 52) {
        identified++;
        if (b <= 18 && a - b > 12) tracePixels++;
      }
    }
  }
  assert(identified > 50, "Enough contrasting pixels to distinguish both scene layers");
  return Number((tracePixels / identified).toFixed(3));
}

export async function captureCurtain(page, viewport, base, output, version = "v5") {
  const { width, height } = viewport;
  const name = `${width}x${height}`;
  const result = { name: version + "-" + name, frames: [], errors: [], checks: [], geometry: [] };
  const assembly = version === "v7" || version === "v8";
  const detailed = name === "1440x900" || name === "390x844" || (version !== "v5" && name === "1920x1080");
  const points = version !== "v5" ? Array.from({ length: 21 }, (_, index) => index * 5) : stops;
  const hero = page.locator(heroSelector);
  const trace = page.locator(traceSelector);
  const scene = page.locator(sceneSelector);
  page.on("pageerror", (error) => result.errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat/i.test(message.text())) result.errors.push(message.text());
  });
  async function frame(label) {
    const file = `${name}-${label}.png`;
    const image = await page.screenshot({ path: join(output, file), caret: "initial" });
    result.frames.push(file);
    return image;
  }
  try {
    assert.equal((await page.goto(base.href, { waitUntil: "domcontentloaded" })).status(), 200);
    await hero.locator("[data-hero-object] img").evaluate((image) => image.decode());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(980);
    if (assembly && detailed) await page.locator(sceneSelector + "[data-curtain-active]").waitFor({ state: "attached", timeout: 18000 });
    result.vitals = await page.evaluate(() => window.renaissanceVitals);
    result.overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(result.overflow, 0);
    const cta = hero.getByRole("link", { name: "Explore the collection" });
    assert(await cta.isVisible());
    const action = await cta.boundingBox();
    assert(action.y + action.height <= height + 2);
    result.active = (await scene.getAttribute("data-curtain-active")) !== null;
    if (!detailed) {
      if (version !== "v5" && name === "375x667") {
        assert.equal(result.active, false);
        const distance = await page.locator("#capabilities").evaluate((node) => node.getBoundingClientRect().top + scrollY - 84);
        for (const progress of points) {
          await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), distance * progress / 100);
          await page.waitForTimeout(125);
          await frame("fallback-" + String(progress).padStart(2, "0"));
        }
        result.checks.push("Native scroll on the short mobile viewport");
      } else await frame("start");
      return result;
    }

    assert(result.active);
    assert(await trace.evaluate((node) => node.inert));
    const travel = await page.locator("#capabilities").evaluate((node) => node.offsetTop - parseFloat(getComputedStyle(node).scrollMarginTop));
    assert(travel >= height * (assembly ? .60 : .46) && travel <= height * (assembly ? .91 : .8));
    let plate;
    if (assembly) {
      await page.evaluate(() => document.querySelector("#capabilities").scrollIntoView({ behavior: "instant" }));
      await trace.locator("canvas").waitFor({ state: "attached", timeout: 34000 });
      await page.locator("[data-assembly-live=true]").waitFor({ state: "attached" });
      assert.equal(await trace.locator("canvas").count(), 1);
      plate = { left: width * .24, right: width * .76, top: height * .33, bottom: height * .74 };
    } else {
      assert.equal(await page.locator("[data-trace-stage]").count(), 1);
      await trace.locator("[data-trace-stage] img").evaluate((image) => image.decode());
      plate = await trace.locator("[data-trace-stage]").evaluate((el) => el.getBoundingClientRect().toJSON());
    }
    const frames = { forward: [], reverse: [] };

    for (const [direction, positions] of [["forward", points], ["reverse", [...points].reverse()]]) {
      for (const progress of positions) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.ceil(travel * progress / 100));
        await page.waitForFunction((expected) => {
          const scene = document.querySelector("[data-curtain-scene]");
          if (expected === 0) return scene?.dataset.curtainState === "covered";
          if (expected === 100) return scene?.dataset.curtainState === "revealed";
          return Math.abs(Number(scene?.style.getPropertyValue("--curtain-progress")) - expected / 100) < .004;
        }, progress);
        await page.waitForTimeout(75);
        const pose = await scene.evaluate((el) => {
          const hero = el.querySelector("[data-flagship-hero]");
          const incoming = el.querySelector("[data-curtain-incoming]");
          return {
            stageHeight: hero.offsetHeight,
            traceTop: incoming.getBoundingClientRect().top,
            sceneHeight: el.offsetHeight,
            clipped: hero.hasAttribute("data-curtain-removed"),
            mask: el.querySelector("[data-curtain-path]").getAttribute("d"),
            handoff: el.getAttribute("data-curtain-state"),
            assembly: incoming.getAttribute("data-assembly-progress"),
          };
        });
        result.geometry.push({ direction, progress, ...pose });
        frames[direction][progress] = await pixels(await frame(`${direction}-${String(progress).padStart(2, "0")}`));
      }
    }

    const first = result.geometry[0];
    assert(result.geometry.every((pose) => pose.sceneHeight === first.sceneHeight && pose.stageHeight === first.stageHeight));
    assert(result.geometry.every((pose) => Math.abs(pose.traceTop - first.traceTop) < 2));
    assert(new Set(result.geometry.map((pose) => pose.mask)).size >= 11);
    assert(result.geometry.filter((pose) => pose.progress === 100).every((pose) => pose.clipped));
    if (version !== "v5") {
      assert(result.geometry.filter(({ progress }) => progress === 0).every(({ handoff }) => handoff === "covered"));
      assert(result.geometry.filter(({ progress }) => progress === 100).every(({ handoff }) => handoff === "revealed"));
      assert(result.geometry.filter(({ progress }) => progress === 50).every(({ handoff }) => handoff === "revealing"));
    }
    if (assembly) assert(result.geometry.every((pose) => Number(pose.assembly) === 0), "Ownership stays with the curtain");
    const [start, end] = [frames.forward[0], frames.forward[100]];
    result.pixelEvidence = points.map((progress) => ({
      progress,
      forward: uncovered(frames.forward[progress], start, end, viewport),
      reverse: uncovered(frames.reverse[progress], start, end, viewport),
      tracePlate: uncovered(frames.forward[progress], start, end, viewport, plate),
    }));
    const evidence = (progress) => result.pixelEvidence.find((sample) => sample.progress === progress);
    assert(evidence(15).forward < .28 && (assembly || evidence(15).forward > .06), "The underlying scene follows the anticipation beat");
    assert(evidence(35).forward > .17 && (assembly || evidence(35).tracePlate > .06), "The stage begins exposing product pixels");
    assert(evidence(50).forward > .34 && evidence(50).forward < .70, "Near half the viewport is on the incoming layer at midpoint");
    assert(evidence(75).forward > .66 && evidence(75).tracePlate > .6);
    assert(result.pixelEvidence[0].reverse < .04);
    assert(result.pixelEvidence.every(({ forward, reverse }) => Math.abs(forward - reverse) < .055));
    assert(await trace.evaluate((node) => node.inert));
    assert(await cta.isVisible());
    result.checks.push("Physical overlap, pixel-confirmed uncovering and reverse reconstruction");

    const chapterLink = hero.getByRole("link", { name: version !== "v5" ? "Discover how it’s made" : "Discover the engraving" });
    await chapterLink.click();
    await page.waitForURL("**/#capabilities");
    await page.waitForFunction(() => document.querySelector("[data-flagship-hero]").hasAttribute("data-curtain-removed"));
    if (assembly) {
      assert.equal(await trace.evaluate((node) => node.inert), false);
      assert.equal(Number(await trace.getAttribute("data-assembly-progress")), 0);
      await page.reload();
      await page.waitForFunction(() => location.hash === "#capabilities" &&
        Math.abs(document.querySelector("#capabilities").getBoundingClientRect().top - 84) < 7);
      result.checks.push("Chapter deep link restores the initial pose");
      return result;
    }
    const range = trace.getByRole("slider", { name: "Engraving reveal" });
    await range.click();
    await range.press("End");
    assert.equal(await range.inputValue(), "100");
    await trace.getByText("SoundWave", { exact: true }).click();
    assert(await trace.getByRole("radio", { name: "SoundWave" }).isChecked());
    await frame("trace-interactive");

    await page.reload();
    await page.waitForFunction(() => {
      const section = document.querySelector("[data-curtain-incoming]");
      return !document.querySelector("[data-curtain-scene]").hasAttribute("data-curtain-active")
        && !section.inert && Math.abs(section.getBoundingClientRect().top - 84) < 7;
    });
    result.checks.push("Chapter link resolves the live controls, reload opens the real chapter in normal flow");
  } catch (error) {
    result.error = error.message;
  } finally {
    process.stdout.write(`${result.name}: ${result.error ?? result.checks.join(", ")} (${result.frames.length} screenshots)\n`);
  }
  return result;
}

export async function verifyCurtainHandoff(browser, base, output) {
  const viewport = { width: 1440, height: 900 };
  const result = { name: "v6-handoff", errors: [], checks: [], navbar: [] };
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const active = page.locator(sceneSelector + "[data-curtain-active]");
  const trace = page.locator(traceSelector);
  const nav = page.locator("[data-luminous][data-nav-state]");
  const move = (top) => page.evaluate((value) => scrollTo({ top: value, behavior: "instant" }), top);
  const curtainEnd = () => page.locator("#capabilities").evaluate((node) => node.offsetTop - 84);
  const readRadius = async (state, radius) => {
    await page.waitForFunction(([expected, corners]) => {
      const node = document.querySelector("[data-luminous][data-nav-state]");
      return node?.getAttribute("data-nav-state") === expected &&
        Math.abs(parseFloat(getComputedStyle(node).borderTopLeftRadius) - corners) < .75;
    }, [state, radius]);
    result.navbar.push({ state, radius: await nav.evaluate((node) => getComputedStyle(node).borderTopLeftRadius) });
  };
  try {
    await page.goto(base.href);
    await active.waitFor({ state: "attached" });
    await readRadius("flat", 0);
    await move(210);
    await readRadius("compact", 32);
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await readRadius("open", 24);
    await page.keyboard.press("Escape");
    await readRadius("compact", 32);
    await page.locator("[data-nav-brand] a, a[data-nav-brand]").first().click();
    await page.waitForFunction(() => scrollY < 4);
    await readRadius("flat", 0);
    result.checks.push("Navbar radii and logo return");

    await move(150);
    await page.evaluate(() => { location.hash = "capabilities"; });
    await page.waitForFunction(() => document.querySelector("[data-curtain-state]")?.dataset.curtainState === "revealed");
    assert.equal(await trace.evaluate((node) => node.inert), false);
    await page.evaluate(() => { location.hash = "showroom"; });
    await page.waitForFunction(() => Math.abs(document.querySelector("#showroom").getBoundingClientRect().top - 84) < 5);
    await page.goBack();
    await page.waitForURL("**/#capabilities");
    await page.goForward();
    await page.waitForURL("**/#showroom");
    await page.goto(new URL("#capabilities", base).href);
    await page.reload();
    await active.waitFor({ state: "detached" });
    assert.equal(await trace.evaluate((node) => node.inert), false);
    result.checks.push("Mid-lift hash, Showroom, history and direct Trace reload");

    await page.goto(base.href);
    await page.reload();
    await active.waitFor({ state: "attached" });
    await page.setViewportSize({ width: 390, height: 844 });
    await move(Math.round(await curtainEnd() * .52));
    await page.waitForFunction(() => document.querySelector("[data-curtain-state]")?.dataset.curtainState === "revealing");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await active.waitFor({ state: "detached" });
    assert.equal(await trace.evaluate((node) => node.inert), false);
    result.checks.push("Responsive midpoint and live reduced-motion reset");

    await page.setViewportSize(viewport);
    await move(0);
    await trace.evaluate((fixture) => {
      fixture.removeAttribute("class");
      fixture.removeAttribute("aria-labelledby");
      fixture.setAttribute("aria-label", "Generic product chapter");
      fixture.dataset.curtainReadiness = "pending";
      fixture.style.cssText = "grid-area:trace;background:#f8f6f1;color:#142b40;min-height:600px;display:grid;place-items:center";
      const caption = document.createElement("p");
      caption.textContent = "Generic product poster";
      fixture.replaceChildren(caption);
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForTimeout(180);
    assert.equal(await active.count(), 0);
    assert.equal(await trace.evaluate((node) => node.inert), false);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await trace.evaluate((node) => {
      node.dataset.curtainReadiness = "poster";
      node.style.removeProperty("grid-area");
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await active.waitFor({ state: "attached" });
    const travel = await curtainEnd();
    await move(Math.ceil(travel * .5));
    await page.waitForFunction(() => document.querySelector("[data-curtain-state]")?.dataset.curtainState === "revealing");
    assert.equal(await trace.locator("input, [data-trace-controls], h2").count(), 0);
    assert.equal(await trace.evaluate((node) => node.inert), true);
    await page.screenshot({ path: join(output, "porcelain-fixture-midpoint.png") });
    await move(Math.ceil(travel));
    await page.waitForFunction(() => document.querySelector("[data-curtain-state]")?.dataset.curtainState === "revealed");
    assert.equal(await trace.evaluate((node) => node.inert), false);
    await move(0);
    await page.waitForFunction(() => document.querySelector("[data-curtain-state]")?.dataset.curtainState === "covered");
    assert.equal(await trace.evaluate((node) => node.inert), true);
    result.checks.push("Pending normal flow, generic Porcelain poster, no Trace internals, reversible focus gate");
  } catch (error) {
    result.error = error.message;
  } finally {
    await context.close();
  }
  return result;
}

export async function recordCurtain(browser, viewport, base, output, fast, { version = "v5", input } = {}) {
  const name = `${viewport.width}x${viewport.height}-${input ?? (fast ? "fast" : "slow")}`;
  const result = { name: `${version}-video-${name}`, errors: [] };
  const context = await browser.newContext({ viewport, hasTouch: input === "touch", recordVideo: { dir: output, size: viewport } });
  const page = await context.newPage();
  try {
    await page.goto(base.href);
    await page.locator(`${sceneSelector}[data-curtain-active]`).waitFor({ state: "attached" });
    await page.locator(`${heroSelector} img`).evaluate((image) => image.decode());
    await page.waitForTimeout(1000);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    if (input === "wheel" || input === "trackpad") {
      await page.mouse.move(viewport.width * .72, viewport.height * .53);
      const delta = input === "wheel" ? 92 : 16;
      const steps = Math.ceil(viewport.height * .66 / delta);
      for (let step = 0; step < steps; step += 1) {
        await page.mouse.wheel(0, delta);
        await page.waitForTimeout(input === "wheel" ? 220 : 36);
      }
      await page.waitForTimeout(550);
      for (let step = 0; step < steps; step += 1) {
        await page.mouse.wheel(0, -delta);
        await page.waitForTimeout(input === "wheel" ? 170 : 32);
      }
    } else if (input === "touch") {
      const x = Math.round(viewport.width * .78);
      const gesture = async (from, to) => {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
        for (let step = 1; step <= 14; step += 1) {
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: Math.round(from + (to - from) * step / 14) }] });
          await page.waitForTimeout(30);
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForTimeout(500);
      };
      await gesture(680, 180);
      await gesture(180, 750);
    } else result.timing = await page.evaluate(async (fast) => {
      const scene = document.querySelector("[data-curtain-scene]");
      const anchor = scene.querySelector("#capabilities");
      const end = anchor.offsetTop - parseFloat(getComputedStyle(anchor).scrollMarginTop);
      const intervals = [];
      const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const travel = (from, to, duration) => new Promise((resolve) => {
        let start;
        let last;
        function tick(now) {
          start ??= now;
          if (last !== undefined) intervals.push(now - last);
          last = now;
          const p = Math.min(1, (now - start) / duration);
          window.scrollTo({ top: Math.ceil(from + (to - from) * p), behavior: "instant" });
          if (p < 1) requestAnimationFrame(tick);
          else resolve();
        }
        requestAnimationFrame(tick);
      });
      if (fast) {
        await travel(0, end + 130, 220);
        await pause(700);
        await travel(end + 130, 0, 225);
      } else {
        await travel(0, end * .5, 2100);
        await pause(680);
        await travel(end * .5, end, 2000);
        await pause(920);
        await travel(end, 0, 3150);
      }
      return intervals;
    }, fast);
    result.metrics = (await cdp.send("Performance.getMetrics")).metrics.filter(({ name }) =>
      ["LayoutCount", "RecalcStyleCount", "ScriptDuration"].includes(name));
    await cdp.detach();
    await page.waitForTimeout(690);
    const raw = await page.video().path();
    await context.close();
    result.file = `curtain-${name}.webm`;
    await rename(raw, join(output, result.file));
  } catch (error) {
    result.error = error.message;
  } finally {
    await context.close();
  }
  return result;
}
