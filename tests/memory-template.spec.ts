import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";
test.use({ channel: process.env.MEMORA_UI_BROWSER_CHANNEL });

const id = (value: number) => `3640570a-bc02-4e8a-a662-${String(value).padStart(12, "0")}`;
const cardId = id(1);
const orderId = id(2);
const ringId = id(3);
const theme = { primaryColor: "#68513b", backgroundColor: "#ded0b4", textColor: "#312317", frameStyle: "NONE" };
const templates = [
  { id: id(10), name: "Letters of a Lifetime", kitTemplateId: "letters-of-a-lifetime", templateVersion: 1, theme },
  { id: id(11), name: "Một chút nắng thương", kitTemplateId: "pocket-sunshine", templateVersion: 1, theme },
];

async function openMemory(page: Page, recovery?: "expired-session" | "rotated-proof") {
  let selected = templates[0];
  let revision = 100;
  const saves: string[] = [];
  let reads = 0;
  let refreshed = 0;
  if (recovery === "expired-session") await page.route("**/api/account/refresh", (route) => {
    refreshed++;
    return route.fulfill({ json: { state: "signed-in", account: { id: id(4), email: "customer@example.com", fullName: "Test Customer" } } });
  });
  await page.route(/\/api\/account\/memory\?/, (route) => route.fulfill({ json: {
    editAccess: "ready",
    card: { id: cardId, ringItemId: ringId, status: "PENDING", template: selected,
      hasPin: false, isLocked: false, createdAt: "2026-12-11T00:00:00Z" },
  } }));
  await page.route("**/api/account/memory/templates", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { available: true, options: templates } });
    selected = templates.find(({ id }) => id === route.request().postDataJSON().templateId)!;
    revision++;
    return route.fulfill({ json: { template: selected } });
  });
  await page.route(/\/api\/account\/memory\/poster\?/, (route) => {
    if (route.request().method() === "PUT") {
      if (recovery === "rotated-proof" && route.request().headers()["x-memory-poster-view"] !== "y".repeat(40)) {
        return route.fulfill({ status: 403, json: { code: "MEMORY_VIEW_EXPIRED", error: "Your poster access expired." } });
      }
      saves.push(route.request().postData() ?? "");
      revision++;
    } else if (++reads === 2 && recovery === "expired-session") {
      return route.fulfill({ status: 401, json: { error: "Sign in to edit your Memory." } });
    }
    const renewed = refreshed || (recovery === "rotated-proof" && reads > 1);
    return route.fulfill({ json: { state: "ready", poster: { text: {}, photos: {} }, template: selected,
      revision: String(revision), view: (renewed ? "y" : "x").repeat(40), expiresAt: Date.now() + (recovery === "expired-session" && reads === 1 ? 4_000 : 120_000) } });
  });
  await page.goto(`${origin}/account/memory?card=${cardId}&order=${orderId}`);
  await expect(page.getByRole("heading", { name: "Design your Memory." })).toBeVisible();
  return saves;
}

test("the gallery scrolls and the large sample fits above the footer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await openMemory(page);
  await page.getByRole("button", { name: "Browse templates" }).click();
  await page.getByRole("button", { name: "Preview only (12)" }).click();
  const scroll = page.getByRole("region", { name: "Template gallery" });
  const pageTop = await page.evaluate(() => window.scrollY);
  await scroll.hover();
  await page.mouse.wheel(0, 410);
  await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Preview Little Things", exact: true }).click();
  const sample = page.getByRole("img", { name: "Sample poster for Little Things" });
  await expect(sample).toBeVisible();
  await expect.poll(async () => (await sample.boundingBox())?.width).toBeGreaterThan(275);
  const expanded = page.getByRole("region", { name: "Large template preview" });
  await expanded.focus();
  await page.keyboard.press("PageDown");
  const region = (await expanded.boundingBox())!;
  const artwork = (await sample.boundingBox())!;
  expect(artwork.y + artwork.height).toBeLessThanOrEqual(region.y + region.height);
  expect(await expanded.evaluate((element) => ({ position: element.scrollTop, overflows: element.scrollHeight > element.clientHeight })))
    .toEqual({ position: 0, overflows: false });
  await page.getByRole("button", { name: "Back to templates" }).click();
  await expect(page.getByRole("button", { name: "Preview Little Things", exact: true })).toBeFocused();
  await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageTop);
});

test("the template list accepts touch scrolling on a narrow viewport", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 660 }, hasTouch: true });
  try {
    const page = await context.newPage();
    await openMemory(page);
    await page.getByRole("button", { name: "Browse templates" }).tap();
    await page.getByRole("button", { name: "Preview only (12)" }).tap();
    const scroll = page.getByRole("region", { name: "Template gallery" });
    const { x, y, width, height } = (await scroll.boundingBox())!;
    const client = await context.newCDPSession(page);
    const point = (offset: number) => ({ x: x + width / 2, y: y + height * .75 - offset });
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(0)] });
    for (const offset of [28, 56, 95, 130, 175]) {
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(offset)] });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Preview Little Things", exact: true }).tap();
    const sample = page.getByRole("img", { name: "Sample poster for Little Things" });
    await expect(sample).toBeVisible();
    const stage = (await page.getByRole("region", { name: "Large template preview" }).boundingBox())!;
    const image = (await sample.boundingBox())!;
    expect(image.y + image.height).toBeLessThanOrEqual(stage.y + stage.height);
  } finally {
    await context.close();
  }
});

test("switching from a two-photo template preserves compatible unsaved content for an explicit save", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 930 });
  const saves = await openMemory(page);
  await expect(page.getByRole("img", { name: "Sample poster for Letters of a Lifetime" })).toBeVisible();

  await page.getByRole("textbox", { name: /^Title/ }).fill("Gửi em");
  await page.getByRole("tab", { name: /^Photos/ }).click();
  const image = resolve("public/memory-kit/v1/pocket-sunshine/thumbnail.webp");
  await page.getByLabel("Add photo 1", { exact: true }).setInputFiles({ name: "photo.webp", mimeType: "application/octet-stream", buffer: await readFile(image) });
  await expect(page.getByLabel("Replace photo 1", { exact: true })).toBeAttached();
  await expect(page.locator("[data-memory-artwork] img[src^='blob:']")).toHaveCSS("transform", /matrix\(/);
  await expect(page.locator("[data-memory-artwork] img[src^='blob:']").locator("..")).toHaveCSS("mask-mode", "luminance");
  await page.getByLabel("Add photo 2", { exact: true }).setInputFiles(image);
  await expect(page.getByLabel("Replace photo 2", { exact: true })).toBeAttached();
  await page.getByRole("group", { name: "Photo 1" }).getByLabel("Zoom", { exact: true }).press("ArrowRight");
  await page.getByRole("button", { name: "Browse templates" }).click();
  await page.getByRole("button", { name: "Preview Một chút nắng thương", exact: true }).click();
  await expect(page.getByText("Edits to fields or photos this layout doesn’t have will be left out.")).toBeVisible();
  await page.getByRole("button", { name: "Use this template" }).click();
  await expect(page.getByRole("textbox", { name: /^Title/ })).toHaveValue("Gửi em");
  await expect(page.getByRole("textbox", { name: /^Recipient name/ })).toHaveValue("");
  await expect(page.locator("[data-memory-artwork] img[src^='blob:']")).toHaveCount(1);
  expect(saves).toHaveLength(0);
  await page.getByRole("button", { name: "Sample", exact: true }).click();
  await expect(page.getByRole("img", { name: "Sample poster for Một chút nắng thương" })).toBeVisible();
  await page.getByRole("button", { name: "Your poster", exact: true }).click();
  await expect(page.locator("[data-memory-artwork] img[src^='blob:']")).toBeVisible();
  await page.getByRole("tab", { name: /^Photos/ }).click();
  await expect(page.getByLabel("Zoom", { exact: true })).toHaveValue("1.05");
  await page.getByRole("button", { name: "Save poster", exact: true }).click();
  await expect(page.getByText("Poster saved.")).toBeVisible();
  expect(saves).toHaveLength(1);
  expect(saves[0]).toContain('"revision":"101"');
  expect(saves[0]).toContain('"scale":1.05');
  expect(saves[0]).not.toContain("photo_2");
  expect(saves[0]).toContain("Content-Type: image/webp");
});

test("an expired account session renews the poster proof in place and keeps the draft", async ({ page }) => {
  await openMemory(page, "expired-session");
  const title = page.getByRole("textbox", { name: /^Title/ });
  await title.fill("Gửi em");
  const renewed = await page.waitForResponse((response) => response.url().includes("/memory/poster?") && response.ok()
    && response.request().method() === "GET");
  expect((await renewed.json()).view).toBe("y".repeat(40));
  await expect(title).toHaveValue("Gửi em");
  await expect(page.getByRole("button", { name: "Save poster", exact: true })).toBeEnabled();
  const save = page.waitForRequest((request) => request.url().includes("/memory/poster?") && request.method() === "PUT");
  await page.getByRole("button", { name: "Save poster", exact: true }).click();
  expect((await save).headers()["x-memory-poster-view"]).toBe("y".repeat(40));
  await expect(page.getByText("Poster saved.")).toBeVisible();
});

test("a proof rejected before a write renews and completes that save without another click", async ({ page }) => {
  const saves = await openMemory(page, "rotated-proof");
  await page.getByRole("textbox", { name: /^Title/ }).fill("Gửi em");
  await page.getByRole("button", { name: "Save poster", exact: true }).click();
  await expect(page.getByText("Poster saved.")).toBeVisible();
  expect(saves).toHaveLength(1);
  expect(saves[0]).toContain("Gửi em");
});
