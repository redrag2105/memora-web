import assert from "node:assert/strict";
import { join } from "node:path";
import { rename } from "node:fs/promises";
import { assemblyCues, assemblyScrollAt, sampleAssemblyPose } from "../../components/showcase/assembly/assembly-score.ts";

const chapter = "[data-curtain-incoming]";
const live = chapter + "[data-assembly-live=true]";
// Readable checkpoints follow the physical poses as scroll timing evolves.
const samples = [
  ["foundation", .048, "blank"],
  ["stone-standing", .176],
  ["stone-contact", assemblyCues["stone-seat"] + .002, "stone"],
  ["fingerprint-transfer", .411],
  ["fingerprint-macro", .458, "fingerprint"],
  ["soundwave-transfer", .55],
  ["soundwave-macro", .592, "soundwave"],
  ["finished-pair", .665, "finished-pair"],
  ["seated-ring", assemblyCues["ring-placement"] + .004],
  ["branded-box", assemblyCues["box-close"] + .004, "latch"],
  ["cargo-approach", .876],
  ["loaded-cargo", .901, "cargo"],
  ["departure", .94],
].map(([name, pose, note]) => [name, assemblyScrollAt(pose), note]).concat([["showroom", 1.075]]);

export function assemblyGeometry(page) {
  return page.evaluate(() => {
    const anchor = document.querySelector("#capabilities");
    const scene = anchor.parentElement;
    const chapter = scene.querySelector("[data-curtain-incoming]");
    const localStart = anchor.offsetTop - (scene.hasAttribute("data-curtain-active") ? parseFloat(getComputedStyle(anchor).scrollMarginTop) : 0);
    const start = scene.getBoundingClientRect().top + scrollY + localStart;
    const runway = scene.offsetHeight - chapter.offsetHeight - localStart;
    return { start, runway, travel: runway / .988 };
  });
}

async function seek(page, { start, travel }, progress) {
  await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), Math.round(start + travel * progress));
  await page.waitForFunction((value) => {
    const chapter = document.querySelector("[data-assembly-scroll]");
    return chapter && Math.abs(Number(chapter.dataset.assemblyScroll) - Math.min(value, 1)) < .0015;
  }, progress, { timeout: 12000 });
  await page.waitForTimeout(90);
}

async function read(page) {
  return page.locator(chapter).evaluate((node) => {
    const stage = node.querySelector("canvas");
    const active = node.querySelector("[data-assembly-annotation][data-active]");
    const inspection = stage?.dataset.assemblyInspection;
    return {
      progress: Number(node.dataset.assemblyProgress),
      note: active?.dataset.assemblyAnnotation,
      heading: getComputedStyle(node.querySelector("h2")).fontSize,
      noteAlpha: active && parseFloat(active.style.getPropertyValue("--note-amount")),
      noteMark: active && getComputedStyle(active, "::before").width,
      metrics: inspection && JSON.parse(inspection),
      showcase: document.querySelector("#showroom-title").getBoundingClientRect().top,
    };
  });
}

export async function captureAssembly(page, viewport, base, output) {
  const { width, height } = viewport;
  const result = { name: "v7-assembly-" + width + "x" + height, frames: [], checks: [], errors: [] };
  const capture = async (name) => {
    const file = width + "x" + height + "-" + name + ".png";
    await page.screenshot({ path: join(output, file) });
    result.frames.push(file);
  };
  try {
    await page.addInitScript(() => { window.memoraAssemblyInspect = true; });
    page.on("pageerror", (error) => result.errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && /hydrat/i.test(message.text())) result.errors.push(message.text());
    });
    const response = await page.goto(base.href);
    assert.equal(response.status(), 200);
    if (height < 690) {
      await page.locator("#capabilities").evaluate((node) => node.scrollIntoView());
      assert.equal(await page.locator("canvas").count(), 0);
      await page.locator('ol[aria-label^="The Art of Becoming"] img').first().waitFor({ state: "visible" });
      await capture("static");
      result.checks.push("Short-viewport storyboard");
      return result;
    }
    await page.locator("[data-assembly-active]").waitFor({ state: "attached" });
    const coords = await assemblyGeometry(page);
    result.geometry = coords;
    // The renderer takes over at the foundation, after the curtain has released (see capture-v8 `ready`).
    await page.evaluate((y) => scrollTo(0, y), Math.round(coords.start + coords.travel * .028));
    await page.locator(live).waitFor({ state: "attached", timeout: 34000 });
    await seek(page, coords, .028);
    assert(Math.abs((await read(page)).progress - sampleAssemblyPose(.028)) < .004);
    assert.equal(await page.locator(chapter + " canvas").count(), 1);
    const detailed = (width === 1440 || width === 390);
    if (!detailed) {
      await seek(page, coords, assemblyScrollAt(.458));
      await capture("fingerprint-macro");
      return result;
    }

    const rows = {};
    for (const [name, at, note] of samples) {
      await seek(page, coords, at);
      const row = rows[name] = await read(page);
      if (note) {
        assert.equal(row.note, note, name);
        assert(row.noteAlpha > .66, name + " annotation is readable");
        assert.equal(row.noteMark, width <= 720 ? "24px" : "36px");
      }
      await capture(name);
    }
    result.poses = rows;
    await seek(page, coords, assemblyScrollAt(.469));
    const readingPose = (await read(page)).progress;
    assert(readingPose > rows["fingerprint-macro"].progress && readingPose < .474);
    if (rows["stone-contact"].metrics) {
      assert(rows["stone-standing"].metrics.stoneLift > 0);
      assert(Math.abs(rows["stone-contact"].metrics.stoneLift) < .001);
      assert(rows["seated-ring"].metrics.seatClearance > .03);
      assert(rows["seated-ring"].metrics.lidAngle < -1);
      assert(Math.abs(rows["branded-box"].metrics.lidAngle) < .001);
      assert(rows["loaded-cargo"].metrics.cargo > .99);
      assert.equal(rows["cargo-approach"].metrics.wheelTravel, rows["loaded-cargo"].metrics.wheelTravel);
      assert(rows.departure.metrics.departure > 0);
      assert.equal(rows.showroom.metrics.vanVisible, false);
    }
    for (const [name, at] of [...samples].reverse()) {
      await seek(page, coords, at);
      assert(Math.abs((await read(page)).progress - rows[name].progress) < .003, "reverse " + name);
    }
    assert(rows.showroom.showcase < height * .35, "The actual showroom enters before the handoff ends");
    await seek(page, coords, .58);
    await page.reload();
    await page.waitForFunction(() => scrollY < 2 && document.querySelector("[data-curtain-scene]")?.dataset.curtainState === "covered");
    await page.goto(new URL("#showroom", base).href);
    await page.waitForFunction(() => {
      const top = document.querySelector("[data-showroom-stage]").getBoundingClientRect().top;
      return top >= -2 && top < 180;
    });
    result.checks.push("Gear and model ready, continuous reading beat, contact and reverse poses, showroom entry, hard reload and direct link");
  } catch (error) {
    result.error = error.stack;
  }
  return result;
}

export async function recordAssembly(browser, viewport, base, output, mode, version = "v7") {
  const context = await browser.newContext({ viewport, hasTouch: mode === "touch", recordVideo: { dir: output, size: viewport } });
  const page = await context.newPage();
  const result = { name: `${version}-full-${mode}`, errors: [] };
  try {
    await page.goto(base.href);
    await page.locator("[data-assembly-active]").waitFor({ state: "attached" });
    await page.evaluate(() => scrollTo(0, 20));
    await page.locator(live).waitFor({ state: "attached", timeout: 34000 });
    const { start, travel } = await assemblyGeometry(page);
    const end = Math.ceil(start + travel + viewport.height * .4);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    if (mode === "wheel" || mode === "trackpad") {
      await page.mouse.move(viewport.width * .78, viewport.height * .5);
      const delta = mode === "wheel" ? 160 : 48;
      for (let step = 0; step < end / delta * 1.8; step += 1) {
        await page.mouse.wheel(0, delta);
        await page.waitForTimeout(mode === "wheel" ? 250 : 52);
        if (await page.evaluate((target) => scrollY >= target, end)) break;
      }
    } else if (mode === "touch") {
      const x = Math.round(viewport.width * .815);
      for (let swipe = 0; swipe < 20; swipe += 1) {
        const startY = Math.round(viewport.height * .82), distance = Math.round(viewport.height * .55);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: startY }] });
        for (let step = 1; step <= 13; step += 1) {
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: Math.round(startY - distance * step / 13) }] });
          await page.waitForTimeout(34);
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForTimeout(310);
        if (await page.evaluate((target) => scrollY >= target, end)) break;
      }
    } else {
      const reverse = mode === "reverse";
      if (reverse) await page.evaluate((top) => scrollTo(0, top), end);
      result.timing = await page.evaluate(({ end, reverse, mode }) => new Promise((resolve) => {
        let start, last;
        const times = [];
        const duration = mode === "fast" ? 2200 : 19500;
        const hold = mode === "slow" ? 1450 : 0;
        const frame = (time) => {
          start ??= time;
          if (last !== undefined) times.push(time - last);
          last = time;
          const elapsed = time - start;
          const motion = elapsed > duration * .44 ? Math.max(duration * .44, elapsed - hold) : elapsed;
          const p = Math.min(1, motion / duration);
          scrollTo(0, end * (reverse ? 1 - p : p));
          if (p < 1) requestAnimationFrame(frame);
          else resolve(times);
        };
        requestAnimationFrame(frame);
      }), { end, reverse, mode });
    }
    await page.waitForTimeout(650);
    result.endY = await page.evaluate(() => scrollY);
    result.metrics = (await cdp.send("Performance.getMetrics")).metrics.filter(({ name }) =>
      ["LayoutCount", "ScriptDuration", "TaskDuration", "JSHeapUsedSize"].includes(name));
    const original = await page.video().path();
    await context.close();
    result.file = `${result.name}.webm`;
    await rename(original, join(output, result.file));
  } catch (error) {
    result.error = error.stack;
  } finally {
    await context.close();
  }
  return result;
}
