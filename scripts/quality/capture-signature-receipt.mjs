import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";
import { checkoutPreviewPricing } from "../../lib/catalog/checkout-preview-pricing.ts";

const [base, out, mode = "preview"] = process.argv.slice(2);
assert(base && out && ["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Use a local Memora runtime.");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge" });
const sizes = [[1920, 1080], [1440, 900], [1280, 800], [1024, 768], [768, 1024], [390, 844], [320, 700]];
const report = [];
const amount = 7_200_000;
const go = (page, path) => page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 90000 });
const shot = (page, name) => page.screenshot({ path: join(out, `${name}.png`), animations: "disabled" });
const cartRegion = (page) => page.getByRole("complementary", { name: "Cart summary and tools" }).locator("[data-presentation=cart]");
const checkboxes = (page) => page.getByRole("checkbox", { name: /^Select Memora/ });
const line = (root, label) => root.getByText(label, { exact: typeof label === "string" }).locator("..").locator("dd");
const number = (text) => Number(text.replace(/\D/g, ""));

async function fixture(page, { count = 6, error, changed, slow } = {}) {
  const cartId = randomUUID();
  const variantId = randomUUID();
  const templateCodes = ["BAR_001_SW", "SIGNET_001_FP", "BYPASS_001_SW"];
  const items = Array.from({ length: count }, (_, index) => {
    const templateCode = templateCodes[index % templateCodes.length];
    const templateName = ["Memora Bar Ring", "Memora Signet Ring", "Memora Bypass Ring"][index % templateCodes.length];
    return { draftId: randomUUID(), templateName: index === 1 ? `${templateName} · Dấu Ấn Những Điều Mình Chưa Kể` : templateName,
      templateCode, templateVariantId: variantId, targetSize: 10 + index, standardSize: 12,
      materialName: ["Rose Gold 18K", "White Gold 18K", "Yellow Gold 18K"][index % 3],
      preview: { templateCode, variantId, stones: [] }, estimatedPrice: amount, updatedAt: new Date().toISOString(),
      configuration: { personalizationPackage: "NONE", memoryEnabled: false, gemstoneSelections: [] } };
  });
  const state = { items, removals: [], imports: 0, orderWrites: 0, reviewed: [], failRemoval: false };
  const expiresAt = new Date(Date.now() + 7200_000).toISOString();
  const code = `DC-${"a".repeat(32)}`;
  const preview = { targetSize: 12, currency: "VND", estimatedPrice: amount, personalizationPackage: "NONE",
    expiresAt, requiredCertifiedSlots: [], gemstoneCount: 0, materialName: "Rose Gold 18K",
    review: { expectedSourceRevision: "b".repeat(16), previewEstimatedPrice: amount, expiresAt, proof: "c".repeat(64) } };
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const { pathname } = new URL(req.url());
    const method = req.method();
    const json = (data, status = 200) => route.fulfill({ status, json: data });
    if (pathname === "/api/account/session") return json({ state: "signed-out" });
    if (pathname === "/api/guest/session") return json({ ready: true });
    if (pathname === "/api/guest/cart") {
      if (method === "GET") return error ? json(error, error.code === "cart-expired" ? 410 : 503)
        : json({ id: cartId, currency: "VND", items, expiresAt, totalEstimatedPrice: items.length * amount });
      const body = req.postDataJSON();
      if (method === "DELETE") {
        state.removals.push(body.draftId);
        if (state.failRemoval) return json({ code: "changed", error: "The ring has changed." }, 409);
        const index = items.findIndex(({ draftId }) => draftId === body.draftId);
        assert(index >= 0);
        items.splice(index, 1);
        return json({ draftId: body.draftId, outcome: "removed" });
      }
      if (body.action === "review") {
        const ids = body.selected.map(({ draftId }) => draftId);
        assert(ids.every((id) => items.some(({ draftId }) => draftId === id)));
        if (body.preview) {
          if (slow) await slow;
          if (changed && ids[0] === items[0]?.draftId) return json({ isValid: false, issues: [{ code: changed, draftId: ids[0] }] });
          return json({ isValid: true, currency: "VND", totalEstimatedPrice: amount });
        }
        state.reviewed.push(ids);
        return json({ isValid: true, currency: "VND", totalEstimatedPrice: ids.length * amount, checkoutTicket: `signedFixture.${"e".repeat(64)}`,
          checkoutQuote: { rings: ids.map(draftId => ({ draftId, lines: [{ componentType: "RING_BLANK", amount }] })),
            deliveryAmount: 0, finalTotal: ids.length * amount, autoFinalQuoteEligible: true } });
      }
    }
    if (pathname === "/api/guest/cart/design-code") {
      const body = req.postDataJSON();
      if (body.code !== code) return json({ error: "This Design Code has expired." }, 410);
      if (method === "POST") return json(preview);
      assert.equal(method, "PUT");
      const item = { ...items[0], draftId: randomUUID(), templateName: "Memora Imported Ring" };
      items.push(item);
      state.imports++;
      return json({ draftId: item.draftId, estimatedPrice: amount }, 201);
    }
    if (pathname === "/api/guest/orders/checkout") state.orderWrites++;
    return json({ error: "No intercepted response for this request." }, 404);
  });
  return { state, code };
}

async function matrix(page, width, height) {
  const { state } = await fixture(page);
  await go(page, "/cart");
  const items = checkboxes(page);
  const main = cartRegion(page);
  const all = page.getByRole("checkbox", { name: "Select all", exact: true });
  await expect(items).toHaveCount(6, { timeout: 45000 });
  await expect(main.getByRole("button", { name: "Checkout", exact: true })).toBeDisabled();
  if (width === 1440) await shot(page, "zero-selection-1440");
  await items.first().check();
  await expect(all).toHaveAttribute("aria-checked", "mixed");
  await expect(main.getByText("1 of 6 rings selected")).toBeVisible();
  await items.nth(1).check();
  const checkout = main.getByRole("link", { name: "Checkout (2)" });
  await expect(checkout).toBeEnabled({ timeout: 20000 });
  const selected = state.items.slice(0, 2).map(({ draftId }) => draftId);
  const href = await checkout.getAttribute("href");
  assert.deepEqual(new URL(href, base).searchParams.getAll("ring"), selected);
  const dock = page.getByRole("region", { name: "Checkout shortcut" });
  if (width < 960) await expect(dock.getByRole("link")).toHaveAttribute("href", href);
  else await expect(dock).toBeHidden();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  if (width >= 960) await expect(checkout).toBeInViewport();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await shot(page, `signature-${width}`);
  if (width === 390 || width === 320) {
    await main.evaluate(element => window.scrollBy({ top: element.getBoundingClientRect().top - 76, behavior: "instant" }));
    await shot(page, `receipt-${width}`);
  }

  const full = main.getByRole("button", { name: "View full bill" });
  const discount = line(main, "Lunar New Year discount");
  const deposit = line(main, /Estimated first deposit/);
  const total = line(main, "Estimated merchandise total");
  const expected = mode === "preview" ? checkoutPreviewPricing(selected.map(() => ({ amount, campaignEligible: true })), "preview", { state: "pending" }) : undefined;
  assert.equal(number(await total.innerText()), expected?.netMerchandiseTotal ?? 2 * amount);
  if (expected) {
    assert.equal(number(await discount.innerText()), expected.campaignDiscount);
    assert.equal(number(await deposit.innerText()), expected.firstDeposit);
  } else {
    await expect(discount).toHaveCount(0);
    await expect(deposit).toHaveCount(0);
  }
  const amounts = await main.locator("dl dd").allTextContents();
  await full.press("Enter");
  const bill = page.getByRole("dialog", { name: "Price breakdown" });
  await expect(bill.getByRole("listitem")).toHaveCount(2);
  assert.deepEqual(await bill.locator("dl dd").allTextContents(), amounts);
  await expect(bill.getByText("White Gold 18K", { exact: false })).toBeVisible();
  assert.equal(state.orderWrites, 0);
  await shot(page, `full-bill-${width}`);
  await page.keyboard.press("Escape");
  await expect(full).toBeFocused();

  if (width === 1440 || width === 390) {
    await checkout.click();
    await page.waitForURL("**/checkout?**");
    const checkoutSummary = page.getByRole("complementary").filter({ hasText: "Order summary" });
    const checkoutSubtotal = line(checkoutSummary, "Merchandise subtotal");
    await expect(checkoutSubtotal).toContainText("14.400.000", { timeout: 20000 });
    assert.deepEqual(state.reviewed.at(-1), selected);
    if (expected) {
      assert.equal(number(await line(checkoutSummary, "Lunar New Year discount").innerText()), expected.campaignDiscount);
      assert.equal(number(await line(checkoutSummary, /Merchandise estimate \(excludes delivery\)/).innerText()), expected.netMerchandiseTotal);
      assert.equal(number(await line(checkoutSummary, /Estimated deposit due today/).innerText()), expected.firstDeposit);
    }
    await shot(page, `checkout-same-selection-${width}`);
    await page.goBack({ waitUntil: "domcontentloaded" });
    await expect(items.first()).toBeChecked();
    await expect(items.nth(1)).toBeChecked();
    await expect(items.nth(2)).not.toBeChecked();
  }
  await all.click();
  await expect(all).toBeChecked();
  await expect(main.getByText("6 of 6 rings selected")).toBeVisible();
  await expect(main.getByRole("button", { name: "Checkout (6)" })).toBeDisabled();
  await full.press("Enter");
  await expect(bill.getByRole("listitem")).toHaveCount(6);
  await shot(page, `six-items-${width}`);
  await page.keyboard.press("Escape");
  await all.click();
  await expect(all).not.toBeChecked();
  await expect(main.getByRole("button", { name: "Checkout", exact: true })).toBeDisabled();
  assert.equal(state.orderWrites, 0);
  return { width, height, scenario: "layout, item selection, bill parity and eligibility", reviewRequests: state.reviewed.length };
}

async function check(name, width, height, run) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500, reducedMotion: width === 320 ? "reduce" : "no-preference" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", entry => { if (entry.type() === "error" && /hydration/i.test(entry.text())) errors.push(entry.text()); });
  try {
    const result = await run(page, width, height);
    assert.deepEqual(errors, []);
    report.push({ name, ...result, passed: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    report.push({ name, passed: false, error: String(error) });
    console.error(`FAIL ${name}`, error.stack);
    await shot(page, `failure-${name}`).catch(() => {});
    process.exitCode = 1;
  } finally { await page.close(); }
}

async function designCodeAndRemoval(page) {
  const { state, code } = await fixture(page);
  const [removed, retained, unavailable] = state.items.map(({ draftId }) => draftId);
  await go(page, "/cart");
  await expect(checkboxes(page)).toHaveCount(6, { timeout: 45000 });
  await checkboxes(page).nth(1).check();
  const firstRow = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Memora Bar Ring", exact: true }) }).first();
  const editOne = firstRow.getByRole("link", { name: "Edit design" });
  const selectedRow = checkboxes(page).nth(1).locator("xpath=ancestor::article");
  const editSelected = selectedRow.getByRole("link", { name: "Edit design" });
  for (const [edit, id] of [[editOne, removed], [editSelected, retained]]) {
    const href = new URL(await edit.getAttribute("href"), base);
    assert.equal(href.pathname, `/design/edit/${id}`);
    assert.deepEqual(new URL(href.searchParams.get("from"), base).searchParams.getAll("ring"), [retained]);
  }
  const trigger = page.getByRole("button", { name: "Add a saved design" });
  await trigger.click();
  const modal = page.getByRole("dialog", { name: "Enter a Design Code" });
  const input = modal.getByRole("textbox", { name: "Design Code" });
  await input.fill(`DC-${"b".repeat(32)}`);
  await modal.getByRole("button", { name: "Preview design" }).click();
  await expect(modal.getByRole("alert")).toContainText("expired");
  await shot(page, "design-code-error-390");
  await input.fill(code);
  await modal.getByRole("button", { name: "Preview design" }).click();
  await modal.getByRole("button", { name: "Add a copy to cart" }).click();
  await expect(modal).toBeHidden();
  await expect(checkboxes(page)).toHaveCount(7);
  await expect(checkboxes(page).nth(1)).toBeChecked();
  await expect(checkboxes(page).last()).not.toBeChecked();
  assert.equal(state.imports, 1);
  await firstRow.getByRole("button", { name: "Remove Memora Bar Ring" }).click();
  const single = page.getByRole("alertdialog", { name: "Remove Memora Bar Ring?" });
  await expect(single.getByRole("button", { name: "Keep ring" })).toBeFocused();
  await single.getByRole("button", { name: "Remove ring", exact: true }).click();
  await expect(checkboxes(page)).toHaveCount(6);
  await expect(checkboxes(page).first()).toBeChecked();
  await checkboxes(page).nth(1).check();
  await page.getByRole("button", { name: "Remove 2 selected rings" }).click();
  const bulk = page.getByRole("alertdialog", { name: "Remove 2 selected rings?" });
  await bulk.getByRole("button", { name: "Remove 2 rings", exact: true }).click();
  await expect(checkboxes(page)).toHaveCount(4);
  assert.deepEqual(state.removals, [removed, retained, unavailable]);
  return { scenario: "Code expiry and import, exact edit-return URLs, individual and selected removal" };
}

async function unavailableEstimate(page, code) {
  const { state } = await fixture(page, { count: 1, changed: code });
  await go(page, `/cart?ring=${state.items[0].draftId}`);
  const main = cartRegion(page);
  const issue = code === "PRICE_CHANGED" ? "Review the updated estimate in Edit design." : "Update the unavailable material or gemstone to continue.";
  await expect(main.getByText(issue)).toBeVisible({ timeout: 20000 });
  await expect(main.getByRole("button", { name: "Checkout (1)" })).toBeDisabled();
  await shot(page, `${code.toLowerCase()}-1280`);
}

try {
  for (const [width, height] of sizes) {
    if (process.env.RECEIPT_WIDTHS && !process.env.RECEIPT_WIDTHS.split(",").includes(String(width))) continue;
    await check(`matrix-${width}`, width, height, matrix);
  }
  if (process.env.RECEIPT_BEHAVIOR === "1") {
    await check("guest-design-code-and-removal", 390, 844, designCodeAndRemoval);
    await check("price-changed", 1280, 800, (page) => unavailableEstimate(page, "PRICE_CHANGED"));
    await check("out-of-stock", 1280, 800, (page) => unavailableEstimate(page, "OUT_OF_STOCK"));
    await check("removal-failure", 390, 844, async (page) => {
      const { state } = await fixture(page, { count: 1 });
      state.failRemoval = true;
      await go(page, "/cart");
      const remove = page.getByRole("button", { name: "Remove Memora Bar Ring" });
      await remove.click({ timeout: 20000 });
      const dialog = page.getByRole("alertdialog", { name: "Remove Memora Bar Ring?" });
      await dialog.getByRole("button", { name: "Remove ring", exact: true }).click();
      await expect(dialog.getByRole("alert")).toContainText("Review your cart");
      assert.deepEqual(state.removals, [state.items[0].draftId]);
      await shot(page, "removal-failure-390");
      await page.keyboard.press("Escape");
      await expect(checkboxes(page)).toHaveCount(1);
    });
    await check("empty", 390, 844, async (page) => {
      await fixture(page, { count: 0 });
      await go(page, "/cart");
      await expect(page.getByRole("heading", { name: "Your bag is empty." })).toBeVisible({ timeout: 20000 });
      await expect(cartRegion(page)).toHaveCount(0);
      await shot(page, "empty-390");
    });
    await check("guest-expired", 320, 700, async (page) => {
      await fixture(page, { error: { code: "cart-expired", error: "The guest cart expired." } });
      await go(page, "/cart");
      await expect(page.getByRole("button", { name: "Start a new guest session" })).toBeVisible({ timeout: 20000 });
      await shot(page, "guest-expired-320");
    });
  }
} finally {
  await browser.close();
  await writeFile(join(out, "manifest.json"), JSON.stringify(report, null, 2));
}
