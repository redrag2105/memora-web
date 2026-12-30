import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const [base, directory, mode] = process.argv.slice(2);
assert(base && directory && ["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Use a local MEMORA runtime.");
const out = resolve(directory);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge" });
const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [430, 932], [390, 844], [360, 800], [320, 700]];
const report = [];
const visit = (page, path) => page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 90_000 });
const amount = 7_200_000;
const code = `DC-${"a".repeat(32)}`;

async function fixtures(page) {
  const orderId = randomUUID();
  const cartId = randomUUID();
  const variantId = randomUUID();
  const itemName = "Memora · Dấu Ấn Những Điều Mình Chưa Kể";
  const items = [10, 12].map((targetSize) => ({
    draftId: randomUUID(), templateName: itemName, materialName: "Rose Gold 18K", templateCode: "BAR_001_SW",
    templateVariantId: variantId, targetSize, standardSize: 12, estimatedPrice: amount,
    preview: { templateCode: "BAR_001_SW", variantId, stones: [] }, personalizationPackage: "NONE", memoryEnabled: false,
    gemstoneCount: 0, hasMaintenance: false, reviewKey: "a".repeat(64), updatedAt: "2026-12-22T07:00:00.000Z",
    configuration: { personalizationPackage: "NONE", memoryEnabled: false, gemstoneSelections: [] },
  }));
  const expiresAt = new Date(Date.now() + 1_800_000).toISOString();
  const cart = () => ({ id: cartId, items, totalEstimatedPrice: items.length * amount, currency: "VND", expiresAt });
  const state = { orderId, itemName, depositWrites: 0, codeReads: 0, removalWrites: 0 };
  await page.route("**/api/**", route => {
    const req = route.request();
    const { pathname, searchParams } = new URL(req.url());
    const method = req.method();
    const json = (body, status = 200) => route.fulfill({ json: body, status });
    if (pathname === "/api/account/session") return json({ state: "signed-out" });
    if (pathname === "/api/guest/session") return json({ ready: true });
    if (pathname === "/api/guest/cart" && method === "GET") return json(cart());
    if (pathname === "/api/guest/cart" && method === "POST") return json({ isValid: true, currency: "VND", totalEstimatedPrice: amount });
    if (pathname === "/api/guest/cart" && method === "DELETE") {
      state.removalWrites++;
      return new Promise(resolve => setTimeout(resolve, 650)).then(() => json({ error: "This bag needs to be refreshed." }, 409));
    }
    if (pathname === "/api/guest/cart/design-code" && method === "POST") {
      state.codeReads++;
      assert.equal(req.postDataJSON().code, code);
      return new Promise(resolve => setTimeout(resolve, 550)).then(() => json({ error: "This Design Code has expired." }, 410));
    }
    if (pathname === "/api/guest/orders" && searchParams.get("order") === orderId && method === "GET") {
      return json({ order: { id: orderId, orderNo: "P1-QA-ONLY", status: "AWAITING_P1", productTotal: amount * 2,
        createdAt: "2026-12-22T07:00:00.000Z", updatedAt: "2026-12-22T07:00:00.000Z" },
      rings: [{ itemNo: 1, templateName: itemName }], paymentsAvailable: true, quotes: { state: "unavailable" } });
    }
    if (pathname === "/api/guest/orders/payment") {
      if (method === "GET") return json({ state: "review", stage: "DEPOSIT_P1", amount, snapshot: "c".repeat(64), pending: false });
      assert.equal(method, "POST");
      assert.deepEqual(req.postDataJSON(), { orderId, snapshot: "c".repeat(64), returnToCheckout: true });
      state.depositWrites++;
      return new Promise(resolve => setTimeout(resolve, 650)).then(() => json({ error: "Payment status is temporarily unavailable." }, 503));
    }
    return json({ error: "No fixture for this request." }, 404);
  });
  return state;
}

async function verifyDialog(page, locator, name, width, height, specimen = false) {
  await expect(locator).toBeVisible({ timeout: 20000 });
  const result = await locator.evaluate(element => {
    const box = element.getBoundingClientRect();
    return { x: box.x, y: box.y, right: box.right, bottom: box.bottom, scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth, radius: getComputedStyle(element).borderTopLeftRadius,
      titleFont: getComputedStyle(element.querySelector('[data-slot$="dialog-title"]')).fontFamily,
      description: element.getAttribute("aria-describedby"), backgroundScrollLocked: document.body.hasAttribute("data-scroll-locked") };
  });
  assert(result.x >= 0 && result.y >= 0 && result.right <= width + 1 && result.bottom <= height + 1, name);
  assert(result.scrollWidth <= result.clientWidth + 1, name);
  assert.equal(result.radius, name === "deposit" ? "26px" : "22px");
  assert.match(result.titleFont, name === "deposit" ? /Manrope|sans/i : /Cormorant/i);
  assert(result.description && result.backgroundScrollLocked, name);
  const capture = specimen ? locator : page;
  await capture.screenshot({ path: join(out, `${width}-${name}.png`), animations: "disabled" });
}

async function cartAndDeposit(page, width, height, state) {
  await visit(page, "/cart");
  const selections = page.getByRole("checkbox", { name: /Select Memora/ });
  await expect(selections).toHaveCount(2, { timeout: 20000 });
  await selections.nth(0).check();
  await selections.nth(1).check();
  const billTrigger = page.getByRole("button", { name: "View full bill" });
  await billTrigger.click();
  const bill = page.getByRole("dialog", { name: "Price breakdown" });
  await expect(bill.getByRole("listitem")).toHaveCount(2);
  if (mode === "baseline") {
    await page.screenshot({ path: join(out, `${width}-before-bill.png`), animations: "disabled" });
    return;
  }
  await verifyDialog(page, bill, "bill", width, height);
  await expect(bill.locator("[data-brand-layout]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(billTrigger).toBeFocused();
  const remove = page.getByRole("button", { name: `Remove ${state.itemName}`, exact: true }).first();
  await remove.click();
  const removal = page.getByRole("alertdialog", { name: `Remove ${state.itemName}?` });
  await verifyDialog(page, removal, "remove-ring", width, height);
  await expect(removal.getByRole("button", { name: "Keep ring" })).toBeFocused();
  await page.keyboard.press("Enter");
  assert.equal(state.removalWrites, 0);
  await expect(remove).toBeFocused();

  const codeTrigger = page.getByRole("button", { name: "Use a Design Code", exact: true });
  await codeTrigger.click();
  const input = page.getByRole("dialog", { name: "Enter a Design Code" });
  const field = input.getByRole("textbox", { name: "Design Code" });
  await expect(field).toBeFocused();
  for (let index = 0; index < 4; index++) {
    await page.keyboard.press("Tab");
    assert(await input.evaluate(element => element.contains(document.activeElement)), "Focus stays in the modal");
  }
  await field.fill(code);
  if (width === 390) {
    await page.setViewportSize({ width, height: 430 });
    await expect(input.getByRole("button", { name: "Preview design" })).toBeInViewport();
    await expect(field).toHaveValue(code);
    await page.setViewportSize({ width, height });
  }
  await verifyDialog(page, input, "design-code", width, height);
  await input.getByRole("button", { name: "Preview design" }).click();
  await page.keyboard.press("Escape");
  await expect(input.getByRole("alert")).toHaveText("This Design Code has expired.");
  await expect(field).toHaveValue(code);
  assert.equal(state.codeReads, 1);
  await page.keyboard.press("Escape");
  await expect(codeTrigger).toBeFocused();
  await expect(page.locator("body")).not.toHaveAttribute("data-scroll-locked");
  if (width === 390) {
    await remove.click();
    await removal.getByRole("button", { name: "Remove ring" }).click();
    await page.keyboard.press("Escape");
    await expect(removal.getByRole("alert")).toContainText("Review your cart");
    assert.equal(state.removalWrites, 1);
    await page.keyboard.press("Escape");
    await expect(removal).toBeHidden();
  }

  await visit(page, `/checkout?deposit=${state.orderId}`);
  const depositTrigger = page.getByRole("button", { name: "Pay deposit" });
  await depositTrigger.waitFor({ timeout: 20000 });
  assert.equal(state.depositWrites, 0);
  await depositTrigger.click();
  const deposit = page.getByRole("dialog", { name: "Pay your deposit" });
  await expect(deposit).toContainText("Payment status is temporarily unavailable.");
  await verifyDialog(page, deposit, "deposit", width, height);
  await page.keyboard.press("Escape");
  await expect(deposit).toBeHidden();
  assert.equal(state.depositWrites, 1);
}

async function developmentExamples(page, width, height) {
  if (width === 1440 && mode === "development") {
    await visit(page, "/");
    const marquee = page.locator("[data-lunar-marquee]");
    await expect(marquee.locator(".lucide-sparkle").first()).toBeAttached();
    await expect.poll(() => page.evaluate(() => {
      const track = document.querySelector("[data-lunar-marquee] [data-measured]");
      return track ? getComputedStyle(track).animationName : "none";
    })).not.toBe("none");
    assert(await page.locator(".lucide-sparkle, .lucide-sparkles").evaluateAll(icons =>
      icons.every(icon => icon.closest("[data-lunar-marquee]"))), "Sparkles only appear in the red marquee");
  }
  await visit(page, "/demo/atelier-folio");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "View acknowledgement" }).click();
  const acknowledgement = page.getByRole("dialog", { name: "Service request submitted" });
  await verifyDialog(page, acknowledgement, "acknowledgement", width, height, true);
  const badge = await acknowledgement.getByRole("img", { name: "Memora" }).boundingBox();
  assert(badge.width >= 68 && badge.width <= 90);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Review fixture deposit" }).click();
  const deposit = page.getByRole("alertdialog", { name: "Confirm your deposit" });
  await expect(deposit).toContainText("123.456.789.012.345");
  await verifyDialog(page, deposit, "long-amount", width, height, true);
  await deposit.getByRole("button", { name: "Confirm deposit" }).click();
  await page.keyboard.press("Escape");
  await expect(deposit.getByRole("alert")).toBeVisible();
  await deposit.getByRole("button", { name: "Confirm deposit" }).click();
  await expect(deposit).toBeHidden();

  await visit(page, "/demo/atelier-folio?workspace=1");
  await page.waitForLoadState("networkidle");
  const draft = page.getByRole("textbox", { name: "Engraving draft" });
  const value = "Dấu ấn của Nguyễn Hoàng Ánh · đã chỉnh sửa";
  await draft.fill(value);
  const back = page.getByRole("link", { name: "Back to your order" });
  await back.click();
  const unsaved = page.getByRole("dialog", { name: "Unsaved changes" });
  await verifyDialog(page, unsaved, "unsaved-changes", width, height, true);
  await expect(unsaved.getByRole("button", { name: "Keep designing" })).toBeFocused();
  await unsaved.getByRole("button", { name: "Save and leave" }).click();
  await page.keyboard.press("Escape");
  await expect(unsaved.getByRole("alert")).toContainText("Your edits are still here");
  await page.keyboard.press("Escape");
  await expect(back).toBeFocused();
  await expect(draft).toHaveValue(value);
}

try {
  for (const [width, height] of viewports) {
    if (process.env.P1_WIDTHS && !process.env.P1_WIDTHS.split(",").includes(String(width))) continue;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width <= 430,
      reducedMotion: width === 320 ? "reduce" : "no-preference" });
    try {
      const state = await fixtures(page);
      if (mode !== "specimens") await cartAndDeposit(page, width, height, state);
      if (mode === "development" || mode === "specimens") await developmentExamples(page, width, height);
      report.push({ width, height, mode, verified: true, syntheticDepositWrites: state.depositWrites });
      console.log(`${width} × ${height} passed`);
    } catch (error) {
      report.push({ width, height, mode, verified: false, error: String(error) });
      await page.screenshot({ path: join(out, `${width}-failure.png`), timeout: 10000 }).catch(() => {});
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  await writeFile(join(out, "manifest.json"), JSON.stringify(report, null, 2));
}
