import { chromium, expect, test, type Page } from "@playwright/test";
import { loadEnvConfig } from "@next/env";
import { baseURL, Blocked, desktop, launchOptions, outsideRepo, pending, type Shot } from "./capture";

type Take = (shot: Shot, page?: Page) => Promise<void>;
type Checkpoint = (value: string) => void;

function qaGateway(requirement: string, needsCatalog = false) {
  const approved = process.env.REPORT6_QA_GATEWAY_ORIGIN;
  if (!approved) throw new Blocked(`Environment / authorization: ${requirement} requires a team-approved QA Gateway. The current run has no approved QA Gateway.`);
  loadEnvConfig(process.cwd(), true);
  const account = new URL(process.env.MEMORA_ACCOUNT_API_BASE_URL || baseURL);
  const publicApi = new URL(process.env.MEMORA_PUBLIC_API_BASE_URL || baseURL);
  if (account.hostname === "api.memora.style" || account.origin !== approved ||
      (needsCatalog && publicApi.origin !== approved) || process.env.MEMORA_ACCOUNT_ORIGIN !== new URL(baseURL).origin) {
    throw new Blocked(`Environment / authorization: ${requirement} requires the approved non-production Gateway and a matching account origin on the running web server.`);
  }
}

function configured(key: string, instruction: string) {
  const value = process.env[key];
  if (!value) throw new Blocked(`Test data / permissions: ${instruction}.`);
  return value;
}

async function account(requirement: string, run: (page: Page) => Promise<void>) {
  qaGateway(requirement);
  const profile = configured("REPORT6_ACCOUNT_PROFILE", "Provide a dedicated browser profile outside the repo, signed in through My Memora with an authorized synthetic QA owner");
  const context = await chromium.launchPersistentContext(outsideRepo(profile), {
    ...desktop, ...launchOptions, baseURL, channel: process.env.REPORT6_BROWSER_CHANNEL || undefined,
  });
  try {
    const page = context.pages()[0] || await context.newPage();
    const session = page.waitForResponse((res) => new URL(res.url()).pathname === "/api/account/session" && res.request().method() === "GET");
    await page.goto("/profile");
    const response = await session;
    if (!response.ok() || (await response.json()).state !== "signed-in") {
      throw new Blocked("Authorization: the dedicated QA browser has no valid signed-in owner session. Sign in through My Memora and retry.");
    }
    await run(page);
  } finally {
    await context.close();
  }
}

async function saveToCart(page: Page) {
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  const cart = page.getByRole("link", { name: /Cart, \d+ selected rings/ });
  await expect(cart).toBeVisible({ timeout: 30_000 });
  await cart.click();
  await expect(page).toHaveURL(/\/cart(?:[?#]|$)/);
}

export async function guestCheckout(page: Page, take: Take, checkpoint: Checkpoint, configure: () => Promise<void>) {
  qaGateway("Guest Cart/Checkout with a quoteable NONE ring", true);
  checkpoint("guest Studio save receipt and exact Cart selection");
  await configure();
  await saveToCart(page);
  const picks = page.getByRole("region", { name: "Cart items" }).getByRole("checkbox");
  await expect(picks.first()).toBeVisible();
  await picks.first().check();
  await page.getByRole("link", { name: /Checkout|Continue to checkout/i }).click();
  checkpoint("reviewed guest checkout with contact, fulfillment and exact ring pricing");
  await expect(page).toHaveURL(/\/checkout/);
  await expect(page.getByRole("list", { name: "Selected designs" }).getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("radio", { name: "Pick up at the store" })).toBeVisible();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await expect(page.getByText("Verify your email", { exact: true })).toBeVisible();
  await take("6.11a-Guest-Checkout");
  if (!pending("6.11b-Guest-Email-Verification")) return;
  checkpoint("an email challenge sent to the authorized guest QA inbox");
  const email = configured("REPORT6_GUEST_QA_EMAIL", "Provide an approved documentation-safe guest QA email inbox for a single verification challenge");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send email code" }).click();
  const code = page.getByLabel("Six-digit code");
  await expect(code).toBeVisible();
  await expect(code).toBeEmpty();
  await code.scrollIntoViewIfNeeded();
  await take("6.11b-Guest-Email-Verification");
}

export async function accountCart(_page: Page, take: Take, checkpoint: Checkpoint) {
  await account("Owner Cart and a disposable Design Code draft", async (page) => {
    const design = configured("REPORT6_CART_RING", "Provide the exact display name of a disposable saved ring in the QA account Cart");
    checkpoint("the pre-existing QA Cart draft and its ring thumbnail");
    await page.goto("/cart");
    const items = page.getByRole("region", { name: "Cart items" });
    await expect(items.getByText(design, { exact: true })).toBeVisible();
    const row = items.getByRole("article").filter({ has: page.getByRole("heading", { name: design, exact: true }) });
    await expect(row.locator('[data-design-thumbnail="ready"] img')).toBeVisible();
    await take("6.09a-Website-Cart", page);
    if (!pending("6.09b-Design-Code")) return;
    const code = configured("REPORT6_DISPOSABLE_DESIGN_CODE", "Provide an approved disposable QA Design Code for a synthetic ring suitable for raw documentation");
    checkpoint("a verified design preview in the existing Cart Design Code ticket");
    await page.getByText("Have a Design Code?", { exact: true }).click();
    await expect(page.locator('[data-design-ticket-open="true"]')).toBeVisible();
    await page.getByLabel("Design Code", { exact: true }).fill(code);
    await page.getByRole("button", { name: "Preview design" }).click();
    const expires = page.getByText("Code expires", { exact: true });
    await expect(expires).toBeVisible();
    await expires.scrollIntoViewIfNeeded();
    await take("6.09b-Design-Code", page);
  });
}

export async function orders(_page: Page, take: Take, checkpoint: Checkpoint) {
  await account("An owned QA order with Ring Items and real activity", async (page) => {
    const order = configured("REPORT6_ORDER_NUMBER", "Provide the safe display number of an owned QA order with real Ring Items and recorded activity");
    checkpoint("the owner-scoped order gallery and exact QA order");
    await page.goto("/order-status");
    const list = page.getByRole("list", { name: "Account orders" });
    const entry = list.getByRole("link").or(list.getByRole("button")).filter({ hasText: order });
    await expect(entry).toBeVisible();
    await take("6.20a-Website-Orders", page);
    if (!pending("6.20b-Order-Activity")) return;
    checkpoint("the same order's Ring Items and recorded Order activity");
    await entry.click();
    await expect(page.getByRole("button", { name: /View ring/ }).first()).toBeVisible();
    await page.getByRole("button", { name: "View order activity" }).click();
    const events = page.getByRole("list", { name: "Recorded order events" });
    await expect(events.getByRole("listitem").first()).toBeVisible();
    await events.scrollIntoViewIfNeeded();
    await take("6.20b-Order-Activity", page);
  });
}

export async function claim(_page: Page, take: Take, checkpoint: Checkpoint) {
  await account("An owned Claim for a delivered QA Ring Item", async (page) => {
    const number = configured("REPORT6_CLAIM_NUMBER", "Provide the safe QA claim number for a delivered Ring Item with recorded service and status");
    checkpoint("the authorized claim detail and recorded service and status");
    await page.goto("/account/claims");
    await page.getByRole("button", { name: `View claim ${number}`, exact: true }).click();
    await expect(page.getByRole("heading", { name: number, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Refresh claim" })).toBeVisible();
    await take("6.28-Website-Claim-Details", page);
  });
}

export async function memoryOwner(_page: Page, take: Take, checkpoint: Checkpoint) {
  await account("An active, opted-in FP/SW QA Memory card after handover", async (page) => {
    const ring = configured("REPORT6_MEMORY_RING", "Provide the documentation-safe Ring Item identifier for an active QA Memory with synthetic content and share permission");
    await page.goto("/account/memory");
    await page.getByRole("button", { name: `View Memory card for ring ${ring}`, exact: true }).click();
    const pin = page.getByRole("button", { name: /^(Change PIN|Set up PIN)$/ });
    if (pending("6.25a-Memory-PIN")) {
      checkpoint("the eligible card's empty setup or change PIN form");
      await pin.click();
      const newPin = page.getByLabel("New PIN", { exact: true });
      await expect(newPin).toBeEmpty();
      await newPin.scrollIntoViewIfNeeded();
      await take("6.25a-Memory-PIN", page);
      await pin.click();
    }
    if (!pending("6.25b-Memory-Invitation")) return;
    checkpoint("the enabled invite form for the same opted-in QA card");
    await page.getByRole("button", { name: "Invite someone" }).click();
    const email = page.getByLabel("Recipient email", { exact: true });
    await expect(email).toBeEmpty();
    await email.scrollIntoViewIfNeeded();
    await take("6.25b-Memory-Invitation", page);
  });
}

export async function recipient(page: Page, take: Take, checkpoint: Checkpoint) {
  qaGateway("Recipient access from a valid, separate QA invitation");
  if (process.env.REPORT6_RECIPIENT_INTERACTIVE !== "1") {
    throw new Blocked("Test data / interactive verification: provide a valid QA invitation, an authorized inbox operator and the correct Memory PIN.");
  }
  test.setTimeout(330_000);
  await page.goto("/memory/invitation");
  checkpoint("the operator's real email and PIN verification in a separate browser, followed by authorized Memory contents");
  const contents = page.getByRole("region", { name: "Shared memory contents" });
  await expect(contents).toBeVisible({ timeout: 300_000 });
  await expect(contents.getByText("This memory has no viewable content.")).toBeHidden();
  await take("6.26-Recipient-Memory-Access");
}
