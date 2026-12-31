import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { claims, expect, gift, ineligible, invoiceNo, memory, order, purchased, receivedAt, test } from "./fixtures";

const collectionPath = "/account/rings";
const detailPath = (id: string) => collectionPath + "/" + id;
const selectionPath = (id: string) => collectionPath + "?selected=" + id;
const orderPath = "/orders?order=" + order.id;
const orderLink = (ringItemId: string) => orderPath + "&ring=" + ringItemId;

async function visit(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded", timeout: 90_000 });
  expect(response?.ok()).toBe(true);
}

async function screenshot(page: Page, info: TestInfo, name: string, fullPage = false) {
  const directory = process.env.MEMORA_MY_RINGS_SCREENSHOTS;
  if (!directory) return;
  const project = join(directory, info.project.name);
  await mkdir(project, { recursive: true });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await page.screenshot({ path: join(project, name + ".png"), animations: "disabled", fullPage,
    style: "nextjs-portal { display: none !important; }" });
}

async function expectRingOnly(page: Page) {
  const main = page.getByRole("main");
  await expect(main.getByText(/QA-RINGS-1701|QA-INVOICE-1701|QA-P[13]-1701|QA-PRIVATE-GIFT-ORDER|15(?:[.,\s])750(?:[.,\s])000/)).toHaveCount(0);
  await expect(main.getByText(/^(?:Completed|Home delivery|Payment history|Invoice total|Paid to date|Your order has been delivered\.)$/)).toHaveCount(0);
  await expect(main.getByRole("heading", { name: /Rings in this order|Payment|Invoice|Order items/ })).toHaveCount(0);
}

test.afterEach(async ({ mock }) => {
  expect(mock.writes, "The browser must not mutate the account, order or payment APIs").toEqual([]);
});

test("each same-name physical ring selects exactly its own order item and Back restores it", async ({ page, mock }, info) => {
  await visit(page, collectionPath);
  await expect(page).toHaveTitle("My Rings | Memora");
  await expect(page.getByRole("heading", { level: 1, name: /^My Rings/ })).toBeVisible();
  const reel = page.getByRole("group", { name: "Select a ring" });
  await expect(reel.getByRole("button")).toHaveCount(3);
  await expect(reel.getByRole("button", { name: /Nhẫn Dấu Ấn/ })).toHaveCount(2);

  for (const item of ineligible) {
    await expect(reel.getByRole("button", { name: new RegExp(item.displaySerial) })).toHaveCount(0);
  }

  await expectRingOnly(page);
  await screenshot(page, info, "my-rings");

  for (const [index, ring] of purchased.entries()) {
    const tile = reel.getByRole("button", { name: new RegExp(ring.displaySerial) });
    await tile.click();
    await expect(tile).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: "View ring details" })).toHaveAttribute("href", detailPath(ring.physicalId));
    await page.getByRole("link", { name: "View ring details" }).click();
    await expect(page).toHaveURL(url => url.pathname === detailPath(ring.physicalId));
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1, name: ring.name })).toBeVisible();
    await expect(main.getByText(ring.displaySerial, { exact: true })).toBeVisible();
    await expect(main.getByText(ring.material + " · Size " + ring.size)).toBeVisible();
    await expect(main.locator('time[datetime="' + receivedAt + '"]')).toBeVisible();
    await expect(main.getByText("Design preview")).toHaveCount(0);
    await expect(main.getByText("Under warranty")).toBeVisible();
    if (index === 0) await expect(main.getByRole("link", { name: "Open Digital Memory" })).toHaveAttribute("href", "/account/memory?card=" + memory.cardId);
    else await expect(main.getByRole("link", { name: "Open Digital Memory" })).toHaveCount(0);
    await expectRingOnly(page);

    const action = main.getByRole("link", { name: "View order item" });
    await expect(action).toHaveCount(1);
    await expect(action).toHaveAttribute("href", orderLink(ring.purchase.ringItemId));
    await screenshot(page, info, "ring-details-" + (index + 1));
    await action.click();
    await expect(page).toHaveURL(url => url.pathname + url.search === orderLink(ring.purchase.ringItemId));
    const siblings = page.getByRole("navigation", { name: "Rings in this order" });
    await expect(siblings.getByRole("button", { name: "Ring 0" + (index + 1) })).toHaveAttribute("aria-current", "true");
    await expect(siblings.getByRole("button", { name: "Ring 0" + (2 - index) })).not.toHaveAttribute("aria-current", "true");
    await expect(page.getByText("Order " + order.orderNo, { exact: true })).toBeVisible();
    await expect.poll(() => mock.orderItemReads.some(read => read.orderId === order.id && read.ringItemId === ring.purchase.ringItemId)).toBe(true);
    await screenshot(page, info, "order-ring-" + (index + 1));

    await page.goBack();
    await expect(page).toHaveURL(url => url.pathname === detailPath(ring.physicalId));
    await expect(main.getByText(ring.displaySerial, { exact: true })).toBeVisible();
    const backToRings = main.getByRole("link", { name: "My Rings", exact: true });
    await expect(backToRings).toHaveAttribute("href", selectionPath(ring.physicalId));
    await backToRings.click();
    await expect(page).toHaveURL(url => url.pathname + url.search === selectionPath(ring.physicalId));
    await expect(tile).toHaveAttribute("aria-pressed", "true");
  }

  await visit(page, orderLink(purchased[1].purchase.ringItemId));
  await expect(page.getByRole("navigation", { name: "Rings in this order" })).toBeVisible();
  await page.getByRole("button", { name: "Back to order" }).click();
  await expect(page).toHaveURL(url => url.pathname + url.search === orderPath);
  const orderDetail = page.locator("[data-order-detail]");
  await expect(orderDetail.getByText(order.orderNo, { exact: false }).first()).toBeVisible();
  await expect(orderDetail.getByText("Invoice total", { exact: true })).toBeVisible();
  await expect(orderDetail.getByText(/15[.,\s]750[.,\s]000/).first()).toBeVisible();
  await expect(orderDetail.getByRole("region", { name: "Home delivery" }).getByText("Delivered", { exact: true })).toBeVisible();
  await expect(orderDetail.getByRole("button", { name: /View specifications for Nhẫn Dấu Ấn, ring [12]/ })).toHaveCount(2);
  await expect(orderDetail.getByText(/Completed|Delivered/).first()).toBeVisible();
  await orderDetail.getByRole("button", { name: "Transactions", exact: true }).click();
  await expect(orderDetail.getByRole("button", { name: /View transaction for Deposit,.*Paid/ })).toBeVisible();
  await orderDetail.getByText("Balance paid", { exact: true }).click();
  await expect(orderDetail.getByRole("button", { name: /View transaction for Balance,.*Paid/ })).toBeVisible();
  await expect(orderDetail.getByText(invoiceNo, { exact: false })).toBeVisible();
  await screenshot(page, info, "order-overview", true);
});

test("required ownership proofs also gate direct ring details", async ({ page, mock }) => {
  for (const ring of ineligible) {
    await visit(page, detailPath(ring.physicalId));
    await expect(page.getByRole("heading", { name: "Ring unavailable" })).toBeVisible();
    await expect(page.getByText(ring.displaySerial, { exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "View order item" })).toHaveCount(0);
  }
  expect(mock.inventoryReads).toBeGreaterThanOrEqual(ineligible.length);
});

test("complete empty, unavailable with Retry, and expired sessions remain distinct", async ({ page, mock }, info) => {
  mock.mode = "empty";
  await visit(page, collectionPath);
  await expect(page.getByRole("heading", { name: "No verified rings yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "View orders" })).toHaveAttribute("href", "/orders");
  await screenshot(page, info, "verified-empty");

  mock.mode = "unavailable";
  await visit(page, collectionPath);
  await expect(page.getByRole("heading", { name: "Unable to load your rings" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No verified rings yet" })).toHaveCount(0);
  await screenshot(page, info, "unavailable");
  mock.mode = "inventory";
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("group", { name: "Select a ring" })).toBeVisible();

  mock.mode = "expired";
  const destination = detailPath(purchased[1].physicalId);
  await visit(page, destination);
  const signIn = page.getByRole("main").getByRole("link", { name: "Sign in", exact: true });
  await expect(signIn).toHaveAttribute("href", "/profile?" + new URLSearchParams({ next: destination }));
  await expect(page.getByText(purchased[1].displaySerial, { exact: true })).toHaveCount(0);
  await screenshot(page, info, "session-expired");
});

test("recipient sees ring care without the gift order, and another account receives no details", async ({ page, mock }, info) => {
  await visit(page, selectionPath(gift.physicalId));
  await expect(page.getByRole("button", { name: new RegExp(gift.displaySerial) })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "View ring details" }).click();
  await expect(page.getByText("Verified gift", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "View service request" })).toHaveAttribute("href",
    "/account/claims?" + new URLSearchParams({ claim: claims.claimId, page: "1", status: claims.status }));
  await expect(page.getByRole("link", { name: "View order item" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open Digital Memory" })).toHaveCount(0);
  await expectRingOnly(page);
  await screenshot(page, info, "verified-gift");

  mock.mode = "missing-order-link";
  await visit(page, detailPath(purchased[0].physicalId));
  await expect(page.getByText(purchased[0].displaySerial, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "View order item" })).toHaveCount(0);

  for (const mode of ["other-account", "mismatched-detail"] as const) {
    mock.mode = mode;
    await visit(page, detailPath(purchased[0].physicalId));
    await expect(page.getByRole("heading", { name: "Ring unavailable" })).toBeVisible();
    await expect(page.getByText(purchased[0].displaySerial, { exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "View order item" })).toHaveCount(0);
  }
});

test("legacy bookmarks preserve selection and care fragment on the canonical route", async ({ page }) => {
  const ring = purchased[1];
  await visit(page, "/account/jewelry?selected=" + ring.physicalId);
  await expect(page).toHaveURL(url => url.pathname + url.search === selectionPath(ring.physicalId));
  await expect(page.getByRole("button", { name: new RegExp(ring.displaySerial) })).toHaveAttribute("aria-pressed", "true");
  await visit(page, "/account/jewelry/" + ring.physicalId + "#care");
  await expect(page).toHaveURL(url => url.pathname + url.hash === detailPath(ring.physicalId) + "#care");
  await expect(page.getByRole("heading", { name: "Warranty & care" })).toBeFocused();
});

test("profile navigation exposes My Rings and its canonical link", async ({ page }) => {
  await visit(page, "/profile");
  const navigation = page.getByRole("navigation", { name: "Your account" });
  await expect(navigation.getByRole("link", { name: "My Rings" })).toHaveAttribute("href", collectionPath);
  await expect(navigation.getByRole("link", { name: "My Jewelry" })).toHaveCount(0);
});
