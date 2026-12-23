# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\memory-template.spec.ts >> the gallery scrolls and the large sample fits above the footer
- Location: tests\memory-template.spec.ts:58:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 0
Received: 161
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - link "Skip to content" [ref=e2] [cursor=pointer]:
    - /url: "#storefront-content"
  - banner [ref=e4]:
    - link "Memora home" [ref=e5] [cursor=pointer]:
      - /url: /
    - generic [ref=e8]:
      - link "Design Studio" [ref=e9] [cursor=pointer]:
        - /url: /design
      - link "Orders" [ref=e13] [cursor=pointer]:
        - /url: /order-status
      - link "Shopping bag" [ref=e20] [cursor=pointer]:
        - /url: /cart
        - status [ref=e24]: 0 rings in shopping bag
      - link "Account" [ref=e25] [cursor=pointer]:
        - /url: /profile
      - button "Open menu" [ref=e29] [cursor=pointer]:
        - generic [ref=e30]: Menu
  - generic [ref=e36]:
    - main [ref=e38]:
      - generic [ref=e39]:
        - navigation "Breadcrumb" [ref=e40]:
          - list [ref=e41]:
            - listitem [ref=e42]:
              - link "My Memora" [ref=e43] [cursor=pointer]:
                - /url: /profile
            - listitem [aria-hidden] [ref=e44]: /
            - listitem [ref=e45]: My Memories
        - generic [ref=e46]:
          - heading "Your Memory card" [level=1] [ref=e47]
          - link "Back to order" [ref=e49] [cursor=pointer]:
            - /url: /order-status?order=3640570a-bc02-4e8a-a662-000000000002
          - region "Begin your keepsake." [ref=e50]:
            - navigation "Memory design progress" [ref=e51]:
              - button "Choose a letter" [ref=e52] [cursor=pointer]:
                - generic [aria-hidden] [ref=e53]: "01"
                - text: Choose a letter
              - button "Personalize" [ref=e54] [cursor=pointer]:
                - generic [aria-hidden] [ref=e55]: "02"
                - text: Personalize
              - button "Envelope" [disabled] [ref=e56]:
                - generic [aria-hidden] [ref=e57]: "03"
                - text: Envelope
              - button "Preview" [disabled] [ref=e58]:
                - generic [aria-hidden] [ref=e59]: "04"
                - text: Preview
            - generic [ref=e60]:
              - heading "Begin your keepsake." [level=2] [ref=e61]
              - paragraph [ref=e62]: Choose the letter that feels like your story.
            - generic [ref=e63]:
              - region "Letter collection" [ref=e64]:
                - generic [ref=e65]:
                  - heading "Letter collection" [level=3] [ref=e66]
                  - combobox "Filter by number of photos" [ref=e67] [cursor=pointer]:
                    - option "All formats" [selected]
                    - option "One photo"
                    - option "Two or more photos"
                - list "Template gallery" [ref=e68]:
                  - listitem [ref=e69]:
                    - button "Letters of a Lifetime 2 photos" [ref=e70] [cursor=pointer]:
                      - strong [ref=e71]: Letters of a Lifetime
                      - generic [ref=e72]: 2 photos
                  - listitem [ref=e73]:
                    - button "Một chút nắng thương 1 photo" [ref=e74] [cursor=pointer]:
                      - strong [ref=e75]: Một chút nắng thương
                      - generic [ref=e76]: 1 photo
                  - listitem [ref=e77]:
                    - button "Sweet Ribbon Preview only" [ref=e78] [cursor=pointer]:
                      - strong [ref=e79]: Sweet Ribbon
                      - generic [ref=e80]: Preview only
                  - listitem [ref=e81]:
                    - button "Sobre mí Preview only" [ref=e82] [cursor=pointer]:
                      - strong [ref=e83]: Sobre mí
                      - generic [ref=e84]: Preview only
                  - listitem [ref=e85]:
                    - button "Maison des Souvenirs Preview only" [ref=e86] [cursor=pointer]:
                      - strong [ref=e87]: Maison des Souvenirs
                      - generic [ref=e88]: Preview only
                  - listitem [ref=e89]:
                    - button "Forever & Always Preview only" [ref=e90] [cursor=pointer]:
                      - strong [ref=e91]: Forever & Always
                      - generic [ref=e92]: Preview only
                  - listitem [ref=e93]:
                    - button "Eternal Vow Preview only" [ref=e94] [cursor=pointer]:
                      - strong [ref=e95]: Eternal Vow
                      - generic [ref=e96]: Preview only
                  - listitem [ref=e97]:
                    - button "To My Dearest Preview only" [ref=e98] [cursor=pointer]:
                      - strong [ref=e99]: To My Dearest
                      - generic [ref=e100]: Preview only
                  - listitem [ref=e101]:
                    - button "Những nơi mình từng qua Preview only" [ref=e102] [cursor=pointer]:
                      - strong [ref=e103]: Những nơi mình từng qua
                      - generic [ref=e104]: Preview only
                  - listitem [ref=e105]:
                    - button "Những lời còn giữ lại Preview only" [ref=e106] [cursor=pointer]:
                      - strong [ref=e107]: Những lời còn giữ lại
                      - generic [ref=e108]: Preview only
                  - listitem [ref=e109]:
                    - button "Wildflower Wishes Preview only" [ref=e110] [cursor=pointer]:
                      - strong [ref=e111]: Wildflower Wishes
                      - generic [ref=e112]: Preview only
                  - listitem [ref=e113]:
                    - button "In Full Bloom Preview only" [ref=e114] [cursor=pointer]:
                      - strong [ref=e115]: In Full Bloom
                      - generic [ref=e116]: Preview only
                  - listitem [ref=e117]:
                    - button "Little Things Preview only" [active] [pressed] [ref=e118] [cursor=pointer]:
                      - strong [ref=e119]: Little Things
                      - generic [ref=e120]: Preview only
                  - listitem [ref=e123]:
                    - button "Những điều đáng nhớ Preview only" [ref=e124] [cursor=pointer]:
                      - strong [ref=e125]: Những điều đáng nhớ
                      - generic [ref=e126]: Preview only
                  - listitem [ref=e127]:
                    - button "Default layout Default design" [ref=e128] [cursor=pointer]:
                      - strong [ref=e129]: Default layout
                      - generic [ref=e130]: Default design
              - figure "Little Things" [ref=e131]:
                - img "Little Things letter sample" [ref=e132]
          - generic [ref=e134]:
            - heading "Card details" [level=2] [ref=e135]
            - generic [ref=e136]:
              - generic [ref=e137]:
                - term [ref=e138]: Status
                - definition [ref=e139]:
                  - generic [ref=e140]: Pending activation
              - generic [ref=e142]:
                - term [ref=e143]: PIN protection
                - definition [ref=e144]: No PIN set
              - generic [ref=e145]:
                - term [ref=e146]: Created
                - definition [ref=e147]: 11 Dec 2026
              - generic [ref=e148]:
                - term [ref=e149]: Ring reference
                - definition [ref=e150]: 3640570a-bc02-4e8a-a662-000000000003
    - contentinfo [ref=e151]:
      - generic [ref=e152]:
        - generic [ref=e153]:
          - img "Memora" [ref=e154]
          - paragraph [ref=e156]: © 2026 Memora
        - navigation "Client care" [ref=e157]:
          - paragraph [ref=e158]: Client care
          - list [ref=e159]:
            - listitem [ref=e160]:
              - link "Ring size guide" [ref=e161] [cursor=pointer]:
                - /url: /sizing
            - listitem [ref=e162]:
              - link "Track an order" [ref=e163] [cursor=pointer]:
                - /url: /order-status
            - listitem [ref=e164]:
              - link "Ask Memora AI" [ref=e165] [cursor=pointer]:
                - /url: /consultation
        - navigation "Privacy" [ref=e166]:
          - paragraph [ref=e167]: Privacy
          - list [ref=e168]:
            - listitem [ref=e169]:
              - link "Biometric privacy" [ref=e170] [cursor=pointer]:
                - /url: /privacy/biometrics
            - listitem [ref=e171]:
              - link "Privacy requests" [ref=e172] [cursor=pointer]:
                - /url: /privacy/requests
  - region "Notifications alt+T"
  - alert [ref=e173]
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
> 78  |   expect(await page.evaluate(() => window.scrollY)).toBe(pageTop);
      |                                                     ^ Error: expect(received).toBe(expected) // Object.is equality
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
  96  |     await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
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
```