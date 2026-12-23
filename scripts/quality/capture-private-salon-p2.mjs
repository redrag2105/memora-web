import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";

const [base, output, group = "recovery"] = process.argv.slice(2);
assert(base && output && ["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Use a local Memora runtime.");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "msedge" });
const report = [];
const go = (page, path) => page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 90000 });
const shot = (page, width, name) => page.screenshot({ path: join(output, `${width}-${name}.png`), animations: "disabled" });
const footer = (page) => page.locator("[data-storefront-footer]");

async function fixture(page) {
  const account = { id: randomUUID(), email: "customer@example.invalid", fullName: "Dấu Ấn Nguyễn Hoàng Ánh" };
  const orders = [1, 2].map((index) => ({ id: randomUUID(), orderNo: `P2-QA-00${index}`, status: "COMPLETED",
    totalAmount: 7_200_000 + index, currency: "VND", ringCount: 1, createdAt: "2026-12-23T03:00:00Z" }));
  const shared = { account: false, requestIds: [] };
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const { pathname, searchParams } = new URL(req.url());
    const json = (body, status = 200) => route.fulfill({ json: body, status });
    if (pathname === "/api/account/session") return json(shared.account ? { state: "signed-in", account } : { state: "signed-out" });
    if (pathname === "/api/account/forgot-password") {
      assert.deepEqual(req.postDataJSON(), { email: account.email });
      return json({ accepted: true });
    }
    if (pathname === "/api/account/guest-orders/sync") {
      if (req.method() === "POST") {
        const { requestId, review } = req.postDataJSON();
        assert.equal(review, "a".repeat(64));
        shared.requestIds.push(requestId);
        await new Promise((resolve) => setTimeout(resolve, 850));
        return shared.requestIds.length === 1 ? json({ error: "We could not verify the order link." }, 503) : json({ synced: true });
      }
      if (!searchParams.has("page")) return json({ status: "PENDING", orderCount: orders.length });
      const pageNo = Number(searchParams.get("page"));
      return json({ orders: [orders[pageNo - 1]], page: pageNo, total: orders.length, totalPages: orders.length, review: "a".repeat(64) });
    }
    return json({ error: "No response configured for this QA request." }, 404);
  });
  return shared;
}

async function recovery(page, width) {
  const state = await fixture(page);
  await go(page, "/account/reset-password");
  await expect(page.getByText(/This reset link is unavailable/)).toBeVisible({ timeout: 25000 });
  await expect(footer(page)).toHaveAttribute("data-storefront-footer", "micro");
  await shot(page, width, "reset-link-unavailable");
  await go(page, "/forgot-password?next=%2Fcart");
  await expect(page.getByRole("heading", { name: "Forgot password" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", /next=%2Fcart/);
  await shot(page, width, "forgot-password");
  const recoveryAccepted = page.getByText(/If an account can be recovered/);
  await expect(async () => {
    if (await recoveryAccepted.isVisible()) return;
    await page.getByRole("textbox", { name: "Email address" }).fill("customer@example.invalid", { timeout: 1500 });
    await page.getByRole("button", { name: "Send reset link" }).click({ timeout: 1500 });
    await expect(recoveryAccepted).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20000 });
  await shot(page, width, "forgot-password-accepted");
  await go(page, "/design/shared");
  await expect(page.getByRole("heading", { name: "This shared link is unavailable" })).toBeVisible();
  await expect(footer(page)).toHaveAttribute("data-storefront-footer", "micro");
  await shot(page, width, "invalid-shared-design");
  await go(page, "/p2-nonexistent-customer-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await shot(page, width, "not-found");
  await go(page, "/profile/guest-orders?next=%2Forder-status");
  await expect(page.getByRole("link", { name: "Sign in to review guest orders" })).toBeVisible();
  await expect(footer(page)).toHaveAttribute("data-storefront-footer", "micro");
  state.account = true;
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText("P2-QA-001", { exact: true })).toBeVisible();
  await shot(page, width, "guest-order-linking");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("P2-QA-002", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sync these orders" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Link these guest orders?" });
  await expect(dialog.getByRole("button", { name: "Keep reviewing" })).toBeFocused();
  await shot(page, width, "guest-order-confirmation");
  await dialog.getByRole("button", { name: "Link orders" }).click();
  await expect(dialog).toHaveAttribute("aria-busy", "true");
  await page.keyboard.press("Escape");
  await shot(page, width, "guest-order-pending");
  await expect(dialog.getByRole("alert")).toContainText("could not verify");
  assert.equal(state.requestIds.length, 1);
  await shot(page, width, "guest-order-failure");
  await dialog.getByRole("button", { name: "Link orders" }).click();
  await expect(page.getByText("Your guest orders are now linked to your account.")).toBeVisible();
  assert.equal(state.requestIds.length, 2);
  assert.equal(state.requestIds[0], state.requestIds[1]);
  await expect(page.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "/order-status");
  await shot(page, width, "guest-order-linked");
}

async function commerce(page, width) {
  const amount = 7_200_000;
  const digest = (character) => character.repeat(64);
  const account = { id: randomUUID(), email: "customer@example.invalid", fullName: "QA Customer" };
  const product = { templateName: "Memora Bar Ring · Dấu Ấn Nguyễn Hoàng Ánh", materialName: "Rose Gold 18K",
    templateCode: "BAR_001_SW", targetSize: 12, estimatedPrice: amount, personalizationPackage: "NONE",
    memoryEnabled: false, hasMaintenance: false, gemstoneCount: 0 };
  const saved = { ...product, draftId: randomUUID(), reviewKey: digest("a"), removeKey: digest("b") };
  const guest = { ...saved, draftId: randomUUID(), targetSize: 14, templateName: "Memora Guest Ring" };
  const cartId = randomUUID();
  const codeLink = randomUUID();
  const previewLink = randomUUID();
  const expiresAt = new Date(Date.now() + 1800_000).toISOString();
  const counts = { transfers: 0, revocations: 0 };
  let moved = false;
  const cart = () => ({ cart: { id: cartId, items: moved ? [saved, guest] : [saved], totalEstimatedPrice: moved ? 2 * amount : amount },
    claimKey: digest("c") });
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    if (path === "/api/account/session") return json({ state: "signed-in", account });
    if (path === "/api/account/cart") return method === "GET" ? json(cart()) : json({ isValid: true, totalEstimatedPrice: amount });
    if (path === "/api/guest/cart/claim") {
      if (method === "GET") return json(moved ? { items: [] } : { items: [guest], revision: digest("d") });
      assert.equal(request.headers()["x-cart-claim-review"], `${digest("c")}.${digest("d")}`);
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/account/cart/claim") {
      assert.equal(request.headers()["x-cart-claim-review"], `${digest("c")}.${digest("d")}`);
      counts.transfers++;
      await new Promise((resolve) => setTimeout(resolve, 900));
      if (counts.transfers === 1) return json({ error: "The transfer could not be verified." }, 503);
      moved = true;
      return json({ ...cart(), guest: { items: [], revision: digest("e") }, moved: 1, repriced: 0 });
    }
    if (path === "/api/account/cart/design-code/manage" || path === "/api/account/cart/preview-link") {
      const preview = path.endsWith("preview-link");
      const linkId = preview ? previewLink : codeLink;
      assert.equal(request.postDataJSON().draftId, saved.draftId);
      if (method === "POST") return json({ linkId, code: preview ? `memora-3d-${"a".repeat(24)}` : `DC-${"a".repeat(32)}`, expiresAt }, 201);
      assert.equal(method, "DELETE");
      assert.equal(request.postDataJSON().linkId, linkId);
      counts.revocations++;
      await new Promise((resolve) => setTimeout(resolve, 900));
      return counts.revocations === 1 ? json({ error: "The revocation could not be verified." }, 503) : json({ success: true });
    }
    return json({ error: "No response configured for this QA request." }, 404);
  });

  await go(page, "/cart");
  await expect(footer(page)).toHaveAttribute("data-storefront-footer", "essential");
  const transfer = page.locator("summary", { hasText: "1 ring saved on this device" });
  const move = page.getByRole("button", { name: "Move guest rings" });
  await transfer.click();
  await move.click();
  const moveDialog = page.getByRole("alertdialog", { name: "Move guest rings to your account?" });
  const moveAction = moveDialog.getByRole("button", { name: "Move rings", exact: true });
  await expect(moveDialog.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  await shot(page, width, "cart-transfer");
  await moveAction.evaluate((button) => { button.click(); button.click(); });
  await expect(moveDialog).toHaveAttribute("aria-busy", "true");
  await page.keyboard.press("Escape");
  await shot(page, width, "cart-transfer-pending");
  await expect(moveDialog.getByRole("alert")).toHaveText("The transfer could not be verified.");
  assert.equal(counts.transfers, 1);
  await expect(moveAction).toBeDisabled();
  await shot(page, width, "cart-transfer-failed");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alert").filter({ hasText: "The transfer could not be verified." })).toBeFocused();
  await page.getByRole("button", { name: "Retry cart check" }).click();
  await move.click();
  await moveAction.click();
  await expect(moveDialog).toBeHidden();
  await expect(page.getByRole("heading", { name: "Your shopping bag" })).toBeFocused();
  const notification = page.locator("[data-sonner-toast]", { hasText: "1 ring was moved to your account cart." });
  await expect(notification).toBeVisible();
  await expect(notification).toHaveAttribute("data-type", "success");
  if (width <= 430) {
    const dock = await page.locator("[data-cart-dock]").boundingBox();
    const toast = await notification.boundingBox();
    assert(dock && toast && toast.y + toast.height <= dock.y, "Toast clears the Cart action dock.");
  }
  await shot(page, width, "cart-transfer-toast");
  await notification.getByRole("button", { name: "Dismiss notification" }).click();
  await expect(notification).toBeHidden();

  const options = page.getByRole("button", { name: `Ring options for ${product.templateName}` });
  await options.click();
  await page.getByRole("menuitem", { name: "Share design" }).click();
  const share = page.getByRole("dialog", { name: "Share design" });
  await share.getByRole("button", { name: "Create design code" }).click();
  await share.getByRole("button", { name: "Revoke code" }).click();
  const revoke = page.getByRole("alertdialog", { name: "Revoke this Design Code?" });
  await expect(revoke.getByRole("button", { name: "Keep code" })).toBeFocused();
  await shot(page, width, "revoke-design-code");
  const revokeAction = revoke.getByRole("button", { name: "Revoke code" });
  await revokeAction.evaluate((button) => { button.click(); button.click(); });
  await expect(revoke).toHaveAttribute("aria-busy", "true");
  await page.keyboard.press("Escape");
  await expect(revoke.getByRole("alert")).toHaveText("The revocation could not be verified.");
  assert.equal(counts.revocations, 1);
  await shot(page, width, "revoke-design-code-failed");
  await revokeAction.click();
  await expect(revoke).toBeHidden();
  await expect(share.getByRole("button", { name: "Create design code" })).toBeFocused();
  await share.getByRole("button", { name: "Create view-only link" }).click();
  await share.getByRole("button", { name: "Revoke link" }).click();
  const revokePreview = page.getByRole("alertdialog", { name: "Revoke this preview link?" });
  await shot(page, width, "revoke-shared-link");
  await revokePreview.getByRole("button", { name: "Revoke link" }).click();
  await expect(share.getByRole("button", { name: "Create view-only link" })).toBeFocused();
  assert.deepEqual(counts, { transfers: 2, revocations: 3 });
  await page.keyboard.press("Escape");
  await expect(share).toBeHidden();
  await expect(options).toBeFocused();
  assert.equal(await page.evaluate(() => document.body.style.pointerEvents), "");
}

async function storefront(page, width) {
  const amount = 7_200_000;
  const cartId = randomUUID();
  const draftId = randomUUID();
  let configured;
  let writes = 0;
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    if (path === "/api/account/session") return json({ state: "signed-out" });
    if (path === "/api/guest/session") return json({ ready: true });
    if (path === "/api/catalog/estimate") return json({ currency: "VND", estimatedTotal: amount,
      breakdown: { baseBlankPrice: amount, personalizationFee: 0, resizeFee: 0 } });
    if (path === "/api/guest/cart" && method === "POST") {
      const selection = request.postDataJSON();
      if (selection.action === "review") return json({ isValid: true, currency: "VND", totalEstimatedPrice: amount });
      assert.equal(selection.personalizationPackage, "NONE");
      assert.equal(selection.estimatedPrice, amount);
      const { templateCode, variantId, targetSize } = selection;
      configured = { draftId, templateName: "Memora Signet Ring", materialName: "Rose Gold 18K", estimatedPrice: amount,
        templateCode, templateVariantId: variantId, targetSize, standardSize: 12, updatedAt: new Date().toISOString(),
        configuration: { personalizationPackage: "NONE", memoryEnabled: false, gemstoneSelections: [] } };
      writes++;
      return json({ draftId, estimatedPrice: amount }, 201);
    }
    if (path === "/api/guest/cart" && method === "GET") return json({ id: cartId, currency: "VND",
      items: configured ? [configured] : [], totalEstimatedPrice: configured ? amount : 0 });
    return json({ error: "No response configured for this QA request." }, 404);
  });
  await go(page, "/collection/aurelia/9898929b-c9aa-4136-aecb-345098ee3d7c");
  const advice = page.getByRole("button", { name: "Get Advice", exact: true });
  const adviceDialog = page.getByRole("dialog", { name: "Talk to MEMORA" });
  await expect(async () => {
    if (await adviceDialog.isVisible()) return;
    await advice.click({ timeout: 5000 });
    await expect(adviceDialog).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 30000 });
  await shot(page, width, "product-advice");
  await page.keyboard.press("Escape");
  await expect(advice).toBeFocused();
  await page.getByRole("button", { name: "Size 12", exact: true }).click({ timeout: 30000 });
  const bag = page.getByRole("button", { name: "Add to bag", exact: true });
  await bag.click();
  const notification = page.locator("[data-sonner-toast]", { hasText: "Added to your bag." });
  await expect(notification).toBeVisible();
  if (width >= 1280) {
    await expect.poll(async () => {
      const toast = await notification.boundingBox();
      const chrome = await page.locator("[data-lunar-marquee]:visible, [data-storefront-navbar]:visible").evaluateAll(
        (elements) => Math.max(...elements.map((element) => element.getBoundingClientRect().bottom)));
      return toast ? toast.y - chrome : -1;
    }, { message: "Desktop toast clears the storefront header and marquee." }).toBeGreaterThanOrEqual(0);
  }
  await shot(page, width, "product-add-to-bag-toast");
  await notification.getByRole("button", { name: "View bag" }).click();
  await expect(page).toHaveURL(new RegExp(`/cart\\?ring=${draftId}`), { timeout: 30000 });
  assert.equal(writes, 1);
}

async function studio(page, width) {
  const account = { id: randomUUID(), email: "studio@example.invalid", fullName: "QA Studio" };
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/account/session") return route.fulfill({ json: { state: "signed-in", account } });
    if (path === "/api/catalog/estimate") return route.fulfill({ json: { currency: "VND", estimatedTotal: 7_200_000,
      breakdown: { baseBlankPrice: 7_200_000, personalizationFee: 0, resizeFee: 0 } } });
    return route.fulfill({ status: 404, json: { error: "No response configured for this QA request." } });
  });
  // An unavailable device draft forces the real Studio exit guard without a save or Cart write.
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("memora:studio-draft:")) throw new DOMException("QA storage is full", "QuotaExceededError");
      return setItem.call(this, key, value);
    };
  });
  await go(page, "/design/044cd74f-3d57-46d6-8d6e-08ab9d674b0e?collection=aurelia&preset=1&package=NONE");
  await page.getByRole("tab", { name: "Customize" }).click({ timeout: 35000 });
  const prompt = page.getByRole("textbox", { name: "Design prompt" });
  await prompt.fill("Dấu ấn test thiết kế đang chỉnh sửa");
  const back = page.getByRole("link", { name: "Back to product" });
  await back.click();
  const dialog = page.getByRole("dialog", { name: "Keep your unfinished design?" });
  await expect(dialog.getByRole("button", { name: "Save draft & leave" })).toBeVisible();
  await expect(footer(page)).toHaveCount(0);
  await shot(page, width, "real-studio-unsaved");
  await dialog.getByRole("button", { name: "Save draft & leave" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await shot(page, width, "real-studio-save-failure");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(back).toBeFocused();
  await expect(prompt).toHaveValue("Dấu ấn test thiết kế đang chỉnh sửa");
}

async function payment(page, width) {
  const orderId = randomUUID();
  const attemptId = randomUUID();
  const amount = 4_000_000;
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 900_000).toISOString();
  const privateQrFixture = "00020101021238560010A0000007270126000697042201121133666688880208QRIBFTTA5303704540740000005802VN62150811MEMORA TEST6304EADF";
  let confirmed = false;
  let writes = 0;
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    const json = (data, status = 200) => route.fulfill({ json: data, status });
    if (pathname === "/api/account/session") return json({ state: "signed-out" });
    if (pathname === "/api/guest/session") return json({ ready: true });
    if (pathname === "/api/guest/orders/payment") {
      if (request.method() !== "GET") { writes++; return json({ error: "No writes in this fixture." }, 403); }
      assert.equal(searchParams.get("order"), orderId);
      return confirmed ? json({ state: "confirmed", stage: "DEPOSIT_P1", amount, attemptId })
        : json({ state: "review", stage: "DEPOSIT_P1", amount, pending: true, snapshot: "a".repeat(64),
          checkout: { url: "https://pay.payos.vn/web/pl_fixture", expiresAt, attemptId, qrCode: privateQrFixture } });
    }
    if (pathname === "/api/guest/orders") {
      assert.equal(searchParams.get("order"), orderId);
      if (searchParams.has("receipt")) {
        assert.equal(searchParams.get("receipt"), attemptId);
        return json({ orderId, paymentId: attemptId, receipt: { state: "ready", value: {
          receiptNo: "QA-RECEIPT-001", amount, currency: "VND", paymentMethod: "PAYOS", completedAt: now, issuedAt: now,
        } } });
      }
      if (searchParams.has("invoice")) return json({ orderId, invoice: { state: "ready", value: {
        invoiceNo: "QA-INVOICE-001", issuedAt: now, currency: "VND", totalAmount: amount * 2,
        totalPaidAmount: amount, remainingAmount: amount,
      } } });
      return json({ order: { id: orderId, orderNo: "QA-ORDER-001", status: "AWAITING_P1", createdAt: now, updatedAt: now },
        rings: [{ itemNo: 1, templateName: "Memora Bar Ring" }], paymentsAvailable: true, quotes: { state: "unavailable" } });
    }
    return json({ error: "No response configured for this QA request." }, 404);
  });
  await go(page, `/checkout?deposit=${orderId}&scope=guest`);
  await expect(page.getByRole("img", { name: "PayOS bank transfer QR code" })).toBeVisible();
  await expect(footer(page)).toHaveCount(0);
  await shot(page, width, "deposit-resumed");
  const transfer = page.getByRole("button", { name: "Transfer details" });
  await transfer.click();
  const bank = page.getByRole("dialog", { name: "Bank transfer details" });
  await expect(bank.getByText(/4[.\s]000[.\s]000/)).toBeVisible();
  await shot(page, width, "bank-transfer-details");
  await page.keyboard.press("Escape");
  await expect(transfer).toBeFocused();
  confirmed = true;
  await page.getByRole("button", { name: "Check payment status" }).click();
  await expect(page.getByText("Deposit received", { exact: true })).toBeVisible();
  await expect(page.getByText("Remaining balance", { exact: true })).toBeVisible();
  await expect(footer(page)).toHaveCount(0);
  await shot(page, width, "checkout-complete");
  const receiptTrigger = page.getByRole("button", { name: "View receipt" });
  await receiptTrigger.click();
  const receipt = page.getByRole("dialog", { name: "Payment receipt" });
  await expect(receipt.getByText("QA-RECEIPT-001")).toBeVisible();
  await expect(receipt.getByText("QA-ORDER-001")).toBeVisible();
  await shot(page, width, "payment-receipt");
  await page.keyboard.press("Escape");
  await expect(receiptTrigger).toBeFocused();
  await expect(page.getByRole("link", { name: /order/i }).first()).toHaveAttribute("href", /\/order-status\?/);
  assert.equal(writes, 0);
}

async function notificationComponents(page) {
  await go(page, "/demo/atelier-folio");
  for (const tone of ["success", "info", "warning", "error", "loading"]) {
    await page.getByRole("button", { name: `Show ${tone} toast` }).click();
    const notification = page.locator(`[data-sonner-toast][data-type="${tone}"]`);
    await expect(notification).toBeVisible();
    await expect(notification.locator("[data-icon] svg")).toBeVisible();
    if (tone !== "loading") {
      const dismiss = notification.getByRole("button", { name: "Dismiss notification" });
      const target = await dismiss.boundingBox();
      assert(target && target.width >= 44 && target.height >= 44);
      await dismiss.click();
      await expect(notification).toBeHidden();
    }
  }
  await expect(page.getByRole("region", { name: /Notifications/ })).toHaveCount(1);
}

try {
  const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [430, 932], [390, 844], [360, 800], [320, 700]];
  for (const [width, height] of viewports) {
    if (process.env.P2_WIDTHS && !process.env.P2_WIDTHS.split(",").includes(String(width))) continue;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width <= 430,
      reducedMotion: width === 320 ? "reduce" : "no-preference" });
    try {
      if (group === "recovery") await recovery(page, width);
      else if (group === "commerce") await commerce(page, width);
      else if (group === "storefront") await storefront(page, width);
      else if (group === "studio") await studio(page, width);
      else if (group === "payment") await payment(page, width);
      else if (group === "notification-components") await notificationComponents(page);
      else if (group === "service-unavailable") {
        await go(page, "/collection/aurelia/9898929b-c9aa-4136-aecb-345098ee3d7c");
        await expect(page.getByRole("heading", { name: "We couldn’t open this page" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
        await shot(page, width, "catalog-unavailable");
      }
      else if (group === "guards") {
        for (const pathname of ["/demo/atelier-folio", "/demo/atelier-folio?workspace=1", "/qa/custom-dossier", "/qa/geometry",
          "/qa/geometry/technical", "/qa/geometry/model/band", "/demo/webar"]) {
          const response = await page.request.get(base + pathname, { maxRedirects: 0 });
          assert.equal(response.status(), 404, pathname);
          assert.equal(await response.text(), "", pathname);
        }
      } else throw new Error(`Unknown verification group: ${group}`);
      report.push({ width, height, group, passed: true });
      console.log(`PASS ${group} ${width}`);
    } catch (error) {
      report.push({ width, height, group, passed: false, failure: String(error) });
      if (group !== "notification-components") await shot(page, width, "failure").catch(() => {});
      console.error(error);
      process.exitCode = 1;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  await writeFile(join(output, "manifest.json"), JSON.stringify(report, null, 2));
}
