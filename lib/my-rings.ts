import { z } from "zod";
import { claimPageHref, claimPageNumber, claimStatus } from "./account-claims.ts";
import { accountOrderStatusHref } from "./account-orders.ts";
import { designPreviewSchema } from "./catalog/design-thumbnail.ts";
import { physicalRingId } from "./my-rings-location.ts";

const shortLabel = z.string().trim().min(1).max(120);
const date = z.iso.date();
const handoverDate = z.iso.datetime({ offset: true });
const warranty = z.discriminatedUnion("status", [
  z.object({ status: z.enum(["active", "expired"]), until: date }),
  z.object({ status: z.enum(["unavailable", "suspended"]) }),
]);
const claimLocator = z.object({ claimId: physicalRingId, page: claimPageNumber, status: claimStatus.optional() });
const serviceSummary = z.discriminatedUnion("state", [
  z.object({ state: z.literal("progress"), label: shortLabel, service: shortLabel.optional() }),
  z.object({ state: z.literal("action-required"), label: shortLabel, service: shortLabel.optional(),
    action: z.enum(["provide-information", "view-store-instructions", "review-quote", "pickup-details"]).optional().catch(undefined) }),
]);
const openClaim = claimLocator.extend({ summary: serviceSummary.optional().catch(undefined) });

// Web projection for the authorized reader and its isolated QA fixtures. Map the
// Gateway response on the server once its ownership contract has been verified.
const physicalRing = z.object({
  physicalId: physicalRingId,
  lineageId: physicalRingId,
  currentVersionId: physicalRingId,
  displaySerial: shortLabel,
  name: z.string().trim().min(1).max(300),
  material: shortLabel.optional(),
  size: shortLabel.optional(),
  preview: designPreviewSchema.optional().catch(undefined),
  serialState: z.enum(["active", "reserved", "retired"]),
  disposition: z.enum(["held", "in-service", "retained", "returned"]),
  collectionAccess: z.boolean(),
  acquisition: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("purchase"), completed: z.boolean(), fullySettled: z.boolean(),
      wholeOrderHandedOver: z.boolean(), ringHandedOver: z.boolean(), receivedAt: handoverDate.optional() }),
    z.object({ kind: z.literal("gift"), verifiedCareGrant: z.boolean() }),
  ]),
  care: z.discriminatedUnion("access", [
    z.object({ access: z.literal("granted"), warranty, policyVersion: shortLabel.optional(), maintenance: shortLabel.optional(),
      serviceWarranty: warranty.optional(), request: openClaim.optional(),
      canRequestService: z.boolean().optional() }),
    z.object({ access: z.enum(["suspended", "unavailable"]) }),
  ]),
  // The ownership reader sends this locator only with permission to open the order item.
  purchase: z.object({ orderId: physicalRingId, ringItemId: physicalRingId }).optional().catch(undefined),
  memory: z.object({ cardId: physicalRingId, state: z.enum(["available", "pending", "locked"]) }).optional(),
  serviceHistory: z.array(claimLocator).optional(),
});

type SourceRing = z.infer<typeof physicalRing>;
type Warranty = z.infer<typeof warranty>;

function receivedAt(ring: SourceRing) {
  return ring.acquisition.kind === "purchase" ? ring.acquisition.receivedAt : undefined;
}

function canAppearInCollection(ring: SourceRing) {
  if (!ring.collectionAccess || ring.serialState !== "active" || !["held", "in-service"].includes(ring.disposition)) return false;
  const acquisition = ring.acquisition;
  return acquisition.kind === "gift" ? acquisition.verifiedCareGrant
    : acquisition.completed && acquisition.fullySettled && acquisition.wholeOrderHandedOver && acquisition.ringHandedOver && Boolean(acquisition.receivedAt);
}

export function ringServiceRequestHref({ claimId, page, status }: z.infer<typeof claimLocator>) {
  return `${claimPageHref("account")}?${new URLSearchParams({ claim: claimId, page: String(page), ...(status && { status }) })}`;
}

function projectRing({ lineageId, physicalId, currentVersionId, displaySerial, name, material, size, preview,
  acquisition, care, purchase, memory, serviceHistory }: SourceRing) {
  return {
    lineageId, physicalId, currentVersionId, displaySerial, name, material, size, preview, care,
    provenance: acquisition.kind,
    receivedAt: acquisition.kind === "purchase" ? acquisition.receivedAt : undefined,
    orderItemHref: acquisition.kind === "purchase" && purchase
      ? accountOrderStatusHref({ orderId: purchase.orderId, ringId: purchase.ringItemId, page: 1 }) : undefined,
    memory: memory && { state: memory.state, href: `/account/memory?${new URLSearchParams({ card: memory.cardId })}` },
    serviceHistory: serviceHistory?.map(ringServiceRequestHref),
  };
}

export type OwnedRing = ReturnType<typeof projectRing>;

const accountScope = z.object({ accountId: z.string().min(1).max(160) });
const collection = accountScope.extend({ complete: z.literal(true), rings: z.array(physicalRing),
  actionableRequestCount: z.int().nonnegative().optional().catch(undefined) });
const detail = accountScope.extend({ ring: physicalRing });

export function readOwnedRingCollection(payload: unknown, accountId: string) {
  const data = collection.safeParse(payload).data;
  if (!data || data.accountId !== accountId) return;
  const rings = data.rings.filter(canAppearInCollection);
  const hasConflict = (keys: string[]) => new Set(keys).size !== rings.length;
  if (hasConflict(rings.map(({ physicalId }) => physicalId)) || hasConflict(rings.map(({ lineageId }) => lineageId)) ||
      hasConflict(rings.map(({ displaySerial }) => displaySerial.toUpperCase()))) return;
  rings.sort((a, b) => {
    const aDate = receivedAt(a);
    const bDate = receivedAt(b);
    return ((bDate ? Date.parse(bDate) : 0) - (aDate ? Date.parse(aDate) : 0)) || a.physicalId.localeCompare(b.physicalId);
  });
  return { rings: rings.map(projectRing), actionableRequestCount: data.actionableRequestCount };
}

export type OwnedRingCollection = NonNullable<ReturnType<typeof readOwnedRingCollection>>;

export function readOwnedRingDetail(payload: unknown, accountId: string, requested: string) {
  const data = detail.safeParse(payload).data;
  if (!data || data.accountId !== accountId || data.ring.physicalId !== requested || !canAppearInCollection(data.ring)) return;
  return projectRing(data.ring);
}

export function selectOwnedRing(rings: readonly OwnedRing[], selected?: string) {
  return rings.find((ring) => ring.physicalId === selected) ?? rings[0];
}

export const ringReelPageSize = 6;

export function ringReelPage(rings: readonly OwnedRing[], current: OwnedRing) {
  const index = Math.max(0, rings.findIndex(({ physicalId }) => physicalId === current.physicalId));
  const page = Math.floor(index / ringReelPageSize);
  const offset = page * ringReelPageSize;
  return { page, offset, pages: Math.ceil(rings.length / ringReelPageSize), items: rings.slice(offset, offset + ringReelPageSize) };
}

export function ringServiceAction(ring: OwnedRing) {
  const request = ring.care.access === "granted" ? ring.care.request : undefined;
  if (!request || request.status === "CLOSED" || request.status === "CANCELLED") return;
  const summary = request.summary;
  return { href: ringServiceRequestHref(request), summary, urgent: summary?.state === "action-required" };
}

const warrantyLabels = {
  active: "Under warranty",
  expired: "Warranty expired",
  suspended: "Coverage suspended",
  unavailable: "Coverage unavailable",
} as const;

export function warrantyLabel(coverage?: Warranty) {
  return warrantyLabels[coverage?.status ?? "unavailable"];
}
