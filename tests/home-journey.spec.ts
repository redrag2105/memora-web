import { expect, test, type Page } from "@playwright/test";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.route("**/api/**", route => route.fulfill({ status: 503, json: {} }));
});

async function open(page: Page) {
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  const skip = page.locator("[data-home-opening][open] button");
  await expect(skip).toBeVisible();
  return skip;
}

test("the intro starts quietly and Skip intro is the first keyboard action", async ({ page }) => {
  const skip = await open(page);
  await expect(skip).not.toBeFocused();
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(skip).toHaveCount(0);
});

test("the O opens onto the hero without resizing its crop on every frame", async ({ page }) => {
  await open(page);
  const mask = page.locator("[data-opening-aperture]");
  await expect(mask).toHaveCSS("visibility", "visible");
  const crop = await mask.evaluate(async el => {
    const rect = el.getBoundingClientRect();
    const sizes = new Set<string>();
    let moved = false;
    while (el.closest("[open]")) {
      const { x } = el.getBoundingClientRect();
      // Fractional translations can round the two viewport edges differently.
      sizes.add(el.clientWidth + "x" + el.clientHeight);
      if (x < rect.x - 100) moved = true;
      await new Promise(requestAnimationFrame);
    }
    return { moved, sizes: sizes.size };
  });
  expect(crop).toEqual({ moved: true, sizes: 1 });
  await expect(page.locator("[data-flagship-hero]")).toBeInViewport();
});

for (const width of [1474, 414]) {
  test(`My Designs is a full menu link at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 414 ? 896 : 718 });
    await (await open(page)).click();
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.locator("#storefront-menu");
    const designs = menu.getByRole("link", { name: "My Designs", exact: true });
    await expect(designs).toHaveAttribute("href", "/account/designs");
    await expect(designs).toBeInViewport();
    const studio = menu.getByRole("link", { name: "Studio", exact: true });
    await expect(designs).toHaveCSS("font-size", await studio.evaluate(el => getComputedStyle(el).fontSize));
  });
}

test("the prompt follows the curtain in both directions and stays still on pause", async ({ page }) => {
  await (await open(page)).click();
  const scene = page.locator("[data-curtain-scene]");
  await expect(scene).toHaveAttribute("data-curtain-active", "");
  const field = scene.locator('[data-part="prompt"]');
  const scroll = (fraction: number) => scene.evaluate((el, fraction) => {
    const marker = el.querySelector<HTMLElement>("#capabilities")!;
    const travel = marker.offsetTop - parseFloat(getComputedStyle(marker).scrollMarginTop);
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + travel * fraction, behavior: "instant" });
  }, fraction);
  await scroll(.31);
  await expect.poll(() => scene.evaluate(el => parseFloat(getComputedStyle(el).getPropertyValue("--curtain-progress")))).toBeGreaterThan(.29);
  await expect(field).toHaveText("");
  await scroll(.62);
  await expect(field).toHaveText(/^A soft/);
  await expect.poll(() => scene.evaluate(el => parseFloat(getComputedStyle(el).getPropertyValue("--curtain-progress")))).toBeGreaterThan(.615);
  const partial = await field.textContent();
  await page.waitForTimeout(650);
  expect(await field.textContent()).toBe(partial);
  await scroll(.9);
  await expect.poll(async () => (await field.innerText()).length).toBeGreaterThan(partial!.length);
  await scroll(.3);
  await expect(field).toHaveText("");
});

test("the 3D sequence hands off to the collection before delivery fades out", async ({ page }) => {
  await (await open(page)).click();
  const journey = page.locator("[data-ring-journey]");
  const seek = (fraction: number) => journey.evaluate((el, fraction) => {
    const scene = el.parentElement!;
    const marker = scene.querySelector<HTMLElement>("#capabilities")!;
    const start = marker.offsetTop - parseFloat(getComputedStyle(marker).scrollMarginTop);
    const travel = scene.offsetHeight - (el as HTMLElement).offsetHeight - start;
    window.scrollTo({ top: scene.getBoundingClientRect().top + scrollY + start + fraction * travel, behavior: "instant" });
  }, fraction);
  await seek(.11);
  await expect(journey).toHaveAttribute("data-live", "", { timeout: 30000 });
  await expect(journey.locator("canvas")).toBeVisible();
  await seek(.60);
  await expect(journey.locator('[data-part="satin"]')).toHaveCSS("opacity", "1");
  await seek(.94);
  const title = page.locator("#showroom-title");
  await expect(title).toBeInViewport();
  const ship = journey.locator('[data-part="ship"]');
  await expect.poll(() => ship.evaluate(el => {
    const opacity = Number(getComputedStyle(el).opacity);
    return opacity > .1 && opacity < .9;
  })).toBe(true);
  await seek(1);
  await expect(ship).toHaveCSS("opacity", "0");
  await expect(title).toBeInViewport();
});

test("an unavailable catalog still offers a local, interactive ring without preview variant links", async ({ page }) => {
  await (await open(page)).click();
  const room = page.locator("#atelier");
  await room.evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect(room).toHaveAttribute("data-atelier-live", "true", { timeout: 30000 });
  await expect(room.locator("[data-atelier-sculpture] canvas")).toBeVisible();
  await room.getByRole("group", { name: /Ring rotation/ }).press("ArrowRight");
  await room.locator('[data-tool="metal"] > button').click();
  await room.getByRole("button", { name: "White Gold 18K" }).click();
  await expect(room).toHaveAttribute("data-atelier-finish", "white");
  await expect(room.locator("[data-atelier-cta]")).toHaveAttribute("href", /^\/design\/[\da-f-]+$/);
  await room.getByRole("button", { name: "Midnight" }).click();
  await expect(room).toHaveAttribute("data-theme", "dark");
  const canvas = await room.locator("[data-atelier-sculpture] canvas").elementHandle();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(room).not.toBeInViewport();
  await page.waitForTimeout(350);
  await room.evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect(room).toHaveAttribute("data-atelier-live", "true");
  expect(await canvas!.evaluate(el => el.isConnected)).toBe(true);
});

test("the card turns progressively between extraction and the upright gallery", async ({ page }) => {
  await (await open(page)).click();
  const stage = page.locator("[data-memory-stage]");
  const turn = async (fraction: number) => {
    await stage.evaluate((el, fraction) => {
      const root = el.closest("section")!;
      const travel = root.offsetHeight - (el as HTMLElement).offsetHeight;
      window.scrollTo({ top: root.getBoundingClientRect().top + scrollY + fraction * travel, behavior: "instant" });
    }, fraction);
    await page.waitForTimeout(950);
    return stage.evaluate(el => Math.abs(parseFloat(getComputedStyle(el).getPropertyValue("--hr"))));
  };
  expect(await turn(.46)).toBeGreaterThan(85);
  const halfway = await turn(.61);
  expect(halfway).toBeGreaterThan(25);
  expect(halfway).toBeLessThan(65);
  expect(await turn(.76)).toBeLessThan(5);
});

test("Memory Lens resumes muted playback on return but respects a manual pause", async ({ page }) => {
  await (await open(page)).click();
  const video = page.locator("#memory-lens-film");
  const visit = () => video.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const leave = () => page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await visit();
  const pause = page.getByRole("button", { name: "Pause film" });
  await expect(pause).toBeVisible();
  await leave();
  await expect(video).toHaveJSProperty("paused", true);
  await visit();
  await expect(pause).toBeVisible();
  await pause.click();
  await expect(video).toHaveJSProperty("paused", true);
  await leave();
  await expect(video).not.toBeInViewport();
  await visit();
  await expect(video).toBeInViewport();
  await page.waitForTimeout(500);
  await expect(video).toHaveJSProperty("paused", true);
});

test("reduced motion bypasses the intro and preserves the complete prompt", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-home-opening][open]")).toHaveCount(0);
  await expect(page.locator('[data-part="prompt"]')).toHaveText("A soft square signet with a tapered band.");
  await expect(page.locator("[data-ring-journey] canvas")).toHaveCount(0);
  await expect(page.locator("[data-memory-stage]")).toBeAttached();
  const video = page.locator("#memory-lens-film");
  await video.scrollIntoViewIfNeeded();
  await expect(video).toHaveAttribute("src", /mp4$/);
  await page.waitForTimeout(500);
  await expect(video).toHaveJSProperty("paused", true);
});
