import { test as base } from "@playwright/test";
import { readMyRingsFixture, type MyRingsFixtureMode } from "../../scripts/quality/my-rings-fixture";

export { claims, gift, ineligible, invoiceNo, memory, order, purchased, receivedAt, total } from "../../scripts/quality/my-rings-fixture";

type Mock = {
  mode: MyRingsFixtureMode;
  inventoryReads: number;
  orderItemReads: Array<{ orderId: string; ringItemId: string }>;
  writes: string[];
};

export const test = base.extend<{ mock: Mock }>({
  mock: [async ({ context, baseURL }, run) => {
    const origin = new URL(baseURL!).origin;
    const mock: Mock = { mode: "inventory", inventoryReads: 0, orderItemReads: [], writes: [] };
    await context.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      const respond = (body: unknown, status: number) => route.fulfill({
        json: body, status, headers: { "Cache-Control": "private, no-store" },
      });
      if (request.method() !== "GET" && request.method() !== "HEAD") {
        mock.writes.push(request.method() + " " + url.pathname);
        return respond({ error: "My Rings fixture is read-only." }, 403);
      }
      if (!url.pathname.startsWith("/api/")) return route.continue();
      if (url.pathname === "/api/account/jewelry") mock.inventoryReads++;
      const orderId = url.searchParams.get("order");
      const ringItemId = url.searchParams.get("ring");
      if (url.pathname === "/api/account/orders" && orderId && ringItemId) {
        mock.orderItemReads.push({ orderId, ringItemId });
      }
      const { body, status } = readMyRingsFixture(url, mock.mode);
      return respond(body, status);
    });
    await run(mock);
  }, { auto: true }],
});

export { expect } from "@playwright/test";
