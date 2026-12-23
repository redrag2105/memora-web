# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\memory-template.spec.ts >> the template list accepts touch scrolling on a narrow viewport
- Location: tests\memory-template.spec.ts:81:1

# Error details

```
Error: expect(received).toBeGreaterThan(expected)

Expected: > 0
Received:   0

Call Log:
- Timeout 5000ms exceeded while waiting on the predicate
```

# Test source

```ts
  1   | import { expect, test, type Page } from "@playwright/test";
  2   | import { resolve } from "node:path";
  3   | import { readFile } from "node:fs/promises";
  4   | 
  5   | const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";
  6   | test.use({ channel: process.env.MEMORA_UI_BROWSER_CHANNEL });
  7   | 
  8   | const id = (value: number) => `3640570a-bc02-4e8a-a662-${String(value).padStart(12, "0")}`;
  9   | const cardId = id(1);
  10  | const orderId = id(2);
  11  | const ringId = id(3);
  12  | const theme = { primaryColor: "#68513b", backgroundColor: "#ded0b4", textColor: "#312317", frameStyle: "NONE" };
  13  | const templates = [
  14  |   { id: id(10), name: "Letters of a Lifetime", kitTemplateId: "letters-of-a-lifetime", templateVersion: 1, theme },
  15  |   { id: id(11), name: "Một chút nắng thương", kitTemplateId: "pocket-sunshine", templateVersion: 1, theme },
  16  | ];
  17  | 
  18  | async function openMemory(page: Page, recovery?: "expired-session" | "rotated-proof") {
  19  |   let selected = templates[0];
  20  |   let revision = 100;
  21  |   const saves: string[] = [];
  22  |   let reads = 0;
  23  |   let refreshed = 0;
  24  |   if (recovery === "expired-session") await page.route("**/api/account/refresh", (route) => {
  25  |     refreshed++;
  26  |     return route.fulfill({ json: { state: "signed-in", account: { id: id(4), email: "customer@example.com", fullName: "Test Customer" } } });
  27  |   });
  28  |   await page.route(/\/api\/account\/memory\?/, (route) => route.fulfill({ json: {
  29  |     editAccess: "ready",
  30  |     card: { id: cardId, ringItemId: ringId, status: "PENDING", template: selected,
  31  |       hasPin: false, isLocked: false, createdAt: "2026-12-11T00:00:00Z" },
  32  |   } }));
  33  |   await page.route("**/api/account/memory/templates", (route) => {
  34  |     if (route.request().method() === "GET") return route.fulfill({ json: { available: true, options: templates } });
  35  |     selected = templates.find(({ id }) => id === route.request().postDataJSON().templateId)!;
  36  |     revision++;
  37  |     return route.fulfill({ json: { template: selected } });
  38  |   });
  39  |   await page.route(/\/api\/account\/memory\/poster\?/, (route) => {
  40  |     if (route.request().method() === "PUT") {
  41  |       if (recovery === "rotated-proof" && route.request().headers()["x-memory-poster-view"] !== "y".repeat(40)) {
  42  |         return route.fulfill({ status: 403, json: { code: "MEMORY_VIEW_EXPIRED", error: "Your poster access expired." } });
  43  |       }
  44  |       saves.push(route.request().postData() ?? "");
  45  |       revision++;
  46  |     } else if (++reads === 2 && recovery === "expired-session") {
  47  |       return route.fulfill({ status: 401, json: { error: "Sign in to edit your Memory." } });
  48  |     }
  49  |     const renewed = refreshed || (recovery === "rotated-proof" && reads > 1);
  50  |     return route.fulfill({ json: { state: "ready", poster: { text: {}, photos: {} }, template: selected,
  51  |       revision: String(revision), view: (renewed ? "y" : "x").repeat(40), expiresAt: Date.now() + (recovery === "expired-session" && reads === 1 ? 4_000 : 120_000) } });
  52  |   });
  53  |   await page.goto(`${origin}/account/memory?card=${cardId}&order=${orderId}`);
  54  |   await expect(page.getByRole("heading", { name: "Write what matters." })).toBeVisible();
  55  |   return saves;
  56  | }
  57  | 
  58  | test("the gallery scrolls and the large sample fits above the footer", async ({ page }) => {
  59  |   await page.setViewportSize({ width: 1280, height: 640 });
  60  |   await openMemory(page);
  61  |   await page.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: "Choose a letter" }).click();
  62  |   const scroll = page.getByRole("list", { name: "Template gallery" });
  63  |   const pageTop = await page.evaluate(() => window.scrollY);
  64  |   await scroll.hover();
  65  |   await page.mouse.wheel(0, 410);
  66  |   await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  67  |   const tile = page.getByRole("button", { name: "Little Things Preview only" });
  68  |   await tile.click();
  69  |   const sample = page.getByRole("img", { name: "Little Things letter sample" });
  70  |   await expect(sample).toBeVisible();
  71  |   const region = (await sample.locator("..").boundingBox())!;
  72  |   const artwork = (await sample.boundingBox())!;
  73  |   expect(artwork.y + artwork.height).toBeLessThanOrEqual(region.y + region.height);
  74  |   await expect(tile).toBeFocused();
  75  |   await expect(tile).toHaveAttribute("aria-pressed", "true");
  76  |   await expect(page.getByRole("button", { name: "Use this letter" })).toHaveCount(0);
  77  |   await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  78  |   expect(await page.evaluate(() => window.scrollY)).toBe(pageTop);
  79  | });
  80  | 
  81  | test("the template list accepts touch scrolling on a narrow viewport", async ({ browser }) => {
  82  |   const context = await browser.newContext({ viewport: { width: 390, height: 660 }, hasTouch: true });
  83  |   try {
  84  |     const page = await context.newPage();
  85  |     await openMemory(page);
  86  |     await page.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: "Choose a letter" }).tap();
  87  |     const scroll = page.getByRole("list", { name: "Template gallery" });
  88  |     const { x, y, width, height } = (await scroll.boundingBox())!;
  89  |     const client = await context.newCDPSession(page);
  90  |     const point = (offset: number) => ({ x: x + width / 2, y: y + height * .75 - offset });
  91  |     await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(0)] });
  92  |     for (const offset of [28, 56, 95, 130, 175]) {
  93  |       await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(offset)] });
  94  |     }
  95  |     await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
> 96  |     await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      |                                                                              ^ Error: expect(received).toBeGreaterThan(expected)
  97  |     await page.getByRole("button", { name: "Little Things Preview only" }).tap();
  98  |     const sample = page.getByRole("img", { name: "Little Things letter sample" });
  99  |     await expect(sample).toBeVisible();
  100 |     const stage = (await sample.locator("..").boundingBox())!;
  101 |     const image = (await sample.boundingBox())!;
  102 |     expect(image.y + image.height).toBeLessThanOrEqual(stage.y + stage.height);
  103 |   } finally {
  104 |     await context.close();
  105 |   }
  106 | });
  107 | 
  108 | test("switching from a two-photo template preserves compatible unsaved content for an explicit save", async ({ page }) => {
  109 |   await page.setViewportSize({ width: 1440, height: 930 });
  110 |   const saves = await openMemory(page);
  111 |   await expect(page.getByRole("img", { name: "Sample poster for Letters of a Lifetime" })).toBeVisible();
  112 | 
  113 |   await page.getByRole("textbox", { name: /^Title/ }).fill("Gửi em");
  114 |   await page.getByRole("tab", { name: /^Photos/ }).click();
  115 |   const image = resolve("public/memory-kit/v1/pocket-sunshine/thumbnail.webp");
  116 |   await page.getByLabel("Add photo 1", { exact: true }).setInputFiles({ name: "photo.webp", mimeType: "application/octet-stream", buffer: await readFile(image) });
  117 |   await expect(page.getByLabel("Replace photo 1", { exact: true })).toBeAttached();
  118 |   await expect(page.locator("[data-memory-artwork] img[src^='blob:']")).toHaveCSS("transform", /matrix\(/);
  119 |   await expect(page.locator("[data-memory-artwork] img[src^='blob:']").locator("..")).toHaveCSS("mask-mode", "luminance");
  120 |   await page.getByLabel("Add photo 2", { exact: true }).setInputFiles(image);
  121 |   await expect(page.getByLabel("Replace photo 2", { exact: true })).toBeAttached();
  122 |   await page.getByRole("group", { name: "Photo 1" }).getByRole("button", { name: "Crop photo" }).click();
  123 |   await page.getByRole("dialog", { name: "Frame the moment." }).getByLabel("Zoom", { exact: true }).press("ArrowRight");
  124 |   await page.getByRole("button", { name: "Apply crop" }).click();
  125 |   await page.getByRole("navigation", { name: "Memory design progress" }).getByRole("button", { name: "Choose a letter" }).click();
  126 |   await page.getByRole("button", { name: /Một chút nắng thương.*1 photo/ }).click();
  127 |   await expect(page.getByText("The new letter leaves out unsaved edits for fields or photos it doesn’t have.")).toBeVisible();
  128 |   await page.getByRole("button", { name: "Use this letter" }).click();
  129 |   await expect(page.getByRole("textbox", { name: /^Title/ })).toHaveValue("Gửi em");
  130 |   await expect(page.getByRole("textbox", { name: /^Recipient name/ })).toHaveValue("");
  131 |   await expect(page.locator("[data-memory-artwork] img[src^='blob:']")).toHaveCount(1);
  132 |   expect(saves).toHaveLength(0);
  133 |   await page.getByRole("button", { name: "Sample", exact: true }).click();
  134 |   await expect(page.getByRole("img", { name: "Sample poster for Một chút nắng thương" })).toBeVisible();
  135 |   await page.getByRole("button", { name: "Your poster", exact: true }).click();
  136 |   await expect(page.locator("[data-memory-artwork] img[src^='blob:']")).toBeVisible();
  137 |   await page.getByRole("tab", { name: /^Photos/ }).click();
  138 |   await page.getByRole("group", { name: "Photo 1" }).getByRole("button", { name: "Crop photo" }).click();
  139 |   await expect(page.getByRole("dialog", { name: "Frame the moment." }).getByLabel("Zoom", { exact: true })).toHaveValue("1.05");
  140 |   await page.getByRole("button", { name: "Cancel", exact: true }).click();
  141 |   await page.getByRole("button", { name: "Save poster", exact: true }).click();
  142 |   await expect(page.getByText("Poster saved.")).toBeVisible();
  143 |   expect(saves).toHaveLength(1);
  144 |   expect(saves[0]).toContain('"revision":"101"');
  145 |   expect(saves[0]).toContain('"scale":1.05');
  146 |   expect(saves[0]).not.toContain("photo_2");
  147 |   expect(saves[0]).toContain("Content-Type: image/webp");
  148 | });
  149 | 
  150 | test("an expired account session renews the poster proof in place and keeps the draft", async ({ page }) => {
  151 |   await openMemory(page, "expired-session");
  152 |   const title = page.getByRole("textbox", { name: /^Title/ });
  153 |   await title.fill("Gửi em");
  154 |   const renewed = await page.waitForResponse((response) => response.url().includes("/memory/poster?") && response.ok()
  155 |     && response.request().method() === "GET");
  156 |   expect((await renewed.json()).view).toBe("y".repeat(40));
  157 |   await expect(title).toHaveValue("Gửi em");
  158 |   await expect(page.getByRole("button", { name: "Save poster", exact: true })).toBeEnabled();
  159 |   const save = page.waitForRequest((request) => request.url().includes("/memory/poster?") && request.method() === "PUT");
  160 |   await page.getByRole("button", { name: "Save poster", exact: true }).click();
  161 |   expect((await save).headers()["x-memory-poster-view"]).toBe("y".repeat(40));
  162 |   await expect(page.getByText("Poster saved.")).toBeVisible();
  163 | });
  164 | 
  165 | test("a proof rejected before a write renews and completes that save without another click", async ({ page }) => {
  166 |   const saves = await openMemory(page, "rotated-proof");
  167 |   await page.getByRole("textbox", { name: /^Title/ }).fill("Gửi em");
  168 |   await page.getByRole("button", { name: "Save poster", exact: true }).click();
  169 |   await expect(page.getByText("Poster saved.")).toBeVisible();
  170 |   expect(saves).toHaveLength(1);
  171 |   expect(saves[0]).toContain("Gửi em");
  172 | });
  173 | 
  174 | test("all five envelopes use the same letter and the opening has no side effects", async ({ page }) => {
  175 |   const saves = await openMemory(page);
  176 |   await page.getByRole("textbox", { name: /^Title/ }).fill("Gửi người thương");
  177 |   await page.getByRole("button", { name: "Choose an envelope" }).click();
  178 |   for (const name of ["Midnight Signature", "Ivory Vow", "Sage Ripple", "Rose Keepsake", "Saigon Heritage"]) {
  179 |     await page.getByRole("button", { name, exact: true }).click();
  180 |     await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
  181 |     await expect(page.getByText("Gửi người thương", { exact: true })).toHaveCount(1);
  182 |     await page.getByRole("button", { name: "Preview opening" }).click();
  183 |     const stage = page.locator("[data-keepsake-phase]");
  184 |     const start = page.getByRole("button", { name: "Open the letter" });
  185 |     await expect(start).toHaveAttribute("aria-disabled", "false");
  186 |     await expect(stage.locator("[data-memory-scene] img")).not.toHaveCount(0);
  187 |     await start.click();
  188 |     await expect(stage).toHaveAttribute("data-keepsake-phase", "revealed", { timeout: 6000 });
  189 |     await page.getByRole("button", { name: "Close envelope" }).click();
  190 |     await expect(stage).toHaveAttribute("data-keepsake-phase", "closed");
  191 |     await start.click();
  192 |     await page.getByRole("button", { name: "Skip to letter" }).click();
  193 |     await expect(stage).toHaveAttribute("data-keepsake-phase", "revealed");
  194 |     await page.getByRole("button", { name: "Back to Envelope" }).click();
  195 |   }
  196 |   expect(saves).toHaveLength(0);
```