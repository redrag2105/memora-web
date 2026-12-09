import { z } from "zod";
import { memoryTemplate } from "./memory-templates.ts";

const time = z.iso.datetime({ offset: true });
const activationState = z.enum(["WAITING_HANDOVER", "ACTIVATING", "FAILED", "ACTIVE"]);
export const memoryCardSchema = z.object({
  id: z.uuid(),
  ringItemId: z.uuid(),
  status: z.enum(["PENDING", "ACTIVE", "DISABLED", "DELETED", "ERASED"]),
  template: memoryTemplate.nullish().catch(undefined),
  hasPin: z.boolean(),
  isLocked: z.boolean(),
  createdAt: time,
  activatedAt: time.nullish(),
  lockedUntil: time.nullish(),
  activationState: activationState.optional(),
});

export const memoryPageSchema = z.object({
  cards: z.array(memoryCardSchema),
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
});

export type MemoryCard = z.infer<typeof memoryCardSchema>;
export type MemoryPage = z.infer<typeof memoryPageSchema>;

const upstreamCard = memoryCardSchema.extend({
  // Default false proto3 scalars may be omitted by the gateway.
  hasPin: z.boolean().default(false), isLocked: z.boolean().default(false),
});
const apiList = z.object({
  data: z.array(upstreamCard),
  meta: memoryPageSchema.pick({ page: true, totalPages: true }),
});
const apiDetail = z.object({
  data: upstreamCard.extend({
    isOwner: z.boolean().default(false), pinLockedUntil: time.nullish(), activationState: activationState.optional().catch(undefined),
  }),
});

export function readMemoryPage(payload: unknown, expectedPage: number): MemoryPage {
  const { data, meta } = apiList.parse(payload);
  if (meta.page !== expectedPage) throw new Error("Unexpected Memory page");
  return { cards: data, ...meta };
}

export function readOwnedMemoryCard(payload: unknown, cardId: string): MemoryCard | null {
  const { data: { isOwner, pinLockedUntil, activationState, ...card } } = apiDetail.parse(payload);
  if (!isOwner || cardId !== card.id) return null;
  const consistent = card.status === (activationState === "ACTIVE" ? "ACTIVE" : "PENDING");
  return { ...card, ...(pinLockedUntil !== undefined && { lockedUntil: pinLockedUntil }),
    ...(consistent && activationState && { activationState }),
  };
}
