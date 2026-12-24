import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { mkdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";
test.use({ channel: process.env.MEMORA_UI_BROWSER_CHANNEL, launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });
test.describe.configure({ timeout: 90_000 });

const id = (value: number) => `3640570a-bc02-4e8a-a662-${String(value).padStart(12, "0")}`;
const cardId = id(1);
const orderId = id(2);
const ringId = id(3);
const theme = { primaryColor: "#68513b", backgroundColor: "#ded0b4", textColor: "#312317", frameStyle: "NONE" };
const templates = [
  { id: id(10), name: "Letters of a Lifetime", kitTemplateId: "letters-of-a-lifetime", templateVersion: 1, theme },
  { id: id(11), name: "Một chút nắng thương", kitTemplateId: "pocket-sunshine", templateVersion: 1, theme },
];

async function openMemory(page: Page, recovery?: "expired-session" | "rotated-proof" | "failed-write", editorRoute = false) {
  let selected: (typeof templates)[number] & { signatureVisible?: boolean } = templates[0];
  let revision = 100;
  const saves: string[] = [];
  let reads = 0;
  let refreshed = 0;
  let failedWrite = false;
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
    const change = route.request().postDataJSON();
    selected = { ...templates.find(({ id }) => id === change.templateId)!, signatureVisible: change.signatureVisible ?? selected.signatureVisible };
    revision++;
    return route.fulfill({ json: { template: selected } });
  });
  await page.route(/\/api\/account\/memory\/poster\?/, (route) => {
    if (route.request().method() === "PUT") {
      if (recovery === "failed-write" && !failedWrite) {
        failedWrite = true;
        return route.fulfill({ status: 503, json: { error: "Couldn’t save your poster. Try again." } });
      }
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
  await page.goto(`${origin}/account/memory?card=${cardId}&order=${orderId}${editorRoute ? "&mode=edit" : ""}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Personalize", exact: true })).toHaveAttribute("aria-current", "step", { timeout: 25_000 });
  return saves;
}

test("the gallery scrolls and the large sample fits above the footer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await openMemory(page);
  await page.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: "Choose a letter" }).click();
  const scroll = page.getByRole("list", { name: "Template gallery" });
  await scroll.hover();
  await page.mouse.wheel(0, 410);
  await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  const tile = page.getByRole("button", { name: "Little Things Preview only" });
  await tile.click();
  const sample = page.getByRole("img", { name: "Little Things letter sample" });
  await expect(sample).toBeVisible();
  const region = (await sample.locator("..").boundingBox())!;
  const artwork = (await sample.boundingBox())!;
  expect(artwork.y + artwork.height).toBeLessThanOrEqual(region.y + region.height);
  await expect(tile).toBeFocused();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Use this letter" })).toHaveCount(0);
  await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  const filter = page.getByRole("combobox", { name: "Filter by number of photos" });
  await filter.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "One photo", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(filter).toBeFocused();
  await filter.click();
  await page.getByRole("option", { name: "Two or more photos" }).click();
  await expect(sample).toBeVisible();
});

test("the template list accepts touch scrolling on a narrow viewport", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 660 }, hasTouch: true });
  try {
    const page = await context.newPage();
    await openMemory(page);
    await page.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: "Choose a letter" }).tap();
    const scroll = page.getByRole("list", { name: "Template gallery" });
    await scroll.scrollIntoViewIfNeeded();
    const { x, y, width, height } = (await scroll.boundingBox())!;
    const client = await context.newCDPSession(page);
    const point = (offset: number) => ({ x: x + width / 2, y: y + height * .75 - offset });
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(0)] });
    for (const offset of [28, 56, 95, 130, 175]) {
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(offset)] });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Little Things Preview only" }).tap();
    const sample = page.getByRole("img", { name: "Little Things letter sample" });
    await expect(sample).toBeVisible();
    const stage = (await sample.locator("..").boundingBox())!;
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
  const firstPhoto = page.locator("[data-memory-artwork] img[src^='blob:']");
  const firstUrl = await firstPhoto.getAttribute("src");
  await page.getByLabel("Replace photo 1", { exact: true }).setInputFiles({
    name: "broken.webp", mimeType: "image/webp", buffer: Buffer.from("invalid photo"),
  });
  await expect(page.getByRole("group", { name: "Photo 1" }).getByRole("alert")).toHaveText("Choose a JPG, PNG or WebP photo.");
  await expect(firstPhoto).toHaveAttribute("src", firstUrl!);
  await page.getByLabel("Add photo 2", { exact: true }).setInputFiles(image);
  await expect(page.getByLabel("Replace photo 2", { exact: true })).toBeAttached();
  await page.getByRole("group", { name: "Photo 1" }).getByRole("button", { name: "Crop photo" }).click();
  await page.getByRole("dialog", { name: "Frame the moment." }).getByLabel("Zoom", { exact: true }).press("ArrowRight");
  await page.getByRole("button", { name: "Apply crop" }).click();
  await expect(page.getByRole("group", { name: "Photo 1" }).getByRole("button", { name: "Crop photo" })).toBeFocused();
  await page.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: "Choose a letter" }).click();
  await page.getByRole("button", { name: /Một chút nắng thương.*1 photo/ }).click();
  await page.getByRole("button", { name: "Use this letter" }).click();
  await expect(page.getByText(/Fields or photos without a matching space/)).toBeVisible();
  await page.getByRole("alertdialog", { name: "Change to this letter?" }).getByRole("button", { name: "Keep current letter" }).click();
  expect(saves).toHaveLength(0);
  await page.getByRole("button", { name: "Use this letter" }).click();
  await page.getByRole("alertdialog", { name: "Change to this letter?" }).getByRole("button", { name: "Change letter" }).click();
  await expect(page.getByRole("textbox", { name: /^Title/ })).toHaveValue("Gửi em");
  await expect(page.getByRole("textbox", { name: /^Recipient name/ })).toHaveValue("");
  await expect(page.locator("[data-memory-artwork] img[src^='blob:']")).toHaveCount(1);
  expect(saves).toHaveLength(0);
  await page.getByRole("button", { name: "Sample", exact: true }).click();
  await expect(page.getByRole("img", { name: "Sample poster for Một chút nắng thương" })).toBeVisible();
  await page.getByRole("button", { name: "Your poster", exact: true }).click();
  await expect(page.locator("[data-memory-artwork] img[src^='blob:']")).toBeVisible();
  await page.getByRole("tab", { name: /^Photos/ }).click();
  await page.getByRole("group", { name: "Photo 1" }).getByRole("button", { name: "Crop photo" }).click();
  await expect(page.getByRole("dialog", { name: "Frame the moment." }).getByLabel("Zoom", { exact: true })).toHaveValue("1.05");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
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

test("a rejected save preserves text and awaiting-artwork visibility uses a separate receipt", async ({ page }) => {
  const saves = await openMemory(page, "failed-write", true);
  const title = page.getByRole("textbox", { name: /^Title/ });
  await title.fill("Một trang dành cho em");
  await page.getByRole("tab", { name: "Engravings" }).click();
  await expect(page.getByText("Awaiting engraving artwork.", { exact: true })).toBeVisible();
  const preference = page.getByRole("checkbox", { name: "Show engraving on letter" });
  await preference.click();
  await expect(page.getByText("Engraving visibility saved.")).toBeVisible();
  await expect(preference).not.toBeChecked();
  expect(saves).toHaveLength(0);
  await page.getByRole("tab", { name: "Words" }).click();
  await expect(title).toHaveValue("Một trang dành cho em");
  const save = page.getByRole("button", { name: "Save poster", exact: true });
  await save.click();
  await expect(page.getByText("Couldn’t save your poster. Try again.")).toBeVisible();
  await expect(title).toHaveValue("Một trang dành cho em");
  expect(saves).toHaveLength(0);
  await save.click();
  await expect(page.getByText("Poster saved.")).toBeVisible();
  expect(saves).toHaveLength(1);
});

test("a failed Save and leave cannot send a later manual save to the abandoned destination", async ({ page }) => {
  const saves = await openMemory(page, "failed-write", true);
  const editorUrl = page.url();
  const title = page.getByRole("textbox", { name: /^Title/ });
  await title.fill("Giữ lại hôm nay");
  const back = page.getByRole("link", { name: /Back to (order|poster)/ }).first();
  await back.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Keep editing" }).click();
  await expect(title).toHaveValue("Giữ lại hôm nay");
  await back.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save and leave" }).click();
  await expect(page.getByText("Couldn’t save your poster. Try again.")).toBeVisible();
  await expect(page).toHaveURL(editorUrl);
  await page.getByRole("button", { name: "Save poster", exact: true }).click();
  await expect(page.getByText("Poster saved.", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(editorUrl);
  expect(saves).toHaveLength(1);
  await title.fill("Giữ lại ngày mai");
  await back.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save and leave" }).click();
  await expect(page).toHaveURL(new RegExp(`/order-status\\?order=${orderId}`), { timeout: 30_000 });
  expect(saves).toHaveLength(2);
});

test("all five envelopes use the same letter and the opening has no side effects", async ({ page }) => {
  test.setTimeout(100_000);
  const saves = await openMemory(page);
  await page.getByRole("textbox", { name: /^Title/ }).fill("Gửi người thương");
  await page.getByRole("button", { name: "Choose an envelope" }).click();
  await page.getByRole("button", { name: "Open flap", exact: true }).click();
  await expect(page.locator("[data-memory-scene]")).toBeVisible();
  await expect(page.locator("[data-keepsake-letter]")).toHaveCount(1);
  await page.getByRole("button", { name: "Sealed", exact: true }).click();
  for (const name of ["Midnight Signature", "Ivory Vow", "Sage Ripple", "Rose Keepsake", "Saigon Heritage"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-keepsake-letter]").getByText("Gửi người thương", { exact: true })).toBeVisible();
    await expect(page.locator("[data-keepsake-letter]")).toHaveCount(1);
    await page.getByRole("button", { name: "Preview opening" }).click();
    const stage = page.locator("[data-keepsake-phase]");
    const start = page.getByRole("button", { name: "Open the letter" });
    await expect(start).toHaveAttribute("aria-disabled", "false");
    await expect(stage.locator("[data-memory-scene] img")).not.toHaveCount(0);
    await start.click();
    await expect(stage).toHaveAttribute("data-keepsake-phase", "revealed", { timeout: 6000 });
    await page.getByRole("button", { name: "Close envelope" }).click();
    await expect(stage).toHaveAttribute("data-keepsake-phase", "closed");
    await start.click();
    await page.getByRole("button", { name: "Skip to letter" }).click();
    await expect(stage).toHaveAttribute("data-keepsake-phase", "revealed");
    await page.getByRole("button", { name: "Back to Envelope" }).click();
  }
  expect(saves).toHaveLength(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Preview opening" }).click();
  await page.getByRole("button", { name: "Open the letter" }).click();
  await expect(page.locator("[data-keepsake-phase]")).toHaveAttribute("data-keepsake-phase", "revealed");
});

test("Keepsake layout and crop use the authored letter at desktop, tablet and mobile widths", async ({ page }) => {
  test.setTimeout(90_000);
  const output = "coverage/keepsake-atelier/dm21";
  await mkdir(output, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMemory(page, undefined, true);
  await page.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: "Choose a letter" }).click();
  const sample = page.getByRole("img", { name: "Letters of a Lifetime letter sample" });
  await expect.poll(() => sample.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
  await expect.poll(() => page.getByRole("list", { name: "Template gallery" }).locator("img").evaluateAll((images) =>
    images.filter((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0).length)).toBeGreaterThan(4);
  await page.screenshot({ path: `${output}/order-album-1440.png` });
  await page.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: "Personalize" }).click();
  await page.getByRole("textbox", { name: /^Title/ }).fill("Gửi em");
  await page.getByRole("tab", { name: /^Photos/ }).click();
  await page.getByLabel("Add photo 1", { exact: true }).setInputFiles(resolve("public/memory-kit/v1/pocket-sunshine/thumbnail.webp"));
  await page.getByRole("button", { name: "Crop photo" }).click();
  const crop = page.getByRole("dialog", { name: "Frame the moment." });
  await expect(crop.locator("img[src^='blob:']")).toBeVisible();
  await crop.getByLabel("Zoom", { exact: true }).press("ArrowRight");
  const frame = (await crop.locator("[data-memory-crop-frame]").boundingBox())!;
  await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
  await page.mouse.down();
  await page.mouse.move(frame.x + frame.width * .65, frame.y + frame.height * .55, { steps: 4 });
  await page.mouse.up();
  await expect(crop.getByLabel("Horizontal position")).not.toHaveValue("0");
  await page.screenshot({ path: `${output}/order-crop-1440.png` });
  await crop.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Crop photo" }).click();
  await expect(crop.getByLabel("Zoom", { exact: true })).toHaveValue("1");
  await crop.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Choose an envelope" }).click();
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [768, 1024], [390, 844], [390, 660], [740, 380]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator("[data-keepsake-letter] img[src^='blob:']")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole("button", { name: "Envelope", exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/order-stationery-${width}x${height}.png`, fullPage: width < 800, caret: "initial" });
  }
});

test("Original Studio saves and restores a private Memory draft without changing its ring or canvas", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const designId = id(21);
  const revision = id(22);
  const actor = id(23);
  const owner = `account-${createHash("sha256").update(`memora-studio-draft-v1:${actor}`).digest("hex")}`;
  const key = `memora:studio-draft:${owner}:original:${designId}`;
  const configuration = { placements: [], personalization: ["FINGERPRINT", "SOUNDWAVE", "TEXT"] };
  const writes: string[] = [];
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== "GET") writes.push(path);
    if (path === "/api/account/session") return route.fulfill({ json: { state: "signed-in", account: { id: actor, email: "qa@example.invalid", fullName: "QA" } } });
    if (path === "/api/account/memory/templates") return route.fulfill({ json: { available: true, options: templates } });
    return route.fulfill({ status: 403 });
  });
  await page.addInitScript(({ owner, designId, revision, key, configuration }) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ version: 1, origin: "CREATE_FROM_SCRATCH", owner, id: designId, updatedAt: Date.now(),
      draft: { title: "Keepsake ring", profile: "", gemstone: "", material: "", brief: { prompt: "" },
        shapeSession: { attempts: [{ id: revision, designId, prompt: "A softly tapered band.", referenceIds: [], status: "succeeded",
          artifact: { kind: "fixture-glb", fixture: "band" } }], selectedId: revision,
        configurationCursor: { revisionId: revision, step: "package" }, configurations: { [revision]: configuration } } } }));
  }, { owner, designId, revision, key, configuration });
  await page.goto(`${origin}/design/new/${designId}`, { waitUntil: "domcontentloaded" });
  const canvas = page.locator("[data-private-atelier-canvas] canvas").first();
  await expect(canvas).toBeVisible({ timeout: 60_000 });
  const originalCanvas = await canvas.elementHandle();
  const memoryOptIn = page.getByRole("checkbox", { name: "Add Digital Memory & WebAR" });
  await memoryOptIn.click();
  await expect(memoryOptIn).toBeChecked();
  await page.getByRole("button", { name: /Design now/ }).click();
  const editor = page.getByRole("dialog", { name: "The Keepsake Atelier" });
  await expect(editor).toBeVisible();
  await editor.getByRole("button", { name: /Letters of a Lifetime.*2 photos/ }).click();
  await editor.getByRole("button", { name: "Personalize this letter" }).click();
  await editor.getByRole("textbox", { name: /^Title/ }).fill("Kỷ niệm riêng");
  await expect.poll(() => editor.locator("[data-memory-artwork] img").evaluateAll((images) =>
    images.length > 0 && images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
  await page.screenshot({ path: "coverage/keepsake-atelier/dm21/studio-after-1440.png", caret: "initial" });
  await editor.getByRole("tab", { name: "Engravings" }).click();
  const fp = editor.getByRole("checkbox", { name: /Fingerprint/ });
  const sw = editor.getByRole("checkbox", { name: /SoundWave/ });
  await fp.uncheck();
  await expect(sw).toBeChecked();
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(editor.getByText("Draft saved on this device", { exact: true })).toBeVisible();
  await expect(editor.getByRole("tab", { name: "Engravings" })).toHaveAttribute("aria-selected", "true");
  await sw.uncheck();
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(editor.getByText("Draft saved on this device", { exact: true })).toBeVisible();
  await expect(sw).not.toBeChecked();
  await sw.check();
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(editor.getByText("Draft saved on this device", { exact: true })).toBeVisible();
  await editor.getByRole("button", { name: "Choose an envelope" }).click();
  await editor.getByRole("button", { name: "Sage Ripple", exact: true }).click();
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(editor.getByText("Draft saved on this device", { exact: true })).toBeVisible();
  await expect(editor.getByRole("button", { name: "Envelope", exact: true })).toHaveAttribute("aria-current", "step");
  await editor.getByRole("button", { name: "Preview opening" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await editor.getByRole("button", { name: "Open the letter" }).click();
  await expect(editor.locator("[data-keepsake-phase]")).toHaveAttribute("data-keepsake-phase", "revealed");
  await mkdir("coverage/keepsake-atelier", { recursive: true });
  await page.screenshot({ path: "coverage/keepsake-atelier/studio-preview-1440.png" });
  await editor.getByRole("button", { name: "Save & return", exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByText("Memory draft saved on this device")).toBeVisible();
  expect(await canvas.evaluate((node, before) => node === before, originalCanvas)).toBe(true);
  expect(new URL(page.url()).pathname).toBe(`/design/new/${designId}`);
  const saved = await page.evaluate(({ key, revision }) => JSON.parse(localStorage.getItem(key)!).draft.shapeSession.configurations[revision], { key, revision });
  expect(saved).toMatchObject({ ...configuration, memoryPreview: true });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Continue designing" }).click();
  await expect(editor.getByRole("button", { name: "Preview", exact: true }).and(editor.locator("[aria-current=step]"))).toBeVisible();
  await editor.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: /Personalize/ }).click();
  await expect(editor.getByRole("tab", { name: "Engravings" })).toHaveAttribute("aria-selected", "true");
  await page.setViewportSize({ width: 390, height: 660 });
  await expect(fp).not.toBeChecked();
  await page.screenshot({ path: "coverage/keepsake-atelier/dm21/studio-after-390.png", caret: "initial" });
  await editor.getByRole("tab", { name: "Words" }).click();
  await expect(editor.getByRole("textbox", { name: /^Title/ })).toHaveValue("Kỷ niệm riêng");
  await editor.getByRole("tab", { name: "Engravings" }).click();
  await expect(fp).not.toBeChecked();
  await expect(sw).toBeChecked();
  expect(writes).toEqual([]);
});

test("Preset Studio Memory stays optional and defers for the active ring", async ({ page }) => {
  test.setTimeout(100_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const commercialWrites: string[] = [];
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== "GET" && /\/cart|\/orders|\/memory\//.test(path)) commercialWrites.push(path);
    if (path === "/api/account/session") return route.fulfill({ json: {
      state: "signed-in", account: { id: id(31), email: "preset-qa@example.invalid", fullName: "Preset QA" },
    } });
    if (path === "/api/catalog/estimate") return route.fulfill({ json: { currency: "VND", estimatedTotal: 7_200_000,
      breakdown: { baseBlankPrice: 7_200_000, personalizationFee: 0, resizeFee: 0 } } });
    return route.fulfill({ status: 404, json: { error: "No fixture for this read." } });
  });
  await page.goto(`${origin}/design/044cd74f-3d57-46d6-8d6e-08ab9d674b0e?collection=aurelia&preset=1&package=SOUNDWAVE`, { waitUntil: "domcontentloaded" });
  const configure = page.getByRole("tab", { name: "Configure" });
  await expect(configure).toBeVisible({ timeout: 60_000 });
  await configure.click();
  const soundwave = page.getByRole("group", { name: "Personalization package" }).getByRole("radio", { name: "SoundWave" });
  await soundwave.focus();
  await page.keyboard.press("Space");
  const include = page.getByRole("checkbox", { name: "Add Digital Memory & WebAR" });
  await expect(include).toBeVisible();
  const inclusionLabel = page.getByText("Add Digital Memory & WebAR", { exact: true });
  if (await include.isChecked()) await inclusionLabel.click();
  await inclusionLabel.click();
  await expect(include).toBeChecked();
  await expect(page.getByText("When would you like to design your memory?")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "The Keepsake Atelier" })).toHaveCount(0);
  await page.getByRole("button", { name: /Design after first deposit/ }).click();
  await expect(page.getByText("Included · Design after first deposit")).toBeVisible();
  await expect(include).toBeChecked();
  await expect(page.getByRole("button", { name: "Design now", exact: true })).toBeVisible();
  expect(commercialWrites).toEqual([]);
  await page.screenshot({ path: "coverage/keepsake-atelier/preset-deferred-1440.png" });
});

const productTemplate = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const productPath = `/collection/aurelia/${productTemplate}`;
const productHref = `${origin}${productPath}?package=SOUNDWAVE`;
const memoryLabel = "Add Digital Memory & WebAR";

async function includePresetMemory(page: Page) {
  const checkbox = page.getByRole("checkbox", { name: memoryLabel });
  await expect(checkbox).toBeEnabled({ timeout: 25_000 });
  await page.getByText(memoryLabel, { exact: true }).click();
  await expect(checkbox).toBeChecked();
}

async function openPreset(page: Page, href = productHref) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await page.goto(href, { waitUntil: "domcontentloaded" });
    if (response && response.status() < 500) {
      expect(response.ok()).toBe(true);
      const product = page.locator("[data-preset-product]");
      const unavailable = page.getByRole("heading", { name: "We couldn’t open this page" });
      await expect(product.or(unavailable).first()).toBeVisible({ timeout: 25_000 });
      if (await product.isVisible()) return;
    }
  }
  throw new Error("The published collection did not respond successfully after three reads.");
}

test("Product Detail opens and restores the keepsake without leaving the ring, sharing a draft, or writing to commerce", async ({ page, context }) => {
  test.setTimeout(120_000);
  const writes: string[] = [];
  let actor = id(31);
  let refuseVerification = false;
  let quoteCalls = 0;
  await context.route("**/api/**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (request.method() !== "GET" && /\/cart|\/orders|\/memory\//.test(path)) writes.push(path);
    if (path === "/api/account/session" && url.searchParams.has("verify") && refuseVerification)
      return route.fulfill({ status: 503, json: { error: "Verification unavailable." } });
    if (path === "/api/account/session") return route.fulfill({ json: actor
      ? { state: "signed-in", account: { id: actor, email: "preset-qa@example.invalid", fullName: "Preset QA" } } : { state: "signed-out" } });
    if (path === "/api/account/memory/templates") return route.fulfill({ json: { available: true, options: templates } });
    if (path === "/api/catalog/estimate") {
      quoteCalls++;
      return route.fulfill({ json: { currency: "VND", estimatedTotal: 7_200_000,
        breakdown: { baseBlankPrice: 7_200_000, personalizationFee: 0, resizeFee: 0 } } });
    }
    return route.fulfill({ status: 404, json: { error: "No fixture for this read." } });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPreset(page);
  const benefit = page.getByRole("region", { name: "A memory to keep." });
  const include = benefit.getByText(memoryLabel, { exact: true });
  await includePresetMemory(page);
  const design = benefit.getByRole("button", { name: /Design now/ });
  await expect(design).toBeEnabled();
  const dialog = page.getByRole("dialog", { name: "The Keepsake Atelier" });
  await expect(dialog).toHaveCount(0);
  await design.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "coverage/keepsake-atelier/pdp-after-1440.png", caret: "initial" });
  const productUrl = page.url();
  const viewer = await page.locator("canvas").first().elementHandle({ timeout: 25_000 });
  const beforeOpen = quoteCalls;
  await design.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Personalize this letter" }).click();
  const title = dialog.getByRole("textbox", { name: /^Title/ });
  await title.fill("Một kỷ niệm");
  await page.screenshot({ path: "coverage/keepsake-atelier/dm21/after-1440.png", caret: "initial" });
  await page.setViewportSize({ width: 390, height: 660 });
  await expect(title).toBeVisible();
  expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: "coverage/keepsake-atelier/dm21/after-390.png", caret: "initial" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await dialog.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(dialog.getByText("Draft saved on this device", { exact: true })).toBeVisible();
  await expect(title).toBeVisible();
  await title.fill("Gửi người thương");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Keep editing" }).click();
  await expect(title).toHaveValue("Gửi người thương");
  refuseVerification = true;
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save & leave" }).click();
  await expect(dialog.getByText(/couldn’t save your draft/)).toBeVisible();
  await expect(title).toHaveValue("Gửi người thương");
  refuseVerification = false;
  await dialog.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(dialog.getByText("Draft saved on this device", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  const resume = benefit.getByRole("button", { name: "Continue designing" });
  await expect(dialog).toHaveCount(0);
  await expect(resume).toBeFocused();
  await expect(page).toHaveURL(productUrl);
  expect(await viewer?.evaluate((node) => node.isConnected)).toBe(true);
  expect(quoteCalls).toBe(beforeOpen);
  await include.click();
  await expect(resume).toBeHidden();
  await include.click();
  await expect(resume).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(title).toHaveValue("Gửi người thương");
  actor = id(32);
  await page.evaluate(() => window.dispatchEvent(new Event("session-changed")));
  await expect(dialog).toHaveCount(0);
  await expect(design).toBeVisible();
  await expect(resume).toHaveCount(0);
  actor = id(31);
  await page.evaluate(() => window.dispatchEvent(new Event("session-changed")));
  await expect(resume).toBeVisible();
  const other = await context.newPage();
  await openPreset(other);
  const otherBenefit = other.getByRole("region", { name: "A memory to keep." });
  await includePresetMemory(other);
  await expect(otherBenefit.getByRole("button", { name: /Design now/ })).toBeEnabled();
  await expect(otherBenefit.getByText("Memory draft saved on this device")).toHaveCount(0);
  await other.setViewportSize({ width: 390, height: 844 });
  await otherBenefit.getByRole("button", { name: /Design now/ }).scrollIntoViewIfNeeded();
  await other.screenshot({ path: "coverage/keepsake-atelier/pdp-after-390.png", caret: "initial" });
  expect(writes).toEqual([]);
});

test("checkout edit opens the exact authorized ring and refuses to save against a changed checkout revision", async ({ page }) => {
  test.setTimeout(120_000);
  const draft = id(40);
  const returned = `${productPath}?size=12&package=SOUNDWAVE&memory=1`;
  const checkout = { variant: undefined as string | undefined, revision: "2026-12-11T09:00:00Z" };
  const reads: (string | null)[] = [];
  const writes: string[] = [];
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() !== "GET" && /\/cart|\/orders|\/memory\//.test(url.pathname)) writes.push(url.pathname);
    if (url.pathname === "/api/account/session") return route.fulfill({ json: {
      state: "signed-in", account: { id: id(31), email: "checkout-qa@example.invalid", fullName: "Checkout QA" },
    } });
    if (url.pathname === "/api/account/memory/templates") return route.fulfill({ json: { available: true, options: templates } });
    if (url.pathname === "/api/account/cart/design") {
      reads.push(url.searchParams.get("draft"));
      return route.fulfill({ json: {
        ring: { templateCode: "SIGNET_001_FP", templateId: productTemplate, name: "QA ring", variants: [], packages: ["SOUNDWAVE"], certifiedSlots: [] },
        seed: { draftId: draft, revision: checkout.revision, variantId: checkout.variant, targetSize: 12,
          personalizationPackage: "SOUNDWAVE", memoryEnabled: true, carePlan: false },
      } });
    }
    return route.fulfill({ status: 404, json: { error: "No fixture for this read." } });
  });
  await openPreset(page);
  await includePresetMemory(page);
  checkout.variant = new URL(page.url()).searchParams.get("variant") ?? undefined;
  expect(checkout.variant).toBeDefined();
  await page.evaluate(({ draftId, href }) => {
    sessionStorage.setItem("memora:preset-checkout-return", JSON.stringify({ draftId, href, scope: "account" }));
  }, { draftId: draft, href: returned });
  await openPreset(page, `${origin}${returned}&checkoutDraft=${draft}`);
  const design = page.getByRole("button", { name: /Design now/ });
  await expect(design).toBeEnabled();
  await design.click();
  const dialog = page.getByRole("dialog", { name: "The Keepsake Atelier" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Personalize this letter" }).click();
  const title = dialog.getByRole("textbox", { name: /^Title/ });
  await title.fill("Dành riêng cho em");
  checkout.revision = "2026-12-11T10:00:00Z";
  await dialog.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(dialog.getByText(/couldn’t save your draft/)).toBeVisible();
  await expect(title).toHaveValue("Dành riêng cho em");
  await expect(page).toHaveURL(new RegExp(`checkoutDraft=${draft}`));
  expect(reads).toEqual([draft, draft, draft]);
  expect(writes).toEqual([]);
});

test("Buy Now accepts undecided Memory and Add to bag accepts deferred Memory", async ({ page, context }) => {
  test.setTimeout(120_000);
  const purchases: Array<{ memoryEnabled: boolean; personalizationPackage: string; targetSize: number }> = [];
  await context.route("**/api/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/account/session") return route.fulfill({ json: {
      state: "signed-in", account: { id: id(31), email: "cart-qa@example.invalid", fullName: "Cart QA" },
    } });
    if (path === "/api/catalog/estimate") return route.fulfill({ json: { currency: "VND", estimatedTotal: 7_200_000,
      breakdown: { baseBlankPrice: 7_200_000, personalizationFee: 0, resizeFee: 0 } } });
    if (path === "/api/account/cart/items" && request.method() === "POST") {
      purchases.push(request.postDataJSON());
      return route.fulfill({ status: 201, json: { draftId: id(50 + purchases.length), estimatedPrice: 7_200_000 } });
    }
    return route.fulfill({ status: 404, json: { error: "No fixture for this read." } });
  });
  const href = `${productHref}&size=12`;
  await openPreset(page, href);
  await includePresetMemory(page);
  await expect(page.getByRole("button", { name: /Design after first deposit/ })).toBeEnabled();
  await expect(page.getByRole("dialog", { name: "The Keepsake Atelier" })).toHaveCount(0);
  const buy = page.getByRole("button", { name: /^Buy now$/i });
  await expect(buy).toBeEnabled();
  await buy.click();
  await expect.poll(() => purchases.length).toBe(1);
  await expect(page).toHaveURL(/\/checkout(?:\?|$)/, { timeout: 30_000 });
  const other = await context.newPage();
  await openPreset(other, href);
  await includePresetMemory(other);
  await other.getByRole("button", { name: /Design after first deposit/ }).click();
  await expect(other.getByText("Included · Design after first deposit")).toBeVisible();
  const add = other.getByRole("button", { name: "Add to bag" });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(other.getByText("Added to your bag.", { exact: true })).toBeVisible();
  expect(purchases).toMatchObject(Array.from({ length: 2 }, () => ({ memoryEnabled: true, personalizationPackage: "SOUNDWAVE", targetSize: 12 })));
});
