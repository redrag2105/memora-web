import { z } from "zod";
import { fulfillmentModeChangeSchema } from "./account-orders.ts";

const eventCode = z.enum(["PRE_P1_ACKNOWLEDGED", "ORDER_CREATED", "ORDER_CANCELLED"]);
const event = z.object({
  code: eventCode,
  occurredAt: z.iso.datetime({ offset: true }),
});

export const accountOrderTimelineSchema = z.object({ events: z.array(event).min(1).max(3),
  fulfillmentModeChange: fulfillmentModeChangeSchema.optional(),
});
export type AccountOrderTimeline = z.infer<typeof accountOrderTimelineSchema>;

const upstreamTimeline = z.object({
  statusCode: z.literal(200),
  data: z.object({
    orderId: z.uuid(),
    orderNo: z.string().min(1).max(120),
    fulfillmentModeChange: fulfillmentModeChangeSchema.nullish().catch(undefined),
    events: z.array(z.object({
      eventType: z.string().min(1).max(120),
      occurredAt: z.unknown(),
      status: z.unknown(),
    })).max(100),
  }),
});

export function readOrderTimeline(payload: unknown, order: { id: string; orderNo: string }): AccountOrderTimeline {
  const { data } = upstreamTimeline.parse(payload);
  if (data.orderId !== order.id || data.orderNo !== order.orderNo) {
    throw new Error("Unexpected order timeline");
  }

  const recorded = data.events.flatMap(({ eventType, occurredAt, status }) => {
    const code = eventCode.safeParse(eventType).data;
    if (!code) return [];
    if (status !== (code === "ORDER_CANCELLED" ? "CANCELLED" : "COMPLETED")) {
      throw new Error("Unexpected order event status");
    }
    return [event.parse({ code, occurredAt })];
  });
  const eventsByCode = new Map(recorded.map((item) => [item.code, Date.parse(item.occurredAt)]));
  const createdAt = eventsByCode.get("ORDER_CREATED");
  const acknowledgedAt = eventsByCode.get("PRE_P1_ACKNOWLEDGED");
  const cancelledAt = eventsByCode.get("ORDER_CANCELLED");
  if (eventsByCode.size !== recorded.length || createdAt === undefined ||
      (cancelledAt !== undefined && cancelledAt < Math.max(createdAt, acknowledgedAt ?? createdAt))) {
    throw new Error("Inconsistent order timeline");
  }

  // The server records the acknowledgment before the order is committed, so it may appear first.
  const events = recorded.toSorted((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt) ||
    eventCode.options.indexOf(a.code) - eventCode.options.indexOf(b.code));
  const change = data.fulfillmentModeChange;
  const switchedAt = change && Date.parse(change.changedAt);
  const validChange = switchedAt !== null && switchedAt !== undefined && switchedAt >= createdAt &&
    (cancelledAt === undefined || switchedAt <= cancelledAt);
  return accountOrderTimelineSchema.parse({ events, ...(validChange && { fulfillmentModeChange: change }) });
}
