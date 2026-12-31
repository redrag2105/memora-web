import { expect, test } from "@playwright/test";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", route => route.fulfill({ json: { state: "signed-out" } }));
});

test("entering the static Studio lobby never paints a loading cover", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(origin + "/about");
  await page.evaluate(() => {
    const check = () => {
      if (document.querySelector('[data-route-pending="/design"], [data-route-loading="studio-entry"]')) {
        document.documentElement.dataset.sawStudioLoading = "true";
      }
    };
    new MutationObserver(check).observe(document.body, { childList: true, subtree: true });
  });
  await page.locator('[data-nav-primary] a[href="/design"]').click();
  await expect(page.locator("[data-studio-gate] [data-portal]")).toHaveCount(2);
  await expect(page.locator("html")).not.toHaveAttribute("data-saw-studio-loading", "true");
});

test("Atelier plays at native speed and Escape returns to the right doorway", async ({ page }) => {
  await page.goto(origin + "/design");
  const right = page.locator('[data-portal="1"]');
  await right.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-studio-gate]')).toHaveAttribute("data-phase", "playing");
  const timing = await page.locator("video[data-gateway-video]").evaluate((video: HTMLVideoElement) =>
    [video.duration, video.playbackRate]);
  expect(timing).toEqual([3, 1]);
  await page.keyboard.press("Escape");
  await expect(right).toBeFocused();
  await expect(page.locator("[data-studio-gate]")).toHaveAttribute("data-phase", "idle");
  await expect(page.locator('[data-gateway-video][data-visible="true"]')).toHaveCount(0);
});

test("reduced motion goes straight to original design access without loading the passage", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const passages: string[] = [];
  page.on("request", request => {
    if (request.url().includes("atelier-passage")) passages.push(request.url());
  });
  await page.goto(origin + "/design");
  await page.locator("#gateway-action-1").click();
  await expect(page).toHaveURL(/\/(design\/new|profile\?next=)/);
  expect(passages).toHaveLength(0);
});

test("the narrow lobby plays only the smaller Atelier file through to the handoff", async ({ page }) => {
  await page.setViewportSize({ width: 414, height: 896 });
  const sources = new Set<string>();
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.includes("atelier-passage")) sources.add(path);
  });
  await page.goto(origin + "/design");
  await page.evaluate(() => {
    document.addEventListener("ended", (event) => {
      if (event.target instanceof HTMLVideoElement && event.target.matches("[data-gateway-video]")) {
        document.documentElement.dataset.atelierEnded = "true";
      }
    }, true);
  });
  await page.locator("#gateway-action-1").click();
  await expect(page.locator("html")).toHaveAttribute("data-atelier-ended", "true", { timeout: 8000 });
  expect([...sources]).toEqual(["/showcase/studio-gateway/atelier-passage-mobile.mp4"]);
  await expect(page).toHaveURL(/\/(design\/new|profile\?next=)/);
});

test("unavailable video still opens the design without claiming a completed passage", async ({ page }) => {
  await page.route("**/atelier-passage*.mp4", route => route.abort());
  await page.goto(origin + "/design");
  await page.locator("#gateway-action-1").click();
  await expect(page).toHaveURL(/\/(design\/new|profile\?next=)/);
  await expect(page.locator("[data-gateway-handoff]")).toHaveCount(0);
});
