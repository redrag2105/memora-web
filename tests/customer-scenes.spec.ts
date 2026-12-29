import { expect, test } from "@playwright/test";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/account/session" || path === "/api/account/refresh") {
      return route.fulfill({ json: { state: "signed-out" } });
    }
    if (path === "/api/guest/consultation") {
      return route.fulfill({ json: { items: [], nextCursor: null } });
    }
    return route.fulfill({ status: 401, json: {} });
  });
});

test("the consultation page hands off to guest chat without carrying the full-page illustration into the conversation", async ({ page }) => {
  await page.goto(origin + "/consultation?view=account", { waitUntil: "domcontentloaded" });
  const main = page.getByRole("main");
  const guest = main.getByRole("button", { name: "Chat as a guest" });
  await expect(guest).toBeVisible();
  await expect(main.getByRole("navigation", { name: "Consultation access" })).toBeHidden();
  await guest.press("Enter");
  await expect(page).toHaveURL(origin + "/consultation?view=guest");
  await expect(main.getByRole("heading", { name: "How can I help you find your ring?" })).toBeVisible();
  await expect(main.locator("[data-subject]")).toHaveCount(0);
  await page.goBack();
  await expect(guest).toBeVisible();
});

test("an expired session returns to the same cart draft after sign-in", async ({ page }) => {
  const path = "/design/edit/baaaaaaa-0000-4000-a000-000000000011?scope=account";
  await page.goto(origin + path, { waitUntil: "domcontentloaded" });
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Sign in", exact: true }))
    .toHaveAttribute("href", "/profile?next=" + encodeURIComponent(path));
  await expect(main.getByRole("link", { name: "Back to cart" })).toHaveAttribute("href", "/cart");
});

test("the support drawer keeps guest recovery compact", async ({ page }) => {
  await page.route("**/api/guest/consultation*", route => route.fulfill({ status: 410, json: {} }));
  await page.goto(origin + "/account/memory", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("main").getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Open MEMORA support" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Chat with AI" }).click();
  await expect(panel.getByRole("heading", { name: "Guest session ended" })).toBeVisible();
  await expect(panel.locator("[data-layout=compact]")).toHaveCount(1);
  await expect(panel.locator("[data-subject]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});
