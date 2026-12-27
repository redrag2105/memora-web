import { expect, test, type Page } from "@playwright/test";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";

test("signed-out orders switch to Guest and back without a reload, preserving old delivery links", async ({ page }) => {
  const id = "baaaaaaa-0000-4000-a000-000000000010";
  const notice = "baaaaaaa-0000-4000-a000-000000000011";
  const query = `?order=${id}&notice=${notice}`;
  for (const endpoint of ["session*", "refresh"]) {
    await page.route("**/api/account/" + endpoint, route => route.fulfill({ json: { state: "signed-out" } }));
  }
  await page.route("**/api/account/orders*", route => route.fulfill({ status: 401, json: {} }));
  await page.route("**/api/account/guest-orders/link", route => route.fulfill({ status: 401, json: {} }));
  await page.route("**/api/guest/orders*", route => route.fulfill({ status: 401, json: { verification: "required" } }));
  await page.goto(origin + "/order-status" + query + "#order-payment-due", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(origin + "/orders" + query + "#order-payment-due");
  const main = page.getByRole("main");
  const login = main.getByRole("link", { name: "Sign in", exact: true });
  await expect(login).toHaveAttribute("href", "/profile?next=" + encodeURIComponent("/orders" + query));
  await main.getByRole("link", { name: "Track a guest order" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page).toHaveURL(origin + `/orders?order=${id}&view=guest&notice=${notice}`);
  await main.getByRole("link", { name: "View account orders" }).click();
  await expect(login).toBeVisible();
  await expect(page).toHaveURL(origin + "/orders" + query);
});

async function openOrders(page: Page, count: number, withPair = false) {
  const orders = Array.from({ length: count }, (_, i) => ({
    id: `baaaaaaa-0000-4000-a000-00000000001${i}`,
    orderNo: `ORD-DEMO-000${i}`,
    status: i === 0 ? "AWAITING_P1" : "COMPLETED",
    createdAt: `2026-12-${20 - i}T08:00:00Z`,
    itemsCount: i === 0 && withPair ? 2 : 1, totalAmount: 7250000, currency: "VND",
  }));
  await page.route("**/api/account/session*", route => route.fulfill({ json: {
    state: "signed-in", account: { id: "demo", email: "customer@example.test", fullName: "Nguyễn Ánh Dương" },
  } }));
  await page.route("**/api/account/orders*", route => {
    const query = new URL(route.request().url()).searchParams;
    return route.fulfill({ json: query.has("designOrders") ? orders.map(({ id, status, itemsCount }) => ({
      id, status, rings: [{ id, itemNo: 1, templateName: id === orders[1]?.id
        ? "Memora Signet Ring - Fingerprint & Gemstone" : "Nhẫn Dấu Ấn", materialName: "Rose Gold 18K" },
        ...(itemsCount === 2 ? [{ id: "baaaaaaa-0000-4000-a000-000000000099", itemNo: 2,
          templateName: "Nhẫn Mây Đỏ", materialName: "Platinum 950" }] : [])],
    })) : { page: 1, totalPages: 1, total: count, limit: 12, orders } });
  });
  await page.goto(origin + "/orders", { waitUntil: "domcontentloaded" });
  const reel = page.getByRole("group", { name: "Select order" });
  await expect(reel.locator("[aria-pressed]")).toHaveCount(count, { timeout: 30_000 });
  return reel;
}

test.use({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await page.route("**/api/account/guest-orders/**", route => route.fulfill({ status: 401, json: {} }));
  await page.route("**/api/account/refresh*", route => route.fulfill({ status: 403, json: {} }));
  await page.route("**/api/account/notifications**", route => route.fulfill({ json: { items: [], unreadCount: 0 } }));
  await page.route("**/api/account/cart**", route => route.fulfill({ json: { items: [] } }));
});

const noOrders = { page: 1, totalPages: 0, total: 0, limit: 12, orders: [] };

test("an account list error can recover to a first purchase without the legacy list", async ({ page }) => {
  let failed = true;
  await page.route("**/api/account/orders*", route => route.fulfill(failed
    ? { status: 503, json: {} } : { json: noOrders }));
  await page.goto(origin + "/orders");
  const scene = page.locator("main [data-order-scene]");
  await expect(scene).toHaveAttribute("data-order-scene", "interrupted", { timeout: 15000 });
  await expect(scene.getByRole("alert")).toBeVisible();
  failed = false;
  await scene.getByRole("button", { name: "Try again" }).click();
  await expect(scene).toHaveAttribute("data-order-scene", "empty");
  await expect(scene.getByRole("link", { name: "Explore collection" })).toHaveAttribute("href", "/collection");
  await expect(page.getByRole("button", { name: "Refine" })).toHaveCount(0);
});

test("guest with no purchases can end verification and enter another email", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.route("**/api/guest/orders*", route => route.fulfill({
    json: route.request().method() === "DELETE" ? { ok: true } : noOrders,
  }));
  await page.goto(origin + "/orders?view=guest");
  await expect(page.locator("[data-order-scene=empty]")).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Review account link")).toHaveCount(0);
  await page.getByRole("button", { name: "Use another email" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("invalid guest link keeps guest context and never requests an account order", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/account/orders*", route => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto(origin + "/orders?view=guest&order=invalid");
  const scene = page.locator("[data-order-scene=access]");
  await expect(scene.getByRole("heading", { name: "Invalid order link" })).toBeVisible();
  await expect(scene.getByRole("link", { name: "Back to orders" })).toHaveAttribute("href", "/orders?view=guest");
  expect(requests).toEqual([]);
});

test("empty search returns to the current 3D order list and restores input focus", async ({ page }) => {
  await openOrders(page, 3);
  await page.getByRole("button", { name: "Find an order" }).click();
  const input = page.getByRole("textbox", { name: "Ring or order number" });
  await input.fill("No such design");
  await page.getByRole("button", { name: "Show all orders" }).click();
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await expect(page.getByRole("button", { name: "Show all orders" })).toHaveCount(0);
});

test("Find keeps the selected order while the first row slides under the pointer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const reel = await openOrders(page, 10);
  await reel.locator("[aria-pressed]").nth(4).click();
  const search = page.getByRole("search");
  await page.getByRole("button", { name: "Find an order" }).click();
  await search.evaluate(async panel => {
    const slide = panel.getAnimations().find(animation => animation instanceof CSSTransition);
    if (!slide) throw Error("Expected the search panel to slide in");
    slide.pause();
    slide.currentTime = Number(slide.effect!.getTiming().duration) * .75;
    const first = panel.querySelector("[data-result]")!;
    first.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", movementX: 1 }));
    await new Promise(resolve => setTimeout(resolve, 300));
    slide.finish();
  });
  const selected = search.locator('[aria-current="true"]');
  await expect(selected).toContainText("ORD-DEMO-0004");
  await expect(selected).toBeInViewport();
  await page.getByRole("button", { name: "Refine" }).click();
  await expect(page.getByRole("combobox", { name: "Status" })).toBeVisible();
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(reel.locator('[aria-pressed="true"]')).toContainText("ORD-DEMO-0004");
});

test("ring names keep shared words together and clean up after quick changes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openOrders(page, 3, true);
  const stage = page.locator("section[data-search]");
  const next = page.getByRole("button", { name: "Next ring" });
  await expect(next).toBeEnabled();
  await expect(stage.locator("[data-order-morph]")).toHaveCount(0);
  // Read the animated layer as it is inserted so this stays independent of frame rate.
  const { words, offset } = await next.evaluate(button => new Promise<{ words: string[]; offset: number }>((resolve) => {
    const observer = new MutationObserver(() => {
      const marks = Array.from(document.querySelectorAll("[data-order-morph] i"));
      const incoming = marks.find(node => node.textContent === "Mây");
      if (!incoming) return;
      observer.disconnect();
      const { transform } = getComputedStyle(incoming);
      resolve({
        words: marks.map(node => node.textContent ?? ""),
        offset: transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42,
      });
    });
    observer.observe(button.closest("[data-search]")!, { childList: true, subtree: true });
    (button as HTMLButtonElement).click();
  }));
  expect(words.filter(word => word === "Nhẫn")).toHaveLength(1);
  expect(offset).toBe(0);
  expect(words).toEqual(expect.arrayContaining(["Dấu", "Ấn", "Mây", "Đỏ"]));
  await page.getByRole("button", { name: "Previous ring" }).evaluate(button => (button as HTMLButtonElement).click());
  await expect(stage.locator("[data-order-morph]")).toHaveCount(0);
  await expect(stage.locator("[data-order-copy] h2")).toHaveCSS("opacity", "1");
  await expect(page.getByRole("heading", { name: "Nhẫn Dấu Ấn" })).toBeVisible();
});

test("a second ring survives search, filters and a return to the stage", async ({ page }) => {
  await openOrders(page, 3, true);
  await page.getByRole("button", { name: "Next ring" }).click();
  await expect(page.locator("[data-order-morph]")).toHaveCount(0);
  const title = page.getByRole("heading", { name: "Nhẫn Mây Đỏ" });
  await expect(title).toBeVisible();
  await page.getByRole("button", { name: "Find an order" }).click();
  const refine = page.getByRole("button", { name: "Refine" });
  await refine.click();
  await page.getByRole("combobox", { name: "Ordered" }).click();
  await page.getByRole("option", { name: "Custom date range" }).click();
  await expect(page.getByRole("button", { name: "From" })).toBeVisible();
  await page.getByRole("combobox", { name: "Sort by" }).click();
  await page.getByRole("option", { name: "Oldest first" }).click();
  await expect(page.locator("[data-result]").last()).toHaveAttribute("aria-current", "true");
  await refine.click();
  await expect(page.getByRole("combobox", { name: "Status" })).toHaveCount(0);
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(title).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Ring in order" })).toHaveText("Ring 2 / 2");
});

test("the edition fits descenders inside its clamp on the stage and in search", async ({ page }) => {
  const reel = await openOrders(page, 3);
  await reel.locator("[aria-pressed]").nth(1).click();
  const edition = page.locator("[data-order-copy] h2 span");
  await expect(edition).toHaveText("Fingerprint & Gemstone");
  for (const width of [1920, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1920 ? 1080 : 844 });
    for (const searching of [false, true]) {
      if (searching) await page.getByRole("button", { name: "Find an order" }).click();
      const clearance = await edition.evaluate(async element => {
        await document.fonts.ready;
        const range = document.createRange();
        range.selectNodeContents(element);
        const box = element.getBoundingClientRect();
        const text = range.getBoundingClientRect();
        return Math.min(text.top - box.top, box.bottom - text.bottom);
      });
      expect(clearance).toBeGreaterThanOrEqual(-1);
    }
    await page.getByRole("button", { name: "Close search" }).click();
  }
});

test("the ring stays centered in its stage when opening and closing search", async ({ page }) => {
  const reel = await openOrders(page, 6);
  const stage = page.locator("section[data-search]");
  const ring = stage.locator("[data-rotatable]").first();
  for (const [width, height] of [[1920, 1080], [1534, 869], [390, 844], [320, 700]]) {
    await page.setViewportSize({ width, height });
    const mobile = width < 851;
    const checkCenter = async (searching: boolean) => {
      await expect(stage).toHaveAttribute("data-search", String(searching));
      const area = (await stage.boundingBox())!;
      const model = (await ring.boundingBox())!;
      const centerX = (model.x + model.width / 2 - area.x) / area.width;
      const centerY = (model.y + model.height / 2 - area.y) / area.height;
      if (searching) {
        expect(centerX).toBeCloseTo(mobile ? .22 : .195, 2);
        expect(centerY).toBeLessThan(mobile ? .24 : .46);
      } else {
        expect(centerX).toBeCloseTo(mobile ? .50 : .70, 2);
        expect(centerY).toBeCloseTo(mobile ? .27 : .45, 2);
        expect(model.y + model.height).toBeLessThan((await reel.boundingBox())!.y);
      }
    };
    await checkCenter(false);
    await page.getByRole("button", { name: "Find an order" }).click();
    await checkCenter(true);
    await page.getByRole("button", { name: "Close search" }).click();
    await checkCenter(false);
  }
});

for (const count of [1, 2, 3, 4, 5, 6]) {
  test(`Order carousel only offers arrows for hidden content (count = ${count})`, async ({ page }) => {
    const reel = await openOrders(page, count);
    const arrows = reel.getByRole("button", { name: /^(Previous|Next) order$/ });
    const items = reel.locator("[aria-pressed]");
    await expect(arrows).toHaveCount(count > 5 ? 2 : 0);
    const status = page.locator("p[aria-live=polite]");
    await expect(status).toContainText("Awaiting initial payment");
    await items.first().press("End");
    await expect(items.last()).toHaveAttribute("aria-pressed", "true");
    if (count > 1) await expect(status).toContainText("Completed");

    for (const width of [390, 320, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      const overflow = count > (width < 400 ? 2 : 5);
      await expect(arrows).toHaveCount(overflow ? 2 : 0);
      await expect(items.last()).toBeInViewport({ ratio: 0.98 });
      if (overflow) {
        await expect(arrows.last()).toBeDisabled();
        await expect(arrows.first()).toBeEnabled();
      }
    }
  });
}

test("verified guests can find a ring beyond page one without using the account orders API", async ({ page }) => {
  const orders = Array.from({ length: 14 }, (_, i) => ({
    id: `baaaaaaa-0000-4000-a000-0000000000${10 + i}`,
    orderNo: `ORD-GUEST-${10 + i}`, status: "COMPLETED", itemsCount: 1,
    createdAt: `2026-12-${26 - i}T08:00:00Z`, totalAmount: null, currency: "VND",
  }));
  const accountRequests: string[] = [];
  const batchSizes: number[] = [];
  await page.route("**/api/account/session*", route => route.fulfill({ json: { state: "signed-out" } }));
  await page.route("**/api/account/orders*", route => {
    accountRequests.push(route.request().url());
    return route.abort();
  });
  await page.route("**/api/guest/orders*", route => {
    const params = new URL(route.request().url()).searchParams;
    const ids = params.get("designOrders")?.split(",");
    if (ids) {
      batchSizes.push(ids.length);
      return route.fulfill({ json: ids.map(id => ({ id, rings: [{
        itemNo: 1, templateName: id === orders.at(-1)?.id ? "Nhẫn Mây Đỏ" : "Nhẫn Dấu Ấn", targetSize: 12.5,
      }] })) });
    }
    return route.fulfill({ json: params.has("history") ? { orders } :
      { page: 1, totalPages: 2, total: orders.length, limit: 12, orders: orders.slice(0, 12) } });
  });
  await page.goto(origin + "/orders?view=guest", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Find an order" }).click();
  await page.getByLabel("Ring or order number").fill("nhan may do");
  const link = page.getByRole("search").getByRole("link", { name: /ORD-GUEST-23/ });
  await expect(link).toHaveAttribute("href", /view=guest&order=.*23&/);
  await expect(page.getByText("Size 12.5", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(page).toHaveURL(origin + "/orders?view=guest");
  await expect(page.locator("[data-open-order]")).toHaveAttribute("href", /view=guest&order=.*23$/);
  await page.getByRole("button", { name: "Find an order" }).click();
  await expect(page.getByRole("search").locator('[aria-current="true"]')).toContainText("ORD-GUEST-23");
  await expect(page.getByRole("button", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
  expect(batchSizes.length).toBeGreaterThanOrEqual(2);
  expect(Math.max(...batchSizes)).toBeLessThanOrEqual(12);
  expect(accountRequests).toEqual([]);
});
