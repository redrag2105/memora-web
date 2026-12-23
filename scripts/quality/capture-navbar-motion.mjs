import assert from "node:assert/strict";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const [historic, current, folder] = process.argv.slice(2);
assert(historic && current && folder, "Supply the baseline URL, current URL and evidence directory.");
for (const origin of [historic, current]) assert(["localhost", "127.0.0.1"].includes(new URL(origin).hostname));
const output = resolve(folder);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge" });
const shell = "[data-nav-state]";
const panel = "#storefront-menu";
const button = '[aria-controls="storefront-menu"]';
const screen = { width: 1440, height: 900 };
const reports = [];

function measure() {
  const shell = document.querySelector("[data-nav-state]");
  const menu = document.querySelector("#storefront-menu");
  const header = shell.querySelector("header");
  const bounds = shell.getBoundingClientRect();
  const button = shell.querySelector('button[aria-controls="storefront-menu"]').getBoundingClientRect();
  const node = (item) => {
    const { opacity, transform } = getComputedStyle(item);
    const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
    return { opacity: Number(opacity), x: matrix.m41, y: matrix.m42 };
  };
  return { width: bounds.width, height: bounds.height, top: bounds.top, header: header.clientHeight,
    radius: parseFloat(getComputedStyle(shell).borderRadius), padding: parseFloat(getComputedStyle(header).paddingInlineStart),
    button: { x: button.x - bounds.x, y: button.y - bounds.y, end: button.right - bounds.right },
    links: [...menu.querySelectorAll("[data-nav-link]")].map(node), aside: node(menu.querySelector("[data-nav-aside]")),
    state: shell.dataset.navState, inert: menu.inert, visible: getComputedStyle(menu).visibility === "visible",
    overflow: document.documentElement.hasAttribute("data-dialog-scroll-lock") ? "hidden" : document.body.style.overflow,
    scroll: scrollY, focused: document.activeElement?.getAttribute("href") };
}

async function prepare(frame, origin) {
  await frame.goto(origin, { waitUntil: "domcontentloaded", timeout: 90_000 });
  await frame.waitForFunction(() => !!document.querySelector("[data-nav-state]")?.style.width);
  await frame.getByRole("link", { name: "Sign in", exact: true }).waitFor();
  await frame.evaluate(() => document.fonts.ready);
}

async function move(frame, top, compact = top > 50) {
  await frame.evaluate((top) => scrollTo({ top, behavior: "instant" }), top);
  await frame.waitForFunction((compact) => {
    const nav = document.querySelector("[data-nav-state]");
    const styles = getComputedStyle(nav);
    const compactWidth = parseFloat(styles.getPropertyValue("--nav-compact-width"));
    const gutter = parseFloat(styles.getPropertyValue("--nav-gutter"));
    const expected = compact ? compactWidth || Math.min(440, window.innerWidth - 2 * (gutter || 12)) : document.documentElement.clientWidth;
    const radius = parseFloat(getComputedStyle(nav).borderRadius);
    return nav.dataset.navState === (compact ? "compact" : "flat") &&
      Math.abs(nav.getBoundingClientRect().width - expected) < .1 &&
      (compact ? [26, 27, 32].includes(radius) : radius === 0);
  }, compact);
}

async function sample(frame, action, duration = 1240) {
  return frame.evaluate(({ measureSource, action, duration }) => {
    const measure = new Function("return (" + measureSource + ")")();
    const frames = [];
    const start = performance.now();
    frames.push({ time: 0, ...measure() });
    if (action === "toggle") document.querySelector('[aria-controls="storefront-menu"]').click();
    if (action === "compact" || action === "flat") scrollTo(0, action === "compact" ? 215 : 0);
    return new Promise((done) => {
      const capture = (time) => {
        frames.push({ time: Math.round(time - start), ...measure() });
        if (time - start < duration) requestAnimationFrame(capture);
        else done(frames);
      };
      requestAnimationFrame(capture);
    });
  }, { measureSource: measure.toString(), action, duration });
}

async function fixture(page, signedIn = false) {
  await page.addInitScript(() => {
    try { sessionStorage.setItem("memora:home-opening:v1", "seen"); } catch { /* Some frame origins disable storage. */ }
  });
  await page.route("**/api/account/session", (route) => route.fulfill({ json: signedIn ? {
    state: "signed-in", account: { id: "navbar-qa", email: "navbar-qa@example.invalid", fullName: "Navbar QA" },
  } : { state: "signed-out" } }));
  if (signedIn) await page.route(/\/api\/account\/notifications(?:\/[^?]*)?(?:\?.*)?$/, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/stream")) return route.fulfill({ status: 204 });
    if (pathname.endsWith("/unread-count")) return route.fulfill({ json: { data: { unreadCount: 0 } } });
    return route.fulfill({ json: { data: [{ notificationId: "navbar-qa", notificationType: "ORDER",
      title: "QA notification", body: "Synthetic navigation check", createdAt: "2026-12-13T00:00:00Z",
      readAt: "2026-12-13T00:10:00Z" }], meta: { unreadCount: 0 } } });
  });
}

function summarize(frames) {
  const from = frames[0];
  const to = frames.at(-1);
  const progress = (frame) => Math.abs((frame.height - frame.header) - (to.height - to.header));
  const lastFrame = frames.find((frame, i) => i > 0 && progress(frame) < .7 &&
    Math.abs(frame.width - to.width) < .7 && frame.visible === to.visible &&
    Math.abs(frame.links[0].opacity - to.links[0].opacity) < .005);
  return { settle: lastFrame?.time, from, to };
}

async function paired() {
  const viewport = { width: 1600, height: 640 };
  const context = await browser.newContext({ viewport, recordVideo: { dir: output, size: viewport } });
  const page = await context.newPage();
  await fixture(page);
  const address = "http://localhost:5199/navbar-comparison";
  await page.route(address, (route) => route.fulfill({ contentType: "text/html", body: `
    <meta charset="utf-8">
    <style>body{display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#152b40;color:#f8f6f1;font:16px Arial;margin:12px}
    iframe{display:block;width:100%;height:575px;border:0;margin-top:9px} p{margin:0}</style>
    <div>Approved baseline · 2f0a77d<iframe name="baseline"></iframe></div>
    <div>Restored · dev<iframe name="restored"></iframe></div>` }));
  try {
    await page.goto(address);
    const frames = [page.frame({ name: "baseline" }), page.frame({ name: "restored" })];
    for (const [index, frame] of frames.entries()) await prepare(frame, [historic, current][index]);
    let action;
    for (const [label, top] of [["flat", 0], ["compact", 220]]) {
      await Promise.all(frames.map((frame) => move(frame, top)));
      for (const direction of ["open", "close"]) {
        action = Promise.all(frames.map((frame) => sample(frame, "toggle", 1220)));
        for (const [index, delay] of [165, 155, 160, 180, 350].entries()) {
          await page.waitForTimeout(delay);
          await page.screenshot({ path: join(output, `comparison-${label}-${direction}-${index + 1}.png`) });
        }
        await action;
        await page.waitForTimeout(230);
      }
    }
  } finally {
    const file = await page.video().path();
    await context.close();
    await rename(file, join(output, "historical-vs-restored.webm"));
  }
}

async function timeline(origin, version, viewport) {
  const page = await browser.newPage({ viewport, hasTouch: viewport.width < 500 });
  await fixture(page);
  try {
    // Measure the navbar curves without concurrent WebGL shader compilation.
    await page.addInitScript(() => Object.defineProperty(window, "WebGL2RenderingContext", { value: undefined }));
    await prepare(page, origin);
    const sequences = {};
    for (const label of ["toCompact", "toFlat", "flatOpen", "flatClose", "compactOpen", "compactClose"]) {
      if (label === "compactOpen") await move(page, 215);
      const action = label === "toCompact" ? "compact" : label === "toFlat" ? "flat" : "toggle";
      const frames = await sample(page, action);
      sequences[label] = { ...summarize(frames), frames };
    }
    const { compactOpen, compactClose, flatClose } = sequences;
    assert(compactOpen.settle >= 850 && compactClose.settle >= 900, JSON.stringify([version, compactOpen.settle, compactClose.settle]));
    assert.equal(flatClose.to.radius, 0);
    assert.equal(compactOpen.to.radius, 24);
    assert.equal(compactClose.to.radius, version === "baseline" ? 32 : 26);
    assert.equal(compactClose.to.height, version === "baseline" ? 64 : 52);
    assert(compactOpen.frames.some(({ time, links, aside }) => time > 260 && time < 500 && links[0].opacity > links.at(-1).opacity && aside.x > 0 && !aside.y));
    assert.equal(compactOpen.to.inert, false);
    if (version === "restored") {
      assert.equal(compactOpen.frames.find(({ time }) => time > 140).inert, true);
      assert(compactClose.frames.filter(({ time }) => time > 100 && time < 850).every(({ overflow }) => overflow === "hidden"));
      assert.equal(compactClose.to.overflow, "");
    }
    return { version, viewport, sequences };
  } finally {
    await page.close();
  }
}

async function interactions(viewport, reducedMotion, signedIn = false) {
  const phone = viewport.width < 500;
  const page = await browser.newPage({ viewport, reducedMotion, hasTouch: phone });
  await fixture(page, signedIn);
  try {
    await page.goto(current, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForFunction(() => document.querySelector("[data-nav-state]")?.style.width);
    if (signedIn) await page.getByRole("link", { name: "My Memora", exact: true }).waitFor();
    const toggle = page.locator(button);
    const activate = () => phone ? toggle.tap() : toggle.click();
    const visible = () => page.waitForFunction(() => !document.querySelector("#storefront-menu").inert);
    const closed = () => page.waitForFunction(() => !document.documentElement.hasAttribute("data-dialog-scroll-lock") &&
      !["open", "closing"].includes(document.querySelector("[data-nav-state]").dataset.navState));
    const clickLocked = async () => {
      await activate();
      await page.waitForFunction(() => getComputedStyle(document.documentElement).overflow === "hidden");
    };
    await clickLocked();
    if (reducedMotion === "no-preference") {
      assert.equal(await page.locator(panel).evaluate((nav) => nav.inert), true);
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => !!document.activeElement.closest("#storefront-menu")), false);
      await page.waitForTimeout(260);
      await activate();
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), "hidden");
      await page.waitForTimeout(120);
      await activate();
    }
    await visible();
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await page.locator(panel + " a").last().focus();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Memora home");
    await page.keyboard.press("Escape");
    await closed();
    assert(await toggle.evaluate((item) => item === document.activeElement));
    assert.equal(await page.evaluate(() => getComputedStyle(document.scrollingElement).scrollbarWidth), "none");
    if (reducedMotion === "no-preference" && !signedIn) {
      await page.evaluate(() => scrollTo(0, 200));
      await page.waitForFunction(() => document.querySelector("[data-nav-state]").dataset.navState === "compact");
      await activate();
      await visible();
      const open = await page.evaluate(measure);
      assert.equal(open.radius, 24);
      assert(open.button.end < 0);
      await page.getByRole("link", { name: "Discover the engraving" }).click();
      await page.waitForURL("**/#capabilities");
      await page.waitForFunction(() => document.querySelector("#capabilities").getBoundingClientRect().top < 180);
      await closed();
      await clickLocked();
      await visible();
      await page.screenshot({ path: join(output, `assembly-menu-${viewport.width}.png`) });
      await page.keyboard.press("Escape");
      await closed();
      await page.goto("about:blank");
      await page.goto(current + "/#showroom");
      await page.waitForFunction(() => {
        const top = document.querySelector("[data-showroom-stage]").getBoundingClientRect().top;
        return top >= -2 && top < 180;
      });
      await clickLocked();
      await visible();
      assert(await page.locator("[data-showroom-stage]").evaluate((section) => {
        const top = section.getBoundingClientRect().top;
        return top >= -2 && top < 180;
      }));
      await page.screenshot({ path: join(output, `showroom-menu-${viewport.width}.png`) });
      await page.locator(panel).getByRole("link", { name: "Collection", exact: true }).click();
      await page.waitForURL("**/collection");
      await closed();
      await page.locator(shell).getByRole("link", { name: "Sign in", exact: true }).click();
      await page.waitForURL("**/profile");
    }
    if (signedIn) {
      await move(page, 220);
      const compact = await page.evaluate(measure);
      assert(compact.button.end <= -1, JSON.stringify(compact.button));
      await clickLocked();
      await visible();
      await page.getByRole("button", { name: "Notifications" }).click();
      const inbox = page.getByRole("dialog", { name: "Notifications" });
      await inbox.waitFor();
      await inbox.getByText("QA notification").waitFor();
      await page.waitForTimeout(1100);
      const lockedAt = await page.evaluate(() => scrollY);
      await page.mouse.move(2, 350);
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => scrollY), lockedAt);
      await page.keyboard.press("Escape");
      await inbox.waitFor({ state: "hidden" });
      await closed();
      for (const [label, url] of [["Shopping bag", "/cart"], ["Orders", "/order-status"], ["My Memora", "/profile"]]) {
        await page.locator(shell).getByRole("link", { name: label, exact: true }).click();
        await page.waitForURL(`**${url}`, { waitUntil: "commit", timeout: 90_000 });
        await page.goto(current, { waitUntil: "domcontentloaded", timeout: 90_000 });
        await page.waitForFunction(() => document.querySelector("[data-nav-state]")?.style.width);
      }
    }
    return { viewport, reducedMotion, signedIn, passed: true };
  } finally {
    await page.close();
  }
}

async function run(name, check) {
  try {
    reports.push({ name, ...await check() });
    console.log(name, "passed");
  } catch (error) {
    reports.push({ name, error: error.stack });
    console.error(name, error.message);
  }
  await writeFile(join(output, "navbar-qa.json"), JSON.stringify(reports, null, 2));
}

try {
  const group = process.argv[5] ?? "all";
  if (group === "all" || group === "timeline" || group === "desktop") {
    await run("baseline-1440", () => timeline(historic, "baseline", screen));
    const viewports = group === "desktop" ? [screen] : [screen, { width: 1366, height: 768 }, { width: 1920, height: 1080 },
      { width: 390, height: 844 }, { width: 375, height: 500 }];
    for (const viewport of viewports) {
      await run(`restored-${viewport.width}`, () => timeline(current, "restored", viewport));
    }
  }
  if (group === "all" || group === "video") await run("side-by-side", paired);
  if (group === "refinement") {
    for (const viewport of [screen, { width: 390, height: 844 }]) {
      await run(`refinement-${viewport.width}`, () => timeline(current, "restored", viewport));
    }
  }
  if (group === "all" || group === "interaction") {
    await run("desktop-interruption", () => interactions(screen, "no-preference"));
    await run("phone-interruption", () => interactions({ width: 390, height: 844 }, "no-preference"));
    await run("reduced-motion", () => interactions({ width: 375, height: 500 }, "reduce"));
    await run("signed-in-fixture", () => interactions({ width: 320, height: 720 }, "no-preference", true));
  }
  if (group === "signed") {
    await run("signed-in-fixture", () => interactions({ width: 320, height: 720 }, "no-preference", true));
  }
} finally {
  await browser.close();
}
if (reports.some(({ error }) => error)) process.exitCode = 1;
