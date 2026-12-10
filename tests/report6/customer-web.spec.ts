import { test, expect, type Page } from "@playwright/test";
import { baseURL, Blocked, capture, mobile, pending, recordFailure, type Shot } from "./capture";
import { accountCart, claim, guestCheckout, memoryOwner, orders, recipient } from "./protected-flows";

type Take = (shot: Shot, evidence?: Page) => Promise<void>;

function scenario(name: string, shots: Shot[], run: (page: Page, take: Take, checkpoint: (value: string) => void) => Promise<void>) {
  test(name, async ({ page }) => {
    test.skip(shots.every((shot) => !pending(shot)), "All required PNGs already passed visual review.");
    const taken = new Set<Shot>();
    let stage = "the expected page and ready business state";
    try {
      await run(page, async (shot, evidence = page) => { await capture(evidence, shot); taken.add(shot); }, (value) => { stage = value; });
    } catch (error) {
      for (const shot of shots) if (!taken.has(shot)) recordFailure(shot, error, stage);
      if (error instanceof Blocked) test.skip(true, error.message);
      if (process.env.REPORT6_LOCAL_DIAGNOSTICS === "1" && name.startsWith("Public")) console.warn(String(error));
      throw new Error(`Report 6 check failed at ${stage}. See capture-manifest.json.`);
    }
  });
}

async function openCollection(page: Page) {
  const response = await page.goto(new URL("/collection", baseURL).href, { waitUntil: "domcontentloaded", timeout: 105_000 });
  if (!response?.ok()) throw new Blocked("Runtime / environment: the public Collection route did not return a successful response.");
  const explore = page.getByRole("link", { name: "Explore now", exact: true }).first();
  await explore.click({ timeout: 40_000 });
  await expect(page).toHaveURL(/\/collection\/[^/?#]+(?:[?#]|$)/, { timeout: 55_000 });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

async function openRing(page: Page) {
  await openCollection(page);
  const gallery = page.locator('[aria-label="Design gallery"]');
  await page.locator('a[href="#pieces"]').click();
  const product = gallery.locator('a[aria-current="true"]');
  await product.click({ timeout: 100_000 });
  await expect(page.getByRole("link", { name: "Design this piece" })).toBeVisible({ timeout: 100_000 });
}

async function configureStudio(page: Page) {
  await page.getByRole("link", { name: "Design this piece" }).click({ timeout: 100_000 });
  await expect(page).toHaveURL(/\/design\/[^/?#]+/, { timeout: 100_000 });
  const steps = page.getByRole("navigation", { name: "Configuration steps" });
  const heading = (name: string) => page.getByRole("heading", { level: 2, name, exact: true });
  await steps.getByRole("button", { name: /Material/ }).click();
  const material = page.getByRole("region", { name: "Material", exact: true }).getByRole("button", { name: /Yellow Gold/i }).first();
  await material.click();
  await steps.getByRole("button", { name: /Ring Size/i }).click();
  await expect(heading("Ring Size")).toBeVisible();
  const sizes = page.getByRole("group", { name: "Suggested sizes" });
  const size12 = sizes.getByRole("button", { name: "12", exact: true });
  if (await size12.isVisible()) await size12.click();
  else await sizes.getByRole("button").first().click();
  await steps.getByRole("button", { name: /Personalization/ }).click();
  const plain = page.getByRole("group", { name: "Personalization package" }).getByRole("button", { name: /^No personalization/ });
  await plain.click();
  await steps.getByRole("button", { name: /Review/ }).click();
  await expect(heading("Review")).toBeVisible();
  const add = page.getByRole("button", { name: "Add to cart", exact: true });
  const rotate = page.getByRole("button", { name: "Auto-rotate", exact: true });
  for (const [control, label] of [[rotate, "Retry 3D preview"], [add, "Retry estimate"]] as const) {
    const retry = page.getByRole("button", { name: label, exact: true });
    await expect.poll(async () => await control.isEnabled() || await retry.isVisible(), { timeout: 40_000 }).toBe(true);
    if (!await control.isEnabled()) await retry.click();
    try { await expect(control).toBeEnabled({ timeout: 40_000 }); }
    catch (error) {
      if (await retry.isVisible()) throw new Blocked(`Gateway / asset availability: Studio displayed ${label} again before its requested state became ready.`);
      throw error;
    }
  }
  await expect(page.locator("strong[aria-live=polite]")).toHaveText(/\d.*(?:₫|đ|VND)/i);
  await expect(page.getByRole("figure", { name: /3D product stage/ }).locator("canvas")).toBeVisible();
}

scenario("Public 6.03 My Memora authentication smoke", ["6.03a-Website-Sign-In", "6.03b-Website-Registration"], async (page, take, checkpoint) => {
  checkpoint("signed-out My Memora sign-in form");
  const response = await page.goto("/profile", { waitUntil: "domcontentloaded", timeout: 105_000 });
  if (!response?.ok()) throw new Blocked("Runtime / environment: My Memora did not return a successful response.");
  const email = page.getByLabel("Email address", { exact: true });
  await expect(email).toBeVisible({ timeout: 35_000 });
  await expect(email).toBeEmpty();
  await expect(page.getByLabel("Password", { exact: true })).toBeEmpty();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await take("6.03a-Website-Sign-In");
  checkpoint("registration opened from the public sign-in form");
  await page.getByRole("button", { name: /register|create an account|create account/i }).click();
  await expect(page.getByLabel("Full name", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Confirm password", { exact: true })).toBeEmpty();
  await take("6.03b-Website-Registration");
});

scenario("Public 6.05a published collection", ["6.05a-Collection"], async (page, take, checkpoint) => {
  checkpoint("the published collection and its catalog gallery");
  await openCollection(page);
  const gallery = page.locator('[aria-label="Design gallery"]');
  await expect(gallery.locator('a[aria-current="true"]')).toBeAttached({ timeout: 30_000 });
  const hero = page.locator("[data-hero-media]");
  await expect(hero.getByRole("img")).toBeInViewport({ ratio: 0.9 });
  await expect.poll(() => hero.evaluate((element) => {
    const { clipPath, opacity, visibility } = getComputedStyle(element);
    return opacity === "1" && visibility === "visible" && /^(none|inset\(0%(?: 0%)*\))$/.test(clipPath);
  })).toBe(true);
  await page.mouse.move(20, 90);
  await take("6.05a-Collection");
});

scenario("Public 6.05b published ring details", ["6.05b-Ring-Details"], async (page, take, checkpoint) => {
  checkpoint("published ring navigation and the WebGL product model");
  await openRing(page);
  await expect(page.getByRole("region", { name: "Product details", exact: true }).locator("canvas")).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText("Loading 3D preview…", { exact: true })).toBeHidden({ timeout: 45_000 });
  await take("6.05b-Ring-Details");
});

scenario("Public 6.07 3D Ring Studio", ["6.07-Website-3D-Studio"], async (page, take, checkpoint) => {
  checkpoint("published ring entry to Studio");
  await openRing(page);
  checkpoint("valid material, size, NONE package, rendered 3D model and a current estimate");
  await configureStudio(page);
  await take("6.07-Website-3D-Studio");
});

scenario("Guest 6.11 checkout and email verification", ["6.11a-Guest-Checkout", "6.11b-Guest-Email-Verification"],
  (page, take, checkpoint) => guestCheckout(page, take, checkpoint, async () => {
    await openRing(page);
    await configureStudio(page);
  }));
scenario("Account 6.09 Cart and Design Code", ["6.09a-Website-Cart", "6.09b-Design-Code"], accountCart);
scenario("Account 6.20 order gallery and activity", ["6.20a-Website-Orders", "6.20b-Order-Activity"], orders);
scenario("Account 6.28 claim details", ["6.28-Website-Claim-Details"], claim);
scenario("Account 6.25 Memory PIN and invitation", ["6.25a-Memory-PIN", "6.25b-Memory-Invitation"], memoryOwner);
test.describe("Mobile recipient", () => {
  test.use(mobile);
  scenario("Recipient 6.26 shared Memory", ["6.26-Recipient-Memory-Access"], recipient);
});
