import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const [historic, current, folder] = process.argv.slice(2);
assert(historic && current && folder, "Supply the baseline URL, current URL and evidence directory.");
for (const origin of [historic, current]) assert(["localhost", "127.0.0.1"].includes(new URL(origin).hostname));
const output = resolve(folder);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge",
  args: process.env.N2_MODEL_FIXTURE ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : undefined });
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
  await page.route(/\/api\/account\/session(?:\?.*)?$/, (route) => route.fulfill({ json: signedIn ? {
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

const n2Viewports = [
  [1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1024, 768], [768, 1024],
  [430, 932], [390, 844], [375, 812], [360, 800], [320, 700],
];

async function navigationFixture(page, signedIn, count) {
  await fixture(page, signedIn);
  const cartId = randomUUID();
  const variantId = randomUUID();
  const unit = 2400000;
  const items = Array.from({ length: count }, (_, index) => ({
    draftId: randomUUID(), templateName: "Memora · Dấu Ấn Nguyễn Hoàng Ánh", materialName: "Rose Gold 18K",
    templateCode: "BAR_001_SW", templateVariantId: variantId, targetSize: 10 + index % 6, standardSize: 12, estimatedPrice: unit,
    preview: { templateCode: "BAR_001_SW", variantId, stones: [] },
    personalizationPackage: "NONE", memoryEnabled: false, gemstoneCount: 0, hasMaintenance: false, reviewKey: "a".repeat(64),
    updatedAt: "2026-12-22T07:00:00.000Z", configuration: { personalizationPackage: "NONE", memoryEnabled: false, gemstoneSelections: [] },
  }));
  const cart = { id: cartId, items, totalEstimatedPrice: count * unit, currency: "VND",
    expiresAt: new Date(Date.now() + 1_800_000).toISOString() };
  await page.route("**/api/guest/session", route => route.fulfill({ json: { ready: true } }));
  await page.route(/\/api\/(account|guest)\/cart(?:\?.*)?$/, route => route.fulfill({
    json: route.request().method() === "GET"
      ? signedIn ? { cart } : cart
      : { isValid: true, currency: "VND", totalEstimatedPrice: unit },
  }));
  return items;
}

async function navigationMatrix(viewport, count, origin, campaign) {
  const { width } = viewport;
  const signedIn = width === 320 || width === 390;
  const page = await browser.newPage({ viewport, hasTouch: width < 500, reducedMotion: width === 1440 ? "no-preference" : "reduce" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", entry => { if (entry.type() === "error" && /hydration|hydrated/i.test(entry.text())) errors.push(entry.text()); });
  const rings = await navigationFixture(page, signedIn, count);
  const navbar = page.locator("[data-storefront-navbar]");
  const ready = async (variant) => {
    await expect(navbar).toHaveCount(1);
    await expect(navbar).toHaveAttribute("data-navbar-presentation", variant);
    await expect(navbar.getByRole("link", { name: signedIn ? "My Memora" : "Sign in", exact: true })).toBeVisible({ timeout: 30000 });
  };
  const shot = (name) => page.screenshot({ path: join(output, name + ".png"), animations: "disabled", timeout: 30_000 });
  const footerShot = (footer, name) => footer.screenshot({ path: join(output, name + ".png"), animations: "disabled",
    style: "[data-storefront-navbar], [data-ai-chat-root] { visibility: hidden; }" });
  const flat = () => page.evaluate(measure);
  const fit = () => navbar.locator("[data-nav-actions]").evaluate(actions => {
    const header = actions.parentElement.getBoundingClientRect();
    const brand = actions.parentElement.querySelector("[data-nav-brand]").getBoundingClientRect();
    const targets = [...actions.querySelectorAll("a, button")].filter(el =>
      el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible");
    return targets.every(el => {
      const rect = el.getBoundingClientRect();
      return rect.left >= brand.right - 1 && rect.right <= header.right + 1 && rect.width >= 44 && rect.height >= 44;
    });
  });
  try {
    await page.goto(origin, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await ready("editorial");
    if (campaign !== undefined) await expect(page.locator("[data-lunar-marquee]")).toHaveCount(campaign ? 1 : 0);
    if (width === 1440) await shot("landing-flat");
    await move(page, 220);
    if (width === 1440) {
      await shot("landing-compact");
      const toggle = page.locator(button);
      await toggle.press("Enter");
      await expect(page.locator(panel + " [data-nav-link]").first()).toBeFocused();
      await shot("landing-menu");
      await page.keyboard.press("Escape");
      await expect(toggle).toBeFocused();
      await expect(page.locator(panel)).toBeHidden();
    }
    await page.goto(origin + "/cart", { waitUntil: "domcontentloaded", timeout: 90_000 });
    await ready("commerce");
    const bag = navbar.getByRole("link", { name: "Shopping bag", exact: true });
    await expect(bag).toHaveAccessibleDescription(`${count} ${count === 1 ? "ring" : "rings"} in shopping bag`, { timeout: 20000 });
    const glyph = bag.locator("span[aria-hidden=true]");
    if (count) await expect(glyph).toHaveText(count > 99 ? "99+" : String(count));
    else await expect(glyph).toHaveCount(0);
    assert.ok(await fit(), "primary utility touch targets fit");
    if (width === 1440 || signedIn) await shot(signedIn ? `signed-in-${width}` : "cart-top");
    const start = await flat();
    await page.evaluate(() => scrollTo({ top: 360, behavior: "instant" }));
    const end = await flat();
    assert.deepEqual([end.width, end.height, end.top, end.radius, end.state], [start.width, 64, 0, 0, "flat"]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (width >= 1280) await expect(navbar.getByRole("navigation", { name: "Primary" })).toBeVisible();
    if (width === 1440) {
      const summary = page.getByRole("complementary", { name: "Cart summary and tools" });
      const ringsToSelect = page.getByRole("checkbox", { name: /Select Memora/ });
      await ringsToSelect.nth(0).check();
      await ringsToSelect.nth(1).check();
      await page.evaluate(() => scrollTo({ top: 420, behavior: "instant" }));
      assert.ok((await summary.boundingBox()).y >= 64);
      const bill = summary.getByRole("button", { name: "View full bill" });
      await bill.click();
      await expect(page.getByRole("dialog", { name: "Price breakdown" }).getByRole("listitem")).toHaveCount(2);
      await page.keyboard.press("Escape");
      await expect(bill).toBeFocused();
      await shot("cart-scroll");
      const toggle = page.locator(button);
      await toggle.press("Enter");
      await page.waitForTimeout(230);
      await toggle.press("Enter");
      await page.waitForTimeout(110);
      await toggle.press("Enter");
      await expect(page.locator(panel + " [data-nav-link]").first()).toBeFocused();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.keyboard.press("Escape");
      await expect(page.locator(panel)).toBeHidden();
      await expect(toggle).toBeFocused();
      assert.equal((await flat()).width, 390);
      await page.setViewportSize(viewport);
    }
    if (width === 390) {
      await page.goto(origin + "/cart?ring=" + rings[0].draftId, { waitUntil: "domcontentloaded", timeout: 90000 });
      await expect(page.getByRole("checkbox", { name: /Select Memora/ }).first()).toBeChecked();
      await expect(page.getByRole("region", { name: "Checkout shortcut" }).getByRole("link", { name: "Checkout (1)" })).toBeVisible();
    }
    if (signedIn) {
      await navbar.getByRole("button", { name: "Notifications" }).click();
      await expect(page.getByRole("dialog", { name: "Notifications" }).getByText("QA notification")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Notifications" })).toBeHidden();
    }
    if (width === 1440 || signedIn) {
      const foot = page.locator("[data-storefront-footer=full]");
      await expect(foot.getByRole("navigation", { name: "Privacy" })).toBeVisible();
      await expect(foot.getByRole("link", { name: "Track an order" })).toHaveAttribute("href", "/order-status");
      const top = foot.getByRole("link", { name: "Back to top" });
      await foot.evaluate(node => node.scrollIntoView({ behavior: "instant", block: "end" }));
      await footerShot(foot, `maison-${width}`);
      await top.press("Enter");
      await expect(page.locator("[data-storefront-skip]")).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
      await page.goto(origin, { waitUntil: "domcontentloaded", timeout: 90000 });
      await ready("editorial");
      const homeFooter = page.locator("[data-footer-edge=silk]");
      await expect(homeFooter.getByRole("link", { name: "Privacy requests" })).toHaveAttribute("href", "/privacy/requests");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      await homeFooter.evaluate(node => node.scrollIntoView({ behavior: "instant", block: "end" }));
      await footerShot(homeFooter, `maison-silk-${width}`);
      if (width === 1440) {
        await homeFooter.getByRole("link", { name: "Ring size guide" }).click();
        await page.waitForURL("**/sizing", { timeout: 60_000 });
        await ready("commerce");
        await page.goBack({ waitUntil: "domcontentloaded" });
        await ready("editorial");
        await page.goForward({ waitUntil: "domcontentloaded" });
        await ready("commerce");
      }
    }
    assert.deepEqual(errors, []);
    return { viewport, count, signedIn, campaign, from: start, to: end };
  } finally { await page.close(); }
}

async function commerceDestinations() {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
  await navigationFixture(page, false, 6);
  await page.route(/\/api\/account\/orders\?page=1(?:&.*)?$/, route => route.fulfill({ json: { page: 1, totalPages: 1, total: 1,
    orders: [{ id: randomUUID(), orderNo: "N2-QA-001", status: "COMPLETED", createdAt: "2026-12-22T07:00:00Z",
      itemsCount: 1, totalAmount: 7200000, currency: "VND" }],
  } }));
  if (process.env.N2_MODEL_FIXTURE) {
    await page.route("https://cdn.memora.style/models/BAR_001_SW.glb", route => route.fulfill({
      path: process.env.N2_MODEL_FIXTURE, headers: { "access-control-allow-origin": "*" },
      contentType: "model/gltf-binary",
    }));
    await page.route("**/api/catalog/estimate", route => route.fulfill({ json: { currency: "VND", estimatedTotal: 7200000,
      breakdown: { baseBlankPrice: 7200000, resizeFee: 0, personalizationFee: 0 }, gemstones: [] } }));
  }
  const nav = page.locator("[data-storefront-navbar]");
  const visit = (path) => page.goto(current + path, { waitUntil: "domcontentloaded", timeout: 90_000 });
  const assertStable = async () => {
    await expect(nav).toHaveCount(1);
    await expect(nav).toHaveAttribute("data-navbar-presentation", "commerce");
  };
  try {
    await visit("/order-status");
    await assertStable();
    await expect(page.getByText(/N2-QA-001/)).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: join(output, "orders.png"), animations: "disabled" });
    await visit("/collection/aurelia/044cd74f-3d57-46d6-8d6e-08ab9d674b0e");
    await assertStable();
    const ticket = page.locator("#purchase-your-ring");
    await expect(ticket).toBeVisible({ timeout: 35000 });
    const product = page.locator("main[data-preset-product]");
    await expect(product).toBeVisible();
    if (process.env.N2_EXPECT_CAMPAIGN !== undefined) {
      const campaign = process.env.N2_EXPECT_CAMPAIGN === "1";
      await expect(page.locator("[data-lunar-marquee]")).toHaveCount(campaign ? 1 : 0);
      await expect(page.locator("#purchase-your-ring[data-seasonal=true]")).toHaveCount(campaign ? 1 : 0);
    }
    if (process.env.N2_EXPECT_CONTACT) {
      const footer = page.locator("[data-storefront-footer=full]");
      await expect(footer.getByRole("link", { name: "Contact Memora" })).toHaveAttribute("href", process.env.N2_EXPECT_CONTACT);
      await expect(footer.getByRole("link", { name: "Ask Memora AI" })).toHaveAttribute("href", "/consultation");
    }
    await expect(nav.getByRole("link", { name: "Collection", exact: true })).toHaveAttribute("aria-current", "location");
    for (const width of [1366, 1280, 390]) {
      await page.setViewportSize({ width, height: width === 1366 ? 768 : width === 1280 ? 720 : 844 });
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.screenshot({ path: join(output, `product-top-${width}.png`), animations: "disabled" });
      await page.evaluate(() => scrollTo({ top: 520, behavior: "instant" }));
      const geometry = await page.evaluate(measure);
      assert.deepEqual([geometry.height, geometry.top, geometry.state], [64, 0, "flat"]);
      if (process.env.N2_EXPECT_CAMPAIGN === "1") await expect(page.locator("[data-lunar-marquee]")).not.toBeInViewport();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const clearance = await product.evaluate(node => ({
        pagePadding: parseFloat(getComputedStyle(node).paddingTop),
        documentPadding: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
        mediaTop: parseFloat(getComputedStyle(node.querySelector("[data-pdp-media-column]")).top),
      }));
      assert.equal(clearance.pagePadding, 76);
      assert.equal(clearance.documentPadding, 76);
      if (Number.isFinite(clearance.mediaTop)) assert.ok(clearance.mediaTop >= 76);
      await page.screenshot({ path: join(output, `product-scroll-${width}.png`), animations: "disabled" });
    }
    if (process.env.N2_MODEL_FIXTURE) {
      for (const [mode, file] of [["On Hand view", "hand"], ["On Model view", "model"]]) {
        const choice = page.getByRole("button", { name: mode });
        await choice.click({ timeout: 45000 });
        await expect(choice).toHaveAttribute("aria-pressed", "true", { timeout: 45000 });
        assert.ok((await choice.boundingBox()).y >= 64);
        await page.screenshot({ path: join(output, `product-${file}-390.png`), animations: "disabled" });
      }
      await page.getByRole("button", { name: "Size 12" }).click();
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      const mobilePurchase = page.getByRole("link", { name: "View price & order" });
      await expect(mobilePurchase).toBeVisible();
      await mobilePurchase.click();
      await expect.poll(async () => (await ticket.boundingBox()).y).toBeGreaterThanOrEqual(64);
      await expect(ticket.getByRole("button", { name: "Buy Now", exact: true })).toBeInViewport();
      await page.getByRole("radio", { name: "SoundWave" }).check();
      const setup = page.getByRole("button", { name: "Set up SoundWave" });
      await setup.click();
      const drawer = page.getByRole("region", { name: "The Signature Atelier" });
      await expect(drawer).toBeVisible();
      await expect(mobilePurchase).toBeHidden();
      await page.screenshot({ path: join(output, "product-engraving-390.png"), animations: "disabled" });
      await drawer.getByRole("button", { name: "Close engraving editor" }).click();
      await expect(drawer).toBeHidden();
      await expect(setup).toBeFocused();
    }
    return { routes: ["orders", "product detail"], withFittingFixture: Boolean(process.env.N2_MODEL_FIXTURE) };
  } finally { await page.close(); }
}

async function gatewayPassage() {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await navigationFixture(page, false, 6);
  const nav = page.locator("[data-storefront-navbar]");
  try {
    await page.goto(current + "/design", { waitUntil: "domcontentloaded", timeout: 90_000 });
    await expect(nav).toHaveAttribute("data-navbar-presentation", "commerce");
    await expect(page.locator("#gateway-portal-0")).toBeVisible();
    await expect(page.locator("#gateway-portal-1")).toBeVisible();
    await expect(page.locator("[data-storefront-footer]")).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
    await page.locator("#gateway-portal-0").press("Enter");
    await expect(page.locator("[data-gateway-video][data-visible=true]")).toBeVisible({ timeout: 12000 });
    await expect(nav).toHaveAttribute("inert", "");
    await page.screenshot({ path: join(output, "gateway-passage.png"), animations: "disabled" });
    await page.waitForURL("**/collection", { timeout: 60_000 });
    await expect(nav).toHaveAttribute("data-navbar-presentation", "editorial");
    await expect(nav).toBeVisible({ timeout: 15_000 });
    await page.goBack({ waitUntil: "domcontentloaded" });
    await expect(nav).toHaveAttribute("data-navbar-presentation", "commerce");
    await page.locator("#gateway-portal-0").press("Enter");
    await page.waitForURL("**/collection", { timeout: 60_000 });
    await expect(page.locator("[data-gateway-video]")).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goBack({ waitUntil: "domcontentloaded" });
    await expect(nav).toHaveAttribute("data-navbar-presentation", "commerce");
    await page.locator("#gateway-portal-0").press("Enter");
    await page.waitForURL("**/collection", { timeout: 60_000 });
    await expect(page.locator("[data-gateway-video]")).toHaveCount(0);
    return { route: "gateway video, repeated entry and reduced-motion fallback" };
  } finally { await page.close(); }
}

async function statefulNavigation() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await navigationFixture(page, true, 6);
  const cardId = randomUUID();
  const card = { id: cardId, ringItemId: randomUUID(), status: "ACTIVE", hasPin: false, isLocked: false,
    createdAt: "2026-12-22T07:00:00.000Z", activatedAt: "2026-12-22T07:00:00.000Z" };
  await page.route(/\/api\/account\/memory\?/, route => {
    const requested = new URL(route.request().url()).searchParams.get("card");
    if (!requested) return route.fulfill({ json: { cards: [card], page: 1, totalPages: 1 } });
    if (requested !== cardId) return route.fulfill({ status: 404, json: { error: "Synthetic unavailable" } });
    return route.fulfill({ json: { card, editAccess: "ready" } });
  });
  const frame = page.locator("#storefront-content");
  const navbar = page.locator("[data-storefront-navbar]");
  try {
    await page.goto(current + "/profile", { waitUntil: "domcontentloaded", timeout: 90_000 });
    await expect(navbar).toHaveAttribute("data-navbar-presentation", "commerce", { timeout: 30000 });
    await page.goto(current + "/account/memory?card=" + randomUUID() + "&mode=edit", { waitUntil: "domcontentloaded" });
    await expect(navbar).toHaveAttribute("data-navbar-presentation", "editorial");
    await expect(frame).toHaveAttribute("data-header-variant", "commerce");
    await page.goto(current + "/account/memory", { waitUntil: "domcontentloaded" });
    await expect(navbar).toHaveAttribute("data-navbar-presentation", "commerce", { timeout: 30000 });
    await frame.getByRole("link", { name: /Open Digital Memory/ }).click();
    await expect(frame).toHaveAttribute("data-header-variant", "focused", { timeout: 30000 });
    await expect(navbar).toHaveAttribute("data-navbar-presentation", "editorial");
    await page.goBack({ waitUntil: "domcontentloaded" });
    await expect(navbar).toHaveAttribute("data-navbar-presentation", "commerce");
    await page.goForward({ waitUntil: "domcontentloaded" });
    await expect(frame).toHaveAttribute("data-header-variant", "focused");
    await page.goto(current + "/account/memory?card=" + cardId + "&mode=edit", { waitUntil: "domcontentloaded" });
    await expect(frame).toHaveAttribute("data-header-variant", "workspace", { timeout: 30000 });
    await expect(navbar).toHaveAttribute("data-navbar-presentation", "editorial");
    return { checked: ["profile", "unverified memory", "memory list", "memory showcase", "memory editor", "history"] };
  } finally { await page.close(); }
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
  if (group === "n2" || group === "n2-layout" || group === "n2-no-campaign") {
    const counts = [0, 10, 6, 24, 1, 6, 10, 101, 24, 1, 100];
    for (const [index, [width, height]] of n2Viewports.entries()) {
      if (process.env.N2_WIDTHS && !process.env.N2_WIDTHS.split(",").includes(String(width))) continue;
      await run(`n2-${width}`, () => navigationMatrix({ width, height }, counts[index], current,
        group === "n2-no-campaign" ? false : process.env.N2_EXPECT_CAMPAIGN === "1" ? true : undefined));
    }
  }
  if (["n2", "n2-routes", "n2-pdp"].includes(group)) await run("n2-product-orders", commerceDestinations);
  if (["n2", "n2-routes", "n2-gateway"].includes(group)) await run("n2-gateway", gatewayPassage);
  if (group === "n2" || group === "n2-state") await run("n2-verified-screen-state", statefulNavigation);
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
