import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPlainOrderEvent,
  canUseReceivingQr,
  deliveryBookingStatus,
  deliveryNoticeActions,
  earliestReceiveDay,
} from "./prototype/plain-order.ts";

const readyAt = "2026-12-02T04:00:00.000Z";
const bookAt = "2026-12-02T05:00:00.000Z";
const date = "2026-12-06";
const ready = {
  fulfillment: { method: "DELIVERY", address: "Preview address" },
  readyAt,
  quote: { id: "Q", total: 1000, issuedAt: readyAt },
  confirmation: { quoteId: "Q", at: readyAt },
};
const booking = (day = date, id = "A") => ({ type: "book-date", id, date: day, credential: "QR-" + id });
const payment = { type: "settle-final", quoteId: "Q", amount: 1000, method: "PAYOS", reference: "P" };
const sampleWindow = { type: "propose-delivery-window", appointmentId: "A", from: "09:00", to: "11:00" };
const response = (notice, choice, appointmentId = "A") => ({ type: "respond-delivery-notice", appointmentId, notice, choice });
const onDay = "2026-12-06T00:00:00.000Z";
const atD1 = "2026-12-05T02:00:00.000Z";
const atD3 = "2026-12-03T02:00:00.000Z";

test("unpaid dates hold until the earlier of 24 hours or the preview D-1 cutoff", () => {
  const held = applyPlainOrderEvent(ready, booking(), bookAt);
  assert.equal(held.appointment.delivery.holdExpiresAt, "2026-12-03T05:00:00.000Z");
  assert.equal(deliveryBookingStatus(held.appointment, undefined, bookAt), "held");
  const edge = applyPlainOrderEvent(ready, booking(), "2026-12-05T12:59:00.000Z");
  assert.equal(Date.parse(edge.appointment.delivery.holdExpiresAt), Date.parse("2026-12-05T13:00:00.000Z"));
  const afterCutoff = "2026-12-05T13:00:00.000Z";
  assert.equal(earliestReceiveDay(ready, afterCutoff), "2026-12-07");
  assert.equal(applyPlainOrderEvent(ready, booking(), afterCutoff), ready);
});

test("payment before expiry confirms a hold; late payment is retained without reviving a date", () => {
  const held = applyPlainOrderEvent(ready, booking(), bookAt);
  const expires = held.appointment.delivery.holdExpiresAt;
  const paid = applyPlainOrderEvent(held, payment, atD3);
  assert.equal(deliveryBookingStatus(paid.appointment, paid.payment.at, onDay), "booked");
  assert.equal(canUseReceivingQr(held, undefined, onDay), false);
  const late = applyPlainOrderEvent(held, payment, expires);
  assert.equal(deliveryBookingStatus(late.appointment, late.payment.at, expires), "expired");
  assert.equal(canUseReceivingQr(late, late.payment.at, onDay), false);
  const rebooked = applyPlainOrderEvent(late, booking(date, "B"), expires);
  assert.equal(rebooked.appointment.credential, "QR-B");
  assert.equal(rebooked.pastAppointments[0].id, "A");
  assert.equal(canUseReceivingQr(rebooked, rebooked.payment.at, onDay), true);
});

test("D-3 reminder skips late bookings and saves a response only on the current date", () => {
  const paid = applyPlainOrderEvent(ready, payment, bookAt);
  const booked = applyPlainOrderEvent(paid, booking(), bookAt);
  assert.equal(deliveryNoticeActions(booked.appointment, paid.payment.at, bookAt).reminder, false);
  assert.equal(deliveryNoticeActions(booked.appointment, paid.payment.at, atD3).reminder, true);
  assert.equal(applyPlainOrderEvent(booked, response("reminder", "available", "old"), atD3), booked);
  const replied = applyPlainOrderEvent(booked, response("reminder", "available"), atD3);
  assert.equal(replied.appointment.delivery.reminderResponse.choice, "available");
  assert.equal(applyPlainOrderEvent(replied, response("reminder", "change-date"), atD3), replied);
  const late = applyPlainOrderEvent(paid, booking(), "2026-12-04T00:00:00.000Z");
  assert.equal(deliveryNoticeActions(late.appointment, paid.payment.at, atD1).reminder, false);
});

test("D-1 proposal is date-bound and a timely change request stops handover until rebooking", () => {
  const paid = applyPlainOrderEvent(ready, payment, bookAt);
  const booked = applyPlainOrderEvent(paid, booking(), bookAt);
  assert.equal(applyPlainOrderEvent(booked, sampleWindow, atD3), booked);
  assert.equal(applyPlainOrderEvent(booked, { ...sampleWindow, from: "13:00" }, atD1), booked);
  const proposed = applyPlainOrderEvent(booked, sampleWindow, atD1);
  assert.equal(deliveryNoticeActions(proposed.appointment, paid.payment.at, atD1).window, true);
  assert.equal(applyPlainOrderEvent(proposed, response("window", "available"), "2026-12-05T13:00:00.000Z"), proposed);
  assert.equal(canUseReceivingQr(proposed, paid.payment.at, onDay), true);
  const requested = applyPlainOrderEvent(proposed, response("window", "change-date"), atD1);
  assert.equal(canUseReceivingQr(requested, paid.payment.at, onDay), false);
  const moved = applyPlainOrderEvent(requested, booking("2026-12-08", "B"), atD1);
  assert.equal(moved.appointment.delivery.window, undefined);
  assert.equal(moved.pastAppointments[0].delivery.window.response.choice, "change-date");
  assert.equal(applyPlainOrderEvent(moved, response("window", "available"), atD1), moved);
});

test("a previously saved paid date supports handover without new delivery fields", () => {
  const paid = applyPlainOrderEvent(ready, payment, bookAt);
  const legacy = { ...paid, appointment: { id: "old", date, credential: "OLD-QR", bookedAt: bookAt } };
  assert.equal(canUseReceivingQr(legacy, paid.payment.at, onDay), true);
  const finished = applyPlainOrderEvent(legacy, {
    type: "record-handover", appointmentId: "old", credential: "OLD-QR", reference: "OLD-POD",
  }, onDay);
  assert.equal(finished.handover.reference, "OLD-POD");
});
