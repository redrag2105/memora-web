import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/account/orders/redelivery-payment/route.ts";
import { GET as guestGet, POST as guestPost } from "../app/api/guest/orders/redelivery-payment/route.ts";

test("Retired redelivery fee cannot trigger a gateway request, including on replay", async (t) => {
  const network = t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected upstream request"));
  const origin = "https://shop.example.test";
  for (const handler of [GET, guestGet, POST, guestPost]) {
    for (const data of [{}, { orderId: crypto.randomUUID(), quoteId: crypto.randomUUID(), reason: "Change price" },
      { orderId: crypto.randomUUID(), stage: "MILESTONE_P2", snapshot: "a".repeat(64) }]) {
      const request = new Request(origin + "/api/account/orders/redelivery-payment", {
        method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await handler(request.clone());
        assert.equal(response.status, 410);
        assert.deepEqual(Object.keys(await response.json()), ["error"]);
      }
    }
  }
  assert.equal(network.mock.callCount(), 0);
});
