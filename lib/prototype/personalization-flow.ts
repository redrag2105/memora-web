import type {
  PrototypeOrderItem,
  PrototypeOrderRecord,
  PrototypeOrderSource,
  PrototypeOrderStatus,
} from "./orders";

import { SOUNDWAVE_SEGMENT_MS, type SoundWaveSelection } from "../soundwave-selection.ts";

export { SOUNDWAVE_SEGMENT_MS, type SoundWaveSelection } from "../soundwave-selection.ts";
export const FIXED_SOUNDWAVE_TRANSFORM = { orbit: 0.15, scale: 1, rotate: 0 };
const NOTICE_VERSION = "mf01-personalization-local-v1";
const CONSENT_PURPOSE = "ring-engraving";

export type PersonalizationNotice = {
  policyVersion: string;
  actor: "guest";
  acknowledgedAt: string;
};

export type SourceConsent = {
  policyVersion: string;
  actor: "guest";
  purpose: typeof CONSENT_PURPOSE;
  decision: "granted" | "declined";
  decidedAt: string;
  sourceId: string;
  sourceType: PrototypeOrderSource["type"];
  ringItemIds: string[];
};



export function createPersonalizationNotice(acknowledged: boolean, at: string): PersonalizationNotice | null {
  return acknowledged && Number.isFinite(Date.parse(at))
    ? { policyVersion: NOTICE_VERSION, actor: "guest", acknowledgedAt: at }
    : null;
}

export function hasSourceConsent(
  order: Pick<PrototypeOrderRecord, "personalizationNotice" | "depositPaid" | "createdAt">,
  source: PrototypeOrderSource,
) {
  const notice = order.personalizationNotice;
  // Persisted pre-notice orders and fixtures retain their existing source access.
  if (!notice) return true;
  const consent = source.consent;
  return order.depositPaid > 0 && consent?.decision === "granted" &&
    consent.purpose === CONSENT_PURPOSE && consent.actor === notice.actor &&
    consent.policyVersion === notice.policyVersion &&
    Date.parse(consent.decidedAt) >= Date.parse(order.createdAt ?? notice.acknowledgedAt) &&
    consent.sourceId === source.id && consent.sourceType === source.type &&
    consent.ringItemIds.length === source.ringItemIds.length &&
    source.ringItemIds.every((id) => consent.ringItemIds.includes(id));
}

export function withSourceConsent(
  order: PrototypeOrderRecord,
  sourceId: string,
  decision: SourceConsent["decision"],
  at: string,
): PrototypeOrderRecord {
  const notice = order.personalizationNotice;
  const source = order.sources.find((entry) => entry.id === sourceId);
  if (!notice || order.depositPaid <= 0 || !canCollectSources(order.status) ||
    !source || source.status !== "pending" || source.consent?.decision === decision ||
    !(Date.parse(at) >= Date.parse(order.createdAt ?? notice.acknowledgedAt))) return order;

  const consent: SourceConsent = {
    policyVersion: notice.policyVersion,
    actor: notice.actor,
    purpose: CONSENT_PURPOSE,
    decision,
    decidedAt: at,
    sourceId: source.id,
    sourceType: source.type,
    ringItemIds: [...source.ringItemIds],
  };
  return { ...order, sources: order.sources.map((entry) => entry === source ? { ...entry, consent } : entry) };
}

export function isSoundWaveSelectionValid(selection: SoundWaveSelection, ringItemIds: string[]) {
  const { durationMs, startMsByRing } = selection;
  return Number.isSafeInteger(durationMs) && durationMs >= SOUNDWAVE_SEGMENT_MS &&
    Object.keys(startMsByRing).length === ringItemIds.length &&
    ringItemIds.every((id) => {
      const start = startMsByRing[id];
      return Number.isSafeInteger(start) && start >= 0 && start + SOUNDWAVE_SEGMENT_MS <= durationMs;
    });
}

export type SavedOrderSource = Omit<PrototypeOrderSource, "status"> & {
  status: PrototypeOrderSource["status"] | "submitted" | "accepted";
};

export function normalizeOrderSource(source: SavedOrderSource): PrototypeOrderSource {
  const ready = source.status === "ready" || source.status === "submitted" || source.status === "accepted";
  return { ...source, status: ready ? "ready" : "pending" };
}

export function isPersonalizedOrderItem(item: Pick<PrototypeOrderItem, "personalization">) {
  return item.personalization !== "No personalization";
}

export function personalizationStatus(
  order: Pick<PrototypeOrderRecord, "items" | "sources" | "personalizationNotice" | "depositPaid" | "createdAt">,
): PrototypeOrderStatus {
  const items = order.items.filter(isPersonalizedOrderItem);
  if (items.length && items.every((item) => item.personalizationConfirmed)) {
    return "waiting-acceptance";
  }
  return items.length && items.every((item) => hasReadySource(order, item.id))
    ? "personalization-ready"
    : "collecting-sources";
}

function hasReadySource(
  order: Pick<PrototypeOrderRecord, "sources" | "personalizationNotice" | "depositPaid" | "createdAt">,
  itemId: string,
) {
  return order.sources.some((source) => source.status === "ready" && source.ringItemIds.includes(itemId) &&
    hasSourceConsent(order, source) && (source.type !== "soundwave" || !order.personalizationNotice ||
      (source.soundWave && isSoundWaveSelectionValid(source.soundWave, source.ringItemIds))));
}

export function canDesignRing(order: PrototypeOrderRecord, item: PrototypeOrderItem) {
  return (canCollectSources(order.status) || order.status === "personalization-ready") &&
    isPersonalizedOrderItem(item) && !item.personalizationConfirmed && hasReadySource(order, item.id);
}

function canCollectSources(status: PrototypeOrderStatus) {
  return status === "collecting-sources" || status === "design-changes";
}

export function withReadyOrderSource(
  order: PrototypeOrderRecord,
  sourceId: string,
  type: PrototypeOrderSource["type"],
  soundWave?: SoundWaveSelection,
): PrototypeOrderRecord {
  const pending = order.sources.find((source) => source.id === sourceId && source.type === type && source.status === "pending");
  if (!canCollectSources(order.status) || !pending || !hasSourceConsent(order, pending)) return order;
  if (type === "soundwave" && (soundWave ? !isSoundWaveSelectionValid(soundWave, pending.ringItemIds) : order.personalizationNotice)) return order;

  const ready: PrototypeOrderSource = { ...pending, status: "ready" };
  if (type === "soundwave" && soundWave) {
    ready.soundWave = { durationMs: soundWave.durationMs, startMsByRing: { ...soundWave.startMsByRing } };
  }

  const next = {
    ...order,
    sources: order.sources.map((source) => source === pending ? ready : source),
  };
  return { ...next, status: personalizationStatus(next) };
}

export function withSubmittedRingDesign(
  order: PrototypeOrderRecord,
  itemId: string,
  transform: PrototypeOrderItem["transform"],
): PrototypeOrderRecord {
  const item = order.items.find((entry) => entry.id === itemId);
  if (!item || !canDesignRing(order, item)) return order;

  const next = {
    ...order,
    items: order.items.map((entry) => entry === item ? {
      ...entry,
      transform: entry.personalization === "SoundWave" ? { ...FIXED_SOUNDWAVE_TRANSFORM } : transform,
      personalizationConfirmed: true,
    } : entry),
  };
  return { ...next, status: personalizationStatus(next) };
}
