import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";

const [base, output, group = "studio"] = process.argv.slice(2);
assert(base && output && ["localhost", "127.0.0.1"].includes(new URL(base).hostname));
assert(["studio", "capacity"].includes(group));
await mkdir(output, { recursive: true });
const ringId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const variantId = "22000000-0000-4000-8000-000000000004";
const preset = `/design/${ringId}?collection=aurelia&preset=1&package=NONE&size=12`;
const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [430, 932], [390, 844], [360, 800], [320, 700]];
const browser = await chromium.launch({ channel: process.env.MEMORA_STUDIO_QA_BROWSER ?? "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const manifest = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const goto = (page, path) => page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 150_000 });
const shot = (page, width, name) => page.screenshot({ path: join(output, `${width}-${name}.png`), animations: "disabled" });

async function studio(page, width) {
  const draftId = randomUUID();
  const account = { id: randomUUID(), email: "customer@example.invalid", fullName: "QA Studio" };
  const writes = { add: 0, edit: 0 };
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const read = request.method() === "GET";
    const json = (data, status = 200) => route.fulfill({ status, json: data });
    if (path === "/api/account/session") return json({ state: "signed-in", account });
    if (path === "/api/catalog/estimate") return json({ currency: "VND", estimatedTotal: 7_200_000,
      breakdown: { baseBlankPrice: 7_200_000, personalizationFee: 0, resizeFee: 0 } });
    if (path === "/api/account/cart/items" && !read) { writes.add++; return route.abort("failed"); }
    if (path === "/api/account/cart/design") {
      if (!read) { writes.edit++; return json({ error: "The saved Cart design was not updated." }, 409); }
      return json({
        ring: { templateId: ringId, templateCode: "BAR_001_SW", name: "Memora Bar Ring",
          variants: [{ id: variantId, materialName: "Yellow Gold 18K", materialCode: "YG18K", standardSize: 12, minSize: 10, maxSize: 14, inStock: true }],
          packages: ["NONE", "SOUNDWAVE"], standardStones: [], certifiedSlots: [] },
        seed: { draftId, revision: "2026-12-17T00:00:00.000Z", variantId, targetSize: 12,
          personalizationPackage: "NONE", memoryEnabled: false, gemstones: [] },
      });
    }
    if (path === "/api/account/cart" && read) return json({ cart: { items: [], totalEstimatedPrice: 0 } });
    return json({ error: "No fixture response for this operation." }, 404);
  });
  await goto(page, preset);
  await expect(page.getByRole("tab", { name: "Configure" })).toBeVisible({ timeout: 55_000 });
  await button(page, "Review design").click();
  await expect(button(page, "Add to bag")).toBeEnabled({ timeout: 35_000 });
  await shot(page, width, "preset-ready");
  const back = page.getByRole("link", { name: "Back to product" });
  await back.click();
  const complete = page.getByRole("dialog", { name: "Keep your design?" });
  await expect(complete).toBeVisible();
  await expect(complete.getByRole("button", { name: "Save draft & leave" })).toBeVisible();
  await expect(complete.getByRole("button", { name: "Add to bag & leave" })).toBeVisible();
  await expect(complete.getByRole("heading")).toBeFocused();
  await shot(page, width, "leave-complete");
  await page.keyboard.press("Escape");
  await expect(complete).toBeHidden();
  await expect(back).toBeFocused();
  assert.equal(writes.add, 0);

  await button(page, "Add to bag").click();
  await expect.poll(() => writes.add).toBe(1);
  await expect(page.getByText(/Check your cart before|could not be confirmed|Check your .*cart.* to confirm/i).first()).toBeVisible();
  await back.click();
  const uncertain = page.getByRole("dialog", { name: "Check your cart", exact: true });
  await expect(uncertain.getByRole("button", { name: "Keep draft & check cart", exact: true })).toBeVisible();
  await expect(uncertain.getByRole("button", { name: "Add to bag & leave" })).toHaveCount(0);
  await shot(page, width, "leave-uncertain");
  await page.keyboard.press("Escape");
  await expect(back).toBeFocused();
  assert.equal(writes.add, 1);

  await goto(page, `/design/edit/${draftId}?scope=account`);
  await expect(page.getByRole("heading", { name: "Memora Bar Ring", exact: true })).toBeVisible({ timeout: 55_000 });
  await button(page, "Size 13").press("Enter");
  await expect(page.getByRole("region", { name: "Pricing and review" })).toContainText(/7[.\s]200[.\s]000/);
  const cartReturn = page.getByRole("link", { name: "Back to cart" });
  await cartReturn.click();
  const edit = page.getByRole("dialog", { name: "Save your changes?" });
  await expect(edit.getByRole("button", { name: "Keep cart item unchanged" })).toBeVisible();
  await shot(page, width, "leave-edit");
  await page.keyboard.press("Escape");
  await expect(cartReturn).toBeFocused();
  assert.deepEqual(writes, { add: 1, edit: 0 });
}

async function capacity(page, width, scope) {
  const amount = 7_200_000;
  const cartId = randomUUID();
  const account = { id: randomUUID(), email: "customer@example.invalid", fullName: "QA Cart" };
  const digest = "a".repeat(64);
  const items = Array.from({ length: 25 }, (_, index) => {
    const personalizationPackage = ["NONE", "FINGERPRINT", "SOUNDWAVE"][index % 3];
    return { draftId: randomUUID(), templateName: `Memora Ring ${index + 1}`, templateCode: "BAR_001_SW", templateVariantId: variantId,
      targetSize: 12, standardSize: 12, materialName: "Yellow Gold 18K", estimatedPrice: amount, personalizationPackage,
      memoryEnabled: false, hasMaintenance: false, gemstoneCount: 0, reviewKey: digest, updatedAt: new Date().toISOString(),
      configuration: { personalizationPackage, memoryEnabled: false, gemstoneSelections: [] } };
  });
  const cart = { id: cartId, currency: "VND", items, totalEstimatedPrice: items.length * amount };
  const writes = [];
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const read = request.method() === "GET";
    const json = (data, status = 200) => route.fulfill({ status, json: data });
    if (path === "/api/account/session") return json(scope === "account" ? { state: "signed-in", account } : { state: "signed-out" });
    if (path === "/api/guest/session") return json({ ready: true });
    if (path === `/api/${scope}/cart`) {
      if (read) return json(scope === "account" ? { cart } : cart);
      if (request.postDataJSON()?.preview) return json({ isValid: true, currency: "VND", totalEstimatedPrice: amount });
    }
    if (!read) writes.push(path);
    return json({ error: "No write was configured in this fixture." }, 404);
  });
  await goto(page, "/cart");
  const rows = page.getByRole("checkbox", { name: /^Select Memora Ring/ });
  await expect(rows).toHaveCount(25, { timeout: 55_000 });
  const bill = page.getByRole("complementary", { name: "Cart summary and tools" }).locator("[data-presentation=cart]");
  for (const count of [1, 3, 6, 24, 25]) {
    const selected = await rows.evaluateAll((inputs) => inputs.filter((input) => input.checked).length);
    for (let index = selected; index < count; index++) await rows.nth(index).check();
    await expect(bill.getByText(`${count} of 25 rings selected`, { exact: true })).toBeVisible();
    if (count === 1) await expect(bill.getByRole("link", { name: "Checkout (1)" })).toBeEnabled();
    else {
      await expect(bill.getByRole("button", { name: `Checkout (${count})` })).toBeDisabled();
      await expect(bill.getByText(count === 25 ? /exceeds the checkout request capacity/ : /awaiting support from the order service/)).toBeVisible();
    }
  }
  await bill.getByRole("button", { name: "View full bill" }).click();
  const expanded = page.getByRole("dialog", { name: "Price breakdown" });
  await expect(expanded.getByRole("listitem")).toHaveCount(25);
  await shot(page, width, `${scope}-25-ring-bill`);
  await page.keyboard.press("Escape");
  await expect(bill.getByText("25 of 25 rings selected")).toBeVisible();
  assert.deepEqual(writes, []);
}

try {
  for (const [width, height] of viewports) {
    if (process.env.P3_WIDTHS && !process.env.P3_WIDTHS.split(",").includes(String(width))) continue;
    for (const scope of group === "capacity" ? ["guest", "account"] : ["account"]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: width <= 430, reducedMotion: width === 320 ? "reduce" : "no-preference" });
      try {
        if (group === "capacity") await capacity(page, width, scope);
        else await studio(page, width);
        manifest.push({ group, width, height, scope, passed: true });
        console.log(`PASS ${group} ${scope} ${width}`);
      } catch (error) {
        manifest.push({ group, width, height, scope, passed: false, error: String(error) });
        console.error(`FAIL ${group} ${scope} ${width}`, error);
        await shot(page, width, `failure-${scope}`).catch(() => {});
        process.exitCode = 1;
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
  await writeFile(join(output, "manifest.json"), JSON.stringify(manifest, null, 2));
}
