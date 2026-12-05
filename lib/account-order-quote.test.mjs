import assert from "node:assert/strict";
import test from "node:test";
import { accountQuoteDetailSchema, readOrderQuotes, readPublishedOrderQuote } from "./account-order-quote.ts";

const orderId = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const quoteId = "32d0f83d-fd00-4d08-8e22-fc73555b0e13";
const secondQuoteId = "49cc397a-d195-4344-98f4-06f961373a73";
const firstRing = { id: "891565ba-d043-4f6a-b45c-9f8ea6e1ced0", itemNo: 1 };
const secondRing = { id: "4b7f41e6-1960-4abb-abea-8e8fe3d46425", itemNo: 2 };
const time = "2026-12-03T03:00:00.000Z";
const summary = {
  id: quoteId, quoteNo: "QUO-100", quoteType: "FINAL", versionNo: 2, status: "ISSUED", createdAt: time,
  subtotalAmount: 9_500_000, deliveryAmount: 20_000, adjustmentAmount: -10_000, totalAmount: 9_510_000,
  currency: "VND",
};
const details = { ...summary, privateMetadata: "private", items: [{
  id: "api-line", componentType: "RING_BLANK", description: "18K gold blank", quantity: 1,
  unitAmount: 4_500_000, lineAmount: 4_500_000, priceSourceType: "internal",
  ringItemId: firstRing.id,
}, {
  id: "another-api-line", componentType: "RING_BLANK", quantity: 1, unitAmount: 5_000_000, lineAmount: 5_000_000,
  ringItemId: secondRing.id,
}, {
  id: "third-api-line", componentType: "DELIVERY", quantity: 1, unitAmount: 20_000, lineAmount: 20_000, ringItemId: "",
}] };
const envelope = (data) => ({ statusCode: 200, data });

test("quote lists project only visible summaries and verify the runtime order wrapper", () => {
  const historical = { ...summary, id: secondQuoteId, status: "SUPERSEDED", issuedAt: time };
  const published = readOrderQuotes(envelope({ orderId, quotes: [details, historical,
    { ...historical, issuedAt: "" }, { ...details, id: secondQuoteId, status: "DRAFT", issuedAt: time },
  ] }), orderId);
  assert.deepEqual(published, [summary, historical]);
  assert.deepEqual(readOrderQuotes(envelope([details]), orderId), [summary]);
  assert.deepEqual(readOrderQuotes(envelope({ orderId }), orderId), []);
  assert.throws(() => readOrderQuotes(envelope({ orderId: secondQuoteId, quotes: [details] }), orderId));
  assert.throws(() => readOrderQuotes(envelope({ orderId, quotes: [details, details] }), orderId), /Duplicate/);
});

test("exact quote details bind visible commercial facts and project the matching ring number only", () => {
  const data = readPublishedOrderQuote(envelope({ ...details, status: "ACCEPTED" }), summary, [firstRing, secondRing]);
  assert.equal(data.quote.status, "ACCEPTED");
  assert.equal(data.quote.id, quoteId);
  assert.deepEqual(data.lines.map((line) => line.ringNumber), [1, 2, undefined]);
  assert.equal(data.lines[0].description, "18K gold blank");
  assert.deepEqual(accountQuoteDetailSchema.parse(data), data);
  assert.doesNotMatch(JSON.stringify(data), /private|priceSourceType|api-line|ringItemId/);
  for (const changed of [
    { id: secondQuoteId }, { versionNo: 1 }, { quoteNo: "OTHER" }, { quoteType: "PROVISIONAL" },
    { currency: "USD" }, { adjustmentAmount: 0 }, { totalAmount: 101 }, { status: "DRAFT" },
    { status: "SUPERSEDED", issuedAt: "" },
  ]) {
    assert.equal(readPublishedOrderQuote(envelope({ ...details, ...changed }), summary, [firstRing, secondRing]), null);
  }
  assert.throws(() => readPublishedOrderQuote(envelope(details), summary, [firstRing]), /unrelated ring/);
  assert.throws(() => readPublishedOrderQuote(envelope({ ...details, items: {} }), summary, [firstRing, secondRing]));
  assert.deepEqual(readPublishedOrderQuote(envelope(summary), summary, [firstRing, secondRing]).lines, []);
});
