import assert from "node:assert/strict";
import test from "node:test";
import { defaultRingDesign, estimateDesignPrice, isDesignComplete, resolveEngravingSource } from "../components/shop-3d/ring-studio-config.ts";
import { buildCartSyncToken, parseCartSyncToken } from "./prototype/cart-sync.ts";
import { cartSelectionIsCurrent, isAllNoneSelection, orderRequiresSourcePlan, resolveOrderSourcePlan } from "./prototype/order-policy.ts";
import { applyPlainOrderEvent, createPlainOrder, earliestReceiveDay } from "./prototype/plain-order.ts";
import { canDesignRing, withReadyOrderSource, withSubmittedRingDesign } from "./prototype/personalization-flow.ts";

const config = defaultRingDesign("aurelia-line");
const selection = (...packages) => ({ items: packages.map((chosen) => ({ design: { package: chosen } })) });

test("NONE is a complete, portable selection without a package or engraving surcharge", () => {
  const design = { ...config, package: "none" };
  assert.equal(isDesignComplete(config), false);
  assert.equal(isDesignComplete(design), true);
  assert.equal(resolveEngravingSource(design), null);
  assert.equal(estimateDesignPrice(1000, design), 1000);
  const item = { id: "cart-1", selectionId: "selection-1", ringItemId: "ring-1", productId: config.productId, addedAt: "2026-12-01T08:00:00Z", design };
  assert.deepEqual(parseCartSyncToken(buildCartSyncToken([item])), [item]);
});

test("only two equal personalized packages ask for shared or separate sources", () => {
  assert.equal(isAllNoneSelection(selection()), false);
  assert.equal(isAllNoneSelection(selection("none", "none")), true);
  assert.equal(isAllNoneSelection(selection("none", "soundwave")), false);
  assert.equal(orderRequiresSourcePlan(selection("none", "none")), false);
  assert.equal(orderRequiresSourcePlan(selection("none", "soundwave")), false);
  assert.equal(orderRequiresSourcePlan(selection("soundwave", "soundwave")), true);
  assert.equal(resolveOrderSourcePlan(selection("fingerprint", "soundwave"), "shared"), "separate");
  assert.equal(resolveOrderSourcePlan(selection("none", "soundwave"), "shared"), null);
});

test("placing from a stale checkout cannot use a cart entry that was converted or edited", () => {
  const captured = [{ id: "ring-a", addedAt: "2026-12-01T10:00:00Z" }];
  const edited = [{ id: "ring-a", addedAt: "2026-12-01T10:05:00Z" }];
  assert.equal(cartSelectionIsCurrent(captured, []), false);
  assert.equal(cartSelectionIsCurrent(captured, edited), false);
  assert.equal(cartSelectionIsCurrent(captured, [...captured, { id: "other-ring", addedAt: edited[0].addedAt }]), true);
});

test("a NONE sibling does not block submission of the personalized ring", () => {
  const plain = { id: "plain", personalization: "No personalization", personalizationConfirmed: false };
  const personalized = { id: "sw", personalization: "SoundWave", personalizationConfirmed: false };
  const initial = { status: "collecting-sources", items: [plain, personalized],
    sources: [{ id: "source-sw", type: "soundwave", status: "pending", ringItemIds: ["sw"] }] };
  const ready = withReadyOrderSource(initial, "source-sw", "soundwave");
  assert.equal(ready.status, "personalization-ready");
  assert.equal(canDesignRing(ready, plain), false);
  const submitted = withSubmittedRingDesign(ready, "sw", config.transform);
  assert.equal(submitted.status, "waiting-acceptance");
  assert.equal(submitted.items[0], plain);
});

const initialAt = "2026-12-01T10:00:00Z";
const readyAt = "2026-12-02T17:05:00Z";
const afterQc = "2026-12-03T03:00:00Z";
const initial = (method = "DELIVERY") => createPlainOrder(method === "PICKUP" ? { method } : { method, address: "100 Nguyễn Du, TP. Hồ Chí Minh" });
const apply = (order, event, at = initialAt) => applyPlainOrderEvent(order, event, at);

function ready(method) {
  let order = apply(initial(method), { type: "issue-quote", id: "Q-1", total: 8_900_000 });
  order = apply(order, { type: "confirm-quote", quoteId: "Q-1" });
  assert.equal(apply(order, { type: "record-final-qc" }, readyAt), order);
  order = apply(order, { type: "authorize-production", quoteId: "Q-1" });
  order = apply(order, { type: "start-production", quoteId: "Q-1" });
  return apply(order, { type: "record-final-qc" }, readyAt);
}

test("an All-NONE order pays only the full confirmed quote after Final QC", () => {
  const order = initial();
  const payment = { type: "settle-final", quoteId: "Q-1", reference: "PAY-1", amount: 8_900_000, method: "PAYOS" };
  assert.equal(apply(order, payment), order);
  const quoted = apply(order, { type: "issue-quote", id: "Q-1", total: 8_900_000 });
  const revised = apply(quoted, { type: "issue-quote", id: "Q-2", total: 9_100_000 });
  assert.equal(apply(revised, { type: "issue-quote", id: "Q-1", total: 10_000_000 }), revised);
  assert.equal(apply(revised, { type: "confirm-quote", quoteId: "Q-1" }), revised);
  assert.equal(apply(revised, { type: "start-production", quoteId: "Q-2" }), revised);
  assert.equal(apply(revised, { type: "record-final-qc" }), revised);
  const available = ready();
  assert.equal(apply(available, { ...payment, amount: 1_000_000 }, afterQc), available);
  assert.equal(apply(available, { ...payment, method: "CASH" }, afterQc), available);
  const paid = apply(available, payment, afterQc);
  assert.equal(paid.payment.amount, 8_900_000);
  assert.equal(apply(paid, payment, afterQc), paid);
});

test("home delivery uses local completion day plus two and replaces the credential on rebooking", () => {
  const order = ready();
  const first = { type: "book-date", id: "A-1", date: "2026-12-05", credential: "private-qr-1" };
  assert.equal(earliestReceiveDay(order, afterQc), "2026-12-05");
  const held = apply(order, first, afterQc);
  assert.equal(held.appointment.date, first.date);
  assert.ok(held.appointment.delivery.holdExpiresAt);
  const paid = apply(order, { type: "settle-final", quoteId: "Q-1", amount: 8_900_000, method: "PAYOS", reference: "PAY-1" }, afterQc);
  assert.equal(apply(paid, { ...first, date: "2026-12-04" }, afterQc), paid);
  assert.equal(apply(paid, { ...first, date: "2026-02-30" }, afterQc), paid);
  const booked = apply(paid, first, afterQc);
  assert.equal(booked.appointment.date, "2026-12-05");
  assert.equal(apply(booked, { ...first, id: "A-2", date: "2026-12-06" }, afterQc), booked);
  const moved = apply(booked, { ...first, id: "A-2", date: "2026-12-06", credential: "private-qr-2" }, afterQc);
  assert.equal(moved.appointment.credential, "private-qr-2");
  const handoverAt = "2026-12-06T04:00:00Z";
  const finish = { type: "record-handover", appointmentId: "A-2", credential: "private-qr-2", reference: "POD-1" };
  assert.equal(apply(moved, { ...finish, appointmentId: "A-1", credential: "private-qr-1" }, handoverAt), moved);
  assert.equal(apply(moved, finish, afterQc), moved);
  const completed = apply(moved, finish, handoverAt);
  assert.equal(completed.handover.reference, "POD-1");
  assert.equal(apply(completed, { ...first, date: "2026-12-07" }, handoverAt), completed);
});

test("Store pickup can reserve a date before authorized cash settlement and blocks handover until paid", () => {
  const order = ready("PICKUP");
  const booked = apply(order, { type: "book-date", id: "P-1", date: "2026-12-03", credential: "pickup-qr" }, afterQc);
  const finish = { type: "record-handover", appointmentId: "P-1", credential: "pickup-qr", reference: "STORE-1" };
  assert.equal(apply(booked, finish, afterQc), booked);
  const received = apply(booked, { type: "settle-final", quoteId: "Q-1", amount: 8_900_000, method: "CASH", reference: "REGISTER-1" }, afterQc);
  assert.equal(received.payment.method, "CASH");
  assert.equal(apply(received, finish, afterQc).handover.appointmentId, "P-1");
});
