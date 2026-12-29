import { expect, test } from "@playwright/test";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";
const id = "baaaaaaa-0000-4000-a000-000000000012";
const date = "2026-12-19T08:00:00Z";
const ready = { state: "ready", value: [] };
const variantId = "daaaaaaa-0000-4000-a000-000000000011";
const templateCode = "BAR_001_SW";
const materialName = "Yellow Gold 18K";

test("store pickup separates balance due from collection and does not offer a booking", async ({ page }) => {
  let remaining = 500000;
  await page.route("**/api/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/account/session") return route.fulfill({ json: {
      state: "signed-in", account: { id: "test", email: "orders@example.test", fullName: "QA" },
    } });
    if (url.pathname !== "/api/account/orders") return route.fulfill({ status: 404, json: {} });
    if (url.searchParams.has("pickup")) return route.fulfill({ json: {
      status: "NOT_STARTED", booking: { dates: ["2027-01-01"], snapshot: "a".repeat(64) },
    } });
    if (url.searchParams.has("timeline")) return route.fulfill({ json: { events: [{ code: "ORDER_CREATED", occurredAt: date }] } });
    return route.fulfill({ json: {
      order: { id, orderNo: "ORD-QA-12", status: "READY_FOR_HANDOVER", createdAt: date, updatedAt: date, fulfillmentMode: "PICKUP" },
      rings: [{ id: variantId, itemNo: 1, templateName: "Memora Bar", materialName }],
      quotes: ready, confirmations: ready, consents: ready, payments: ready, personalizationSources: ready,
      nextPayment: { state: "absent" }, storeHandoverStatusAvailable: true,
      invoice: { state: "ready", value: {
        invoiceNo: "INV-QA-12", orderNo: "ORD-QA-12", issuedAt: date, currency: "VND",
        totalAmount: 1000000, totalPaidAmount: 1000000 - remaining, remainingAmount: remaining,
        items: [{ componentType: "RING", description: "Ring", quantity: 1, unitAmount: 1000000, lineAmount: 1000000 }],
      } },
    } });
  });
  await page.goto(origin + "/orders?order=" + id, { waitUntil: "domcontentloaded" });
  const pickup = page.locator('[aria-labelledby="receiving-title"]');
  await expect(pickup).toContainText("Balance due");
  await expect(pickup.locator('svg[data-scene="Balance due"]')).toBeVisible();
  await expect(pickup).not.toContainText("Ready for pickup");
  remaining = 0;
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(pickup).toContainText("Ready for pickup");
  await expect(pickup.locator('svg[data-scene="Ready for pickup"]')).toBeVisible();
  await expect(pickup.locator('svg[data-scene] image[href="/brand/memora-symbol.webp"]')).toHaveCount(1);
  await expect(page.getByText("No store handover is currently recorded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Book pickup" })).toHaveCount(0);
});

for (const count of [1, 7]) {
  test(`order tray with ${count} ring${count === 1 ? "" : "s"} shares geometry and respects page boundaries`, async ({ page }) => {
    let downloads = 0;
    const rings = Array.from({ length: count }, (_, i) => ({
      id: "caaaaaaa-0000-4000-a000-00000000002" + i, itemNo: i + 1, templateName: "Nhẫn Dấu Ấn",
      materialName, preview: { templateCode, variantId, stones: [] },
    }));
    await page.route("https://cdn.memora.style/models/house-bar.glb", route => {
      downloads++;
      return route.fulfill({ path: "public/showcase/atelier/house-bar.glb", contentType: "model/gltf-binary",
        headers: { "Access-Control-Allow-Origin": "*" } });
    });
    await page.route("**/api/**", route => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/account/session") return route.fulfill({ json: {
        state: "signed-in", account: { id: "test", email: "orders@example.test", fullName: "QA" },
      } });
      if (url.pathname === "/api/catalog/cart-images") return route.fulfill({ json: {
        templateId: rings[0].id, name: "Bar ring", templateCode, modelUrl: "https://cdn.memora.style/models/house-bar.glb",
        variants: [{ id: variantId, materialName, standardSize: 12, minSize: 8, maxSize: 18 }], packages: [], certifiedSlots: [],
      } });
      if (url.pathname === "/api/account/orders") {
        if (url.searchParams.has("timeline")) return route.fulfill({ json: { events: [{ code: "ORDER_CREATED", occurredAt: date }] } });
        return route.fulfill({ json: {
          order: { id, orderNo: "ORD-QA-12", status: "COMPLETED", createdAt: date, updatedAt: date, fulfillmentMode: "DELIVERY" },
          rings, quotes: ready, confirmations: ready, consents: ready, payments: ready, personalizationSources: ready,
          nextPayment: { state: "absent" }, invoice: { state: "absent" }, storeHandoverStatusAvailable: false,
        } });
      }
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto(origin + "/orders?order=" + id, { waitUntil: "domcontentloaded" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const tray = page.locator("#order-rings");
    const models = tray.locator("[data-rotatable=true] canvas");
    await expect(page.locator("[data-order-scene-ready] [data-rotatable=true]")).toBeVisible({ timeout: 30000 });
    await expect(button("Order summary")).toHaveCount(0);
    await button("View details").click();
    await tray.scrollIntoViewIfNeeded();
    await expect(models).toHaveCount(Math.min(3, count));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await expect(tray.getByRole("button", { name: "Start a claim for ring 1" })).toHaveCSS("text-decoration-line", "none");
    if (count === 1) await expect(button("Next rings")).toHaveCount(0);
    else {
      await expect(button("Previous rings")).toBeDisabled();
      await button("Next rings").press("Enter");
      await expect(tray.getByRole("button", { name: "Start a claim for ring 4" })).toBeVisible();
      await button("Previous rings").click();
      await expect(tray.locator("ul")).toHaveCount(1);
      await expect(models).toHaveCount(3);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await button("Next rings").click();
      await button("Next rings").click();
      await expect(button("Next rings")).toBeDisabled();
      await expect(tray).toContainText("Ring 07");
      await expect(models).toHaveCount(1);
    }
    await button("Transactions").click();
    await expect(page.getByText("No transactions are listed for this order.")).toBeVisible();
    const delivery = page.getByRole("region", { name: "Home delivery" });
    await expect(delivery).toContainText("Delivered");
    await expect(delivery.locator('svg[data-scene="Delivered"]')).toBeVisible();
    await expect(delivery.getByText("Ask Memora AI")).toHaveCount(0);
    if (count === 1) {
      const chat = button("Ask Memora AI");
      await chat.scrollIntoViewIfNeeded();
      await expect(button("Open MEMORA support")).toBeHidden();
      await chat.click();
      await expect(page.getByRole("dialog", { name: "MEMORA AI chat" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(chat).toBeFocused();
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await expect(button("Open MEMORA support")).toBeVisible();
    }
    expect(downloads).toBe(1);
  });
}
