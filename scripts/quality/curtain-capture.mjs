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

export async function captureCurtain(page, viewport, base, output) {
  const { width, height } = viewport;
  const name = `${width}x${height}`;
  const result = { name: `v5-${name}`, frames: [], errors: [], checks: [], geometry: [] };
  const detailed = name === "1440x900" || name === "390x844";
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
    result.vitals = await page.evaluate(() => window.renaissanceVitals);
    result.overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(result.overflow, 0);
    const cta = hero.getByRole("link", { name: "Explore the collection" });
    assert(await cta.isVisible());
    const action = await cta.boundingBox();
    assert(action.y + action.height <= height + 2);
    result.active = (await scene.getAttribute("data-curtain-active")) !== null;
    if (!detailed) {
      await frame("start");
      return result;
    }

    assert(result.active);
    assert.equal(await page.locator("[data-trace-stage]").count(), 1);
    assert(await trace.evaluate((node) => node.inert));
    await trace.locator("[data-trace-stage] img").evaluate((image) => image.decode());
    const travel = await scene.evaluate((el) => el.offsetHeight - el.querySelector("[data-flagship-hero]").offsetHeight);
    assert(travel >= height * .48 && travel <= height * .8);
    const plate = await trace.locator("[data-trace-stage]").evaluate((el) => el.getBoundingClientRect().toJSON());
    const frames = { forward: [], reverse: [] };

    for (const [direction, points] of [["forward", stops], ["reverse", [...stops].reverse()]]) {
      for (const progress of points) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.ceil(travel * progress / 100));
        await page.waitForTimeout(160);
        const pose = await scene.evaluate((el) => {
          const hero = el.querySelector("[data-flagship-hero]");
          const incoming = el.querySelector("[data-curtain-incoming]");
          return {
            stageHeight: hero.offsetHeight,
            traceTop: incoming.getBoundingClientRect().top,
            sceneHeight: el.offsetHeight,
            clipped: hero.hasAttribute("data-curtain-removed"),
            mask: el.querySelector("[data-curtain-path]").getAttribute("d"),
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
    const [start, end] = [frames.forward[0], frames.forward[100]];
    result.pixelEvidence = stops.map((progress) => ({
      progress,
      forward: uncovered(frames.forward[progress], start, end, viewport),
      reverse: uncovered(frames.reverse[progress], start, end, viewport),
      tracePlate: uncovered(frames.forward[progress], start, end, viewport, plate),
    }));
    const evidence = (progress) => result.pixelEvidence.find((sample) => sample.progress === progress);
    assert(evidence(15).forward > .06 && evidence(15).forward < .28, "The underlying scene begins opening on screen");
    assert(evidence(35).forward > .2 && evidence(35).tracePlate > .06, "Actual product stage pixels are exposed");
    assert(evidence(50).forward > .38 && evidence(50).forward < .64, "Near half the viewport is on the incoming layer at midpoint");
    assert(evidence(75).forward > .66 && evidence(75).tracePlate > .6);
    assert(result.pixelEvidence[0].reverse < .04);
    assert(result.pixelEvidence.every(({ forward, reverse }) => Math.abs(forward - reverse) < .055));
    assert(await trace.evaluate((node) => node.inert));
    assert(await cta.isVisible());
    result.checks.push("Physical overlap, pixel-confirmed uncovering and reverse reconstruction");

    const chapterLink = hero.getByRole("link", { name: "Discover the engraving" });
    await chapterLink.click();
    await page.waitForURL("**/#capabilities");
    await page.waitForFunction(() => document.querySelector("[data-flagship-hero]").hasAttribute("data-curtain-removed"));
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

export async function recordCurtain(browser, viewport, base, output, fast) {
  const name = `${viewport.width}x${viewport.height}-${fast ? "fast" : "slow"}`;
  const result = { name: `v5-video-${name}`, errors: [] };
  const context = await browser.newContext({ viewport, recordVideo: { dir: output, size: viewport } });
  const page = await context.newPage();
  try {
    await page.goto(base.href);
    await page.locator(`${sceneSelector}[data-curtain-active]`).waitFor({ state: "attached" });
    await page.locator(`${heroSelector} img`).evaluate((image) => image.decode());
    await page.waitForTimeout(1000);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    result.timing = await page.evaluate(async (fast) => {
      const scene = document.querySelector("[data-curtain-scene]");
      const end = scene.offsetHeight - scene.querySelector("[data-flagship-hero]").offsetHeight;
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
