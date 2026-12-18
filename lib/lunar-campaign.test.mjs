import assert from "node:assert/strict";
import { test } from "node:test";
import { lunarPresentation, lunarPreviewPrice, lunarWindow, showsLunarMarquee } from "./ui/lunar-campaign.ts";

test("Lunar preview derives original, savings and total only in preview mode", () => {
  assert.deepEqual(lunarPreviewPrice("preview", 5_500), { original: 5_500, savings: 275, total: 5_225 });
  assert.deepEqual(lunarPreviewPrice("preview", 12_495_678), { original: 12_495_678, savings: 624_784, total: 11_870_894 });
  assert.equal(lunarPreviewPrice("editorial", 5_500), undefined);
  assert.equal(lunarPreviewPrice(null, 5_500), undefined);
  assert.equal(lunarPreviewPrice("preview", undefined), undefined);
  assert.equal(lunarPreviewPrice("preview", 0), undefined);
});

test("editorial timing uses the Ho Chi Minh City offset and expires at the end boundary", () => {
  // Fixture window only. Production dates are deployment configuration.
  const schedule = lunarWindow("2027-02-01T09:00:00+07:00", "2027-02-03T20:00:00+07:00");
  assert.deepEqual(schedule, {
    startsAt: Date.parse("2027-02-01T02:00:00Z"), endsAt: Date.parse("2027-02-03T13:00:00Z"),
  });
  assert.equal(lunarPresentation(schedule, schedule.startsAt - 1, false), null);
  assert.equal(lunarPresentation(schedule, schedule.startsAt, false), "editorial");
  assert.equal(lunarPresentation(schedule, schedule.endsAt - 1, false), "editorial");
  assert.equal(lunarPresentation(schedule, schedule.endsAt, false), null);
  assert.equal(lunarPresentation(null, schedule.startsAt, false), null);
  assert.equal(lunarPresentation(null, schedule.startsAt, true), "preview");
});

test("invalid, ambiguous or reversed windows fail closed", () => {
  const end = "2027-03-05T20:00:00+07:00";
  for (const start of [undefined, end, "2027-04-06T00:00:00+07:00", "2027-02-30T00:00:00+07:00", "2027-02-02T00:00:00", "2027-02-02T00:00:00Z"]) {
    assert.equal(lunarWindow(start, end), null);
  }
});

test("marquee route policy applies to discovery pages and excludes transaction and redirect paths", () => {
  for (const path of ["/", "/about/", "/collection", "/collection/aurelia/", "/collection/aurelia/ring"]) {
    assert.equal(showsLunarMarquee(path), true, path);
  }
  for (const path of ["/collection/catalog", "/collection/guest-cart/", "/collection/aurelia/ring/edit", "/design/ring", "/cart", "/checkout", "/order-status", "/orders/order", "/profile", "/account/claims", "/memory/invitation", "/demo/webar", "/forgot-password"]) {
    assert.equal(showsLunarMarquee(path), false, path);
  }
});
