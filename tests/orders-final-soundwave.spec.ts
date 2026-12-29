import { expect, test } from "@playwright/test";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";
const orderId = "baaaaaaa-0000-4000-a000-000000000012";
const version = "f1aaaaaa-0000-4000-a000-000000000023";
const sw = {
  id: "caaaaaaa-0000-4000-a000-000000000021", templateName: "Memora Bar Ring", itemNo: 1,
  personalizationPackage: "SOUNDWAVE", review: { status: "CHANGES_REQUESTED" },
};
const fp = {
  id: "caaaaaaa-0000-4000-a000-000000000023", templateName: "Memora Signet", itemNo: 2,
  personalizationPackage: "FINGERPRINT", currentVersionId: version, review: { status: "DRAFT" },
};
const ready = { state: "ready", value: [] };
const date = "2026-12-19T08:00:00Z";

for (const mixed of [false, true]) {
  test(mixed ? "only the ready fingerprint opens Studio" : "a paid SoundWave order has no further recording task", async ({ page }) => {
    const rings = mixed ? [sw, fp] : [sw];
    const order = { id: orderId, orderNo: "ORD-QA-12", status: "DESIGN_IN_PROGRESS", createdAt: date, updatedAt: date };
    const requests: string[] = [];
    await page.route("**/api/**", route => {
      const { pathname, searchParams } = new URL(route.request().url());
      if (pathname === "/api/account/session") return route.fulfill({ json: {
        state: "signed-in", account: { id: "qa", email: "customer@example.test", fullName: "QA" },
      } });
      if (pathname === "/api/account/orders" && searchParams.get("order") === orderId && !searchParams.has("timeline")) {
        return route.fulfill({ json: {
          order, rings, quotes: ready, confirmations: ready, consents: ready, personalizationSources: ready,
          payments: { state: "ready", value: [{ id: version, transactionType: "PAYMENT", paymentStage: "DEPOSIT_P1",
            status: "SUCCEEDED", amount: 500000, currency: "VND", requestedAt: date }] },
          nextPayment: { state: "absent" }, invoice: { state: "absent" }, storeHandoverStatusAvailable: false,
          personalizationConsent: { state: "complete", acceptedRingIds: rings.map(ring => ring.id) },
          fingerprintSources: mixed ? [{ ringId: fp.id, status: "READY" }] : [],
          // A legacy response must never re-enable recording or review.
          soundwaveUploadScopes: [{ rings: [sw] }], recordedSoundwaveRings: [sw.id],
        } });
      }
      if (pathname.includes("/orders/soundwave")) requests.push(pathname);
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto(origin + "/orders?order=" + orderId, { waitUntil: "domcontentloaded" });
    await expect(page.locator("#order-rings")).toContainText(sw.templateName);
    await expect(page.getByRole("main")).not.toContainText(/SoundWave Studio|upload is temporarily unavailable|changes requested|ready to submit/i);
    const studios = page.locator('main a[href*="/personalize?"]');
    await expect(studios).toHaveCount(mixed ? 1 : 0);
    if (mixed) {
      await expect(studios).toHaveText("Open Fingerprint Studio");
      await expect(studios).toHaveAttribute("href", new RegExp("ring=" + fp.id + "&version=" + version));
    } else {
      await expect(page.getByText("Review consent", { exact: true })).toHaveCount(0);
    }
    expect(requests).toEqual([]);
  });
}

test("retired SoundWave links return to their order", async ({ page }) => {
  await page.route("**/api/**", route => route.fulfill({ status: 401, json: {} }));
  for (const query of ["upload=" + sw.id, "editor=soundwave&ring=" + sw.id + "&version=" + version + "&step=review"]) {
    await page.goto(origin + "/orders/" + orderId + "/personalize?" + query, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(origin + "/orders?order=" + orderId);
  }
});
