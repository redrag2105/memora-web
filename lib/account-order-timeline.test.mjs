import assert from "node:assert/strict";
import test from "node:test";
import { readOrderTimeline } from "./account-order-timeline.ts";

const order = { id: "1b0c3ddc-fde5-43d5-8c92-aa8cf42716b4", orderNo: "MEM-401" };
const other = "870b8dbb-012f-4fdc-9a15-82d7329aab8c";
const created = { eventType: "ORDER_CREATED", occurredAt: "2026-12-01T04:20:00Z", status: "COMPLETED" };
const acknowledged = {
  eventType: "PRE_P1_ACKNOWLEDGED", occurredAt: "2026-12-01T11:19:59+07:00", status: "COMPLETED",
};
const cancelled = {
  eventType: "ORDER_CANCELLED", occurredAt: "2026-12-04T11:00:00+07:00", status: "CANCELLED",
  title: "Private title", description: "Private cancellation reason",
};

function timeline(events, extra = {}) {
  return {
    statusCode: 200,
    data: {
      orderId: order.id, orderNo: order.orderNo, currentStatus: "CANCELLED", events,
      stageGates: [{ stageCode: "DEPOSIT_P1", status: "COMPLETED", completedAt: created.occurredAt }],
      ...extra,
    },
  };
}

test("the order timeline projects chronological recorded timestamps without derived gates or free text", () => {
  const derived = { eventType: "P1_PAID", status: "COMPLETED", description: "unproven", occurredAt: "invalid" };
  assert.deepEqual(readOrderTimeline(timeline([cancelled, derived, created, acknowledged]), order), {
    events: [
      { code: "PRE_P1_ACKNOWLEDGED", occurredAt: acknowledged.occurredAt },
      { code: "ORDER_CREATED", occurredAt: created.occurredAt },
      { code: "ORDER_CANCELLED", occurredAt: cancelled.occurredAt },
    ],
  });
  assert.deepEqual(readOrderTimeline(timeline([created]), order), {
    events: [{ code: "ORDER_CREATED", occurredAt: created.occurredAt }],
  });
});

test("the order timeline rejects another order ID, number, or non-success wrapper", () => {
  assert.throws(() => readOrderTimeline(timeline([created], { orderId: other }), order));
  assert.throws(() => readOrderTimeline(timeline([created], { orderNo: "MEM-999" }), order));
  assert.throws(() => readOrderTimeline({ ...timeline([created]), statusCode: 404 }, order));
});

test("timeline exposes the verified Store pickup switch and ignores data outside its history", () => {
  const change = { originalMode: "DELIVERY", changedAt: "2026-12-03T09:00:00+07:00", reason: "DELIVERY_DECLINES_EXHAUSTED" };
  assert.deepEqual(readOrderTimeline(timeline([created, cancelled], { fulfillmentModeChange: change }), order).fulfillmentModeChange, change);
  for (const malformed of [{ ...change, changedAt: "2026-12-05T09:00:00+07:00" }, { ...change, originalMode: "PICKUP" }, null]) {
    assert.equal(readOrderTimeline(timeline([created, cancelled], { fulfillmentModeChange: malformed }), order).fulfillmentModeChange, undefined);
  }
});

test("the order timeline rejects missing creation, duplicated codes and invalid recorded events", () => {
  for (const events of [
    [],
    [acknowledged],
    [created, created],
    [created, { ...acknowledged, occurredAt: "" }],
    [created, { ...cancelled, occurredAt: "2026-12-01T04:19:58Z" }],
    [created, { ...cancelled, status: "PENDING" }],
  ]) assert.throws(() => readOrderTimeline(timeline(events), order));
});
