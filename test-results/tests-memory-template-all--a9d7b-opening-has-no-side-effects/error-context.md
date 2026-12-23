# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\memory-template.spec.ts >> all five envelopes use the same letter and the opening has no side effects
- Location: tests\memory-template.spec.ts:174:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByText('Gửi người thương', { exact: true })
Expected: 1
Received: 2
Timeout:  5000ms

Call log:
  - Expect "toHaveCount" getByText('Gửi người thương', { exact: true }) with timeout 5000ms
  - waiting for getByText('Gửi người thương', { exact: true })
    13 × locator resolved to 2 elements
       - unexpected value "2"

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
      - link "Sign in" [ref=e25] [cursor=pointer]:
        - /url: /profile
      - button "Open menu" [ref=e30] [cursor=pointer]:
        - generic [ref=e31]: Menu
  - generic [ref=e37]:
    - main [ref=e39]:
      - generic [ref=e40]:
        - navigation "Breadcrumb" [ref=e41]:
          - list [ref=e42]:
            - listitem [ref=e43]:
              - link "My Memora" [ref=e44] [cursor=pointer]:
                - /url: /profile
            - listitem [aria-hidden] [ref=e45]: /
            - listitem [ref=e46]: My Memories
        - generic [ref=e47]:
          - heading "Your Memory card" [level=1] [ref=e48]
          - link "Back to order" [ref=e50] [cursor=pointer]:
            - /url: /order-status?order=3640570a-bc02-4e8a-a662-000000000002
          - region "Dress your letter." [ref=e51]:
            - navigation "Memory design progress" [ref=e52]:
              - button "Choose a letter" [ref=e53] [cursor=pointer]
              - button "Personalize" [ref=e57] [cursor=pointer]
              - button "Envelope" [ref=e61] [cursor=pointer]:
                - generic [aria-hidden] [ref=e62]: "03"
                - text: Envelope
              - button "Preview" [disabled] [ref=e63]:
                - generic [aria-hidden] [ref=e64]: "04"
                - text: Preview
            - generic [ref=e65]:
              - heading "Dress your letter." [level=2] [ref=e66]
              - paragraph [ref=e67]: Find a beautiful home for your memory.
            - generic [aria-hidden] [ref=e70]:
              - generic [ref=e71]: Your photo
              - generic [ref=e78]: Your photo
              - generic [ref=e85]:
                - paragraph: Gửi người thương
              - generic [ref=e86]:
                - paragraph
            - list "Envelope styles" [ref=e91]:
              - listitem [ref=e92]:
                - button "Midnight Signature" [active] [pressed] [ref=e93] [cursor=pointer]
              - listitem [ref=e100]:
                - button "Ivory Vow" [ref=e101] [cursor=pointer]
              - listitem [ref=e106]:
                - button "Sage Ripple" [ref=e107] [cursor=pointer]
              - listitem [ref=e112]:
                - button "Rose Keepsake" [ref=e113] [cursor=pointer]
              - listitem [ref=e118]:
                - button "Saigon Heritage" [ref=e119] [cursor=pointer]
            - paragraph [ref=e124]: Recommended with this letter · Saigon Heritage
            - generic [ref=e125]:
              - button "Back to Personalize" [ref=e126] [cursor=pointer]
              - button "Preview opening" [ref=e127] [cursor=pointer]
              - paragraph [ref=e128]: Envelope styles are available for this preview.
          - generic [ref=e129]:
            - heading "Card details" [level=2] [ref=e130]
            - generic [ref=e131]:
              - generic [ref=e132]:
                - term [ref=e133]: Status
                - definition [ref=e134]:
                  - generic [ref=e135]: Pending activation
              - generic [ref=e137]:
                - term [ref=e138]: PIN protection
                - definition [ref=e139]: No PIN set
              - generic [ref=e140]:
                - term [ref=e141]: Created
                - definition [ref=e142]: 11 Dec 2026
              - generic [ref=e143]:
                - term [ref=e144]: Ring reference
                - definition [ref=e145]: 3640570a-bc02-4e8a-a662-000000000003
    - contentinfo [ref=e146]:
      - generic [ref=e147]:
        - generic [ref=e148]:
          - img "Memora" [ref=e149]
          - paragraph [ref=e151]: © 2026 Memora
        - navigation "Client care" [ref=e152]:
          - paragraph [ref=e153]: Client care
          - list [ref=e154]:
            - listitem [ref=e155]:
              - link "Ring size guide" [ref=e156] [cursor=pointer]:
                - /url: /sizing
            - listitem [ref=e157]:
              - link "Track an order" [ref=e158] [cursor=pointer]:
                - /url: /order-status
            - listitem [ref=e159]:
              - link "Ask Memora AI" [ref=e160] [cursor=pointer]:
                - /url: /consultation
        - navigation "Privacy" [ref=e161]:
          - paragraph [ref=e162]: Privacy
          - list [ref=e163]:
            - listitem [ref=e164]:
              - link "Biometric privacy" [ref=e165] [cursor=pointer]:
                - /url: /privacy/biometrics
            - listitem [ref=e166]:
              - link "Privacy requests" [ref=e167] [cursor=pointer]:
                - /url: /privacy/requests
  - region "Notifications alt+T"
  - alert [ref=e168]
```

# Test source

```ts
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
  179 |     await page.getByRole("button", { name, exact: true }).click();
  180 |     await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
> 181 |     await expect(page.getByText("Gửi người thương", { exact: true })).toHaveCount(1);
      |                                                                       ^ Error: expect(locator).toHaveCount(expected) failed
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
  197 |   await page.emulateMedia({ reducedMotion: "reduce" });
  198 |   await page.getByRole("button", { name: "Preview opening" }).click();
  199 |   await page.getByRole("button", { name: "Open the letter" }).click();
  200 |   await expect(page.locator("[data-keepsake-phase]")).toHaveAttribute("data-keepsake-phase", "revealed");
  201 | });
  202 | 
```