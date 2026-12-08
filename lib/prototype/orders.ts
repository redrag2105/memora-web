import { packageLabel, type EngravingTransform } from "@/components/shop-3d/ring-studio-config";
import type { PrototypeDesignDraft, SourcePlan } from "./design-draft";
import { getPrototypeProduct } from "./catalog";
import { applyAfterSalesEvent, type AfterSalesEvent, type OrderAfterSales } from "./after-sales";
import {
  activeCertifiedStoneIds, certifiedAvailabilityIssue, certifiedSelections, certifiedTermsMatch,
  createCertifiedHold, reserveCertifiedStones, type CertifiedReservation,
} from "./certified-gemstones";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  estimateCatalogDesignPrice,
  gemstoneLabel,
  materialLabel,
} from "@/lib/catalog/studio-options";
import { loadPrototypeDraftForOrder, validatePrototypeDraft } from "./design-draft";
import { loadPrototypeSavedCart, removePrototypeCartItem } from "./cart";
import { cartSelectionIsCurrent, isAllNoneSelection, orderRequiresSourcePlan, resolveOrderSourcePlan } from "./order-policy";
import {
  applyPersonalizedReceivingEvent, applyPlainOrderEvent, createPlainOrder, hasConfirmedReceivingDate,
  isCustomerReceivingEvent, isReceivingEvent, plainOrderStatus, rebookingStatus, vietnamOrderDay,
  type OrderReceivingEvent, type PlainFulfillment, type PlainOrder, type PlainOrderEvent,
} from "./plain-order";
import {
  applyPersonalizedOrderEvent, createPersonalizedOrder, personalizedOrderStatus,
  type PersonalizedOrder, type PersonalizedOrderEvent,
} from "./personalized-order";
import { applyOrderChange, plainQuoteRings, type OrderChangeEvent } from "./pre-lock-change";
import { matchesRingIds, validBenefitSelections } from "./order-benefits";
import { quoteRingBenefits, snapshotProvisionalQuote, type ProvisionalQuote, type RingBenefitSelections } from "./ring-benefit-options";
import {
  createPersonalizationNotice, isPersonalizedOrderItem, normalizeOrderSource, personalizationStatus,
  withSubmittedRingDesign, type PersonalizationNotice, type SavedOrderSource, type SoundWaveSelection, type SourceConsent,
} from "./personalization-flow";
import {
  guestContactIssue,
  normalizeGuestContact,
  type GuestContact,
} from "./guest-contact";
import {
  BRAND,
  legacyStorageKey,
  storageKey,
} from "@/lib/brand";

export type PrototypeOrderStatus =
  | ReturnType<typeof plainOrderStatus>
  | "collecting-sources"
  | "personalization-ready"
  | "waiting-acceptance"
  | "design-changes"
  | "deposit-2"
  | "production-authorized"
  | "waiting-ship"
  | "shipping";

export type PrototypeOrderItem = {
  id: string;
  productId: string;
  name: string;
  thumbnailUrl: string;
  material: string;
  gemstone: string;
  size: string;
  personalization: string;
  transform: EngravingTransform;
  personalizationConfirmed: boolean;
};

export type PrototypeOrderSource = {
  id: string;
  type: "soundwave" | "fingerprint";
  ringItemIds: string[];
  status: "pending" | "ready";
  consent?: SourceConsent;
  soundWave?: SoundWaveSelection;
};

export type PrototypeOrderRecord = {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: PrototypeOrderStatus;
  total: number;
  depositPaid: number;
  items: PrototypeOrderItem[];
  sourcePlan: SourcePlan | null;
  sources: PrototypeOrderSource[];
  source: "mock" | "customer";
  contact?: GuestContact;
  personalizationNotice?: PersonalizationNotice;
  provisionalQuote?: ProvisionalQuote;
  certifiedReservation?: CertifiedReservation;
  afterSales?: OrderAfterSales;
  plain?: PlainOrder;
  personalized?: PersonalizedOrder;
};

export const ORDER_STORAGE_KEY = storageKey("prototype.customer-orders.v1");
const LEGACY_ORDER_STORAGE_KEY = legacyStorageKey(
  "prototype.customer-orders.v1",
);
export const PROTOTYPE_ORDERS_UPDATED_EVENT = "memora:orders-updated";

export function orderReference(prefix: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return prefix + Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

const mockOrders: PrototypeOrderRecord[] = [
  mockTwoRingOrder(
    "MEMORA-260930",
    "aurelia-signature",
    "fingerprint",
    "nocturne-band",
    "soundwave",
    17_470_000,
    0,
  ),
  mockTwoRingOrder(
    "MEMORA-260929",
    "aurelia-line",
    "soundwave",
    "roseraie-vow",
    "soundwave",
    19_550_000,
    1,
  ),
  mockOrder("MEMORA-260925", "personalization-ready", "roseraie-vow", 10_575_000, 5),
  mockOrder("MEMORA-260923", "personalization-ready", "aurelia-line", 8_975_000, 7),
  mockOrder(
    "MEMORA-260921",
    "personalization-ready",
    "lumiere-veil",
    12_175_000,
    9,
  ),
  mockOrder(
    "MEMORA-260918",
    "personalization-ready",
    "nocturne-signet",
    7_795_000,
    12,
  ),
  mockOrder(
    "MEMORA-260914",
    "waiting-acceptance",
    "aurelia-signature",
    10_295_000,
    16,
  ),
  mockOrder(
    "MEMORA-260911",
    "waiting-acceptance",
    "roseraie-vow",
    10_575_000,
    19,
  ),
  mockOrder("MEMORA-260907", "deposit-2", "nocturne-signet", 7_795_000, 23),
  mockOrder("MEMORA-260904", "deposit-2", "aurelia-line", 8_975_000, 26),
  mockOrder("MEMORA-260831", "production", "roseraie-vow", 10_575_000, 30),
  mockOrder("MEMORA-260827", "production", "lumiere-orbit", 12_775_000, 34),
  mockOrder("MEMORA-260822", "waiting-ship", "lumiere-veil", 12_175_000, 39),
  mockOrder("MEMORA-260818", "waiting-ship", "aurelia-line", 8_975_000, 43),
  mockOrder("MEMORA-260811", "shipping", "nocturne-band", 7_175_000, 50),
  mockOrder("MEMORA-260807", "shipping", "roseraie-vow", 10_575_000, 54),
  mockOrder("MEMORA-260726", "completed", "aurelia-signature", 10_295_000, 66),
  mockOrder("MEMORA-260618", "completed", "aurelia-line", 8_975_000, 104),
];

function mockTwoRingOrder(
  orderNumber: string,
  firstProductId: string,
  firstPackage: "soundwave" | "fingerprint",
  secondProductId: string,
  secondPackage: "soundwave" | "fingerprint",
  total: number,
  daysAgo: number,
): PrototypeOrderRecord {
  const first = mockOrder(
    `${orderNumber}-A`,
    "collecting-sources",
    firstProductId,
    total,
    daysAgo,
  ).items[0];
  const second = mockOrder(
    `${orderNumber}-B`,
    "collecting-sources",
    secondProductId,
    total,
    daysAgo + 1,
  ).items[0];
  const items = [
    {
      ...first,
      id: `${orderNumber}-ring-1`,
      personalization:
        firstPackage === "soundwave" ? "SoundWave" : "FingerPrint",
    },
    {
      ...second,
      id: `${orderNumber}-ring-2`,
      personalization:
        secondPackage === "soundwave" ? "SoundWave" : "FingerPrint",
    },
  ];
  return {
    id: `mock-${orderNumber.toLowerCase()}`,
    orderNumber,
    createdAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    status: "collecting-sources",
    total,
    depositPaid: Math.round(total * 0.3),
    sourcePlan: "separate",
    source: "mock",
    items,
    sources: items.map((item, index) => ({
      id: `${orderNumber}-source-${index + 1}`,
      type: item.personalization === "SoundWave" ? "soundwave" : "fingerprint",
      ringItemIds: [item.id],
      status: "pending",
    })),
  };
}

function mockOrder(
  orderNumber: string,
  status: PrototypeOrderStatus,
  productId: string,
  total: number,
  daysAgo: number,
): PrototypeOrderRecord {
  const product = getPrototypeProduct(productId)!;
  const material = product.availableMaterials?.[0]?.name ?? "18K Gold";
  const gemstone = product.availableGemstones?.[0];
  const date = new Date(Date.now() - daysAgo * 86_400_000);
  const personalization = daysAgo % 2 ? "SoundWave" : "FingerPrint";
  const itemId = `${orderNumber}-ring-1`;
  const sourceStatus = status === "collecting-sources" ? "pending" : "ready";
  return {
    id: `mock-${orderNumber.toLowerCase()}`,
    orderNumber,
    createdAt: date.toISOString(),
    status,
    total,
    depositPaid: Math.round(total * 0.3),
    sourcePlan: null,
    source: "mock",
    sources: [
      {
        id: `${orderNumber}-source-1`,
        type: personalization === "SoundWave" ? "soundwave" : "fingerprint",
        ringItemIds: [itemId],
        status: sourceStatus,
      },
    ],
    items: [
      {
        id: itemId,
        productId,
        name: product.name,
        thumbnailUrl: product.thumbnailUrl,
        material,
        gemstone: gemstone ? `${gemstone.type} · ${gemstone.carat}ct` : "—",
        size: ["7", "8", "9", "10"][daysAgo % 4],
        personalization,
        transform: { orbit: 0.15, scale: 1, rotate: 0 },
        personalizationConfirmed: [
          "waiting-acceptance",
          "deposit-2",
          "production",
          "waiting-ship",
          "shipping",
          "completed",
        ].includes(status),
      },
    ],
  };
}

export function createPrototypeOrderId(): string {
  return `order-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function customerOrderNumber(orderId: string): string {
  const token = orderId.replace(/^order-/, "").replaceAll("-", "");
  return `${BRAND.designCodePrefix}-${token.slice(-8).toUpperCase()}`;
}

export function loadSavedPrototypeOrders(): PrototypeOrderRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ORDER_STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_ORDER_STORAGE_KEY);
    const parsed = JSON.parse(raw ?? "[]") as SavedOrderRecord[];
    const saved = Array.isArray(parsed)
      ? parsed
          .filter((order) => order?.id && Array.isArray(order.items))
          .map(normalizeStoredOrder)
      : [];
    return migrateLegacyDepositedOrders(saved);
  } catch {
    return [];
  }
}

export function loadAllPrototypeOrders(): PrototypeOrderRecord[] {
  const saved = loadSavedPrototypeOrders();
  const savedIds = new Set(saved.map((order) => order.id));
  return [...saved, ...mockOrders.filter((order) => !savedIds.has(order.id))];
}

export function loadPrototypeOrderById(
  orderId: string,
): PrototypeOrderRecord | null {
  return loadAllPrototypeOrders().find((order) => order.id === orderId) ?? null;
}

const catalogGemstones = (productId: string) => getPrototypeProduct(productId)?.availableGemstones;

export function prototypeCertifiedIssue(
  selection: { items: readonly Pick<PrototypeDesignDraft["items"][number], "id" | "design">[] },
  busy?: ReadonlySet<string>,
): string | undefined {
  try {
    const stones = certifiedSelections(selection.items, catalogGemstones);
    if (stones.length) return certifiedAvailabilityIssue(stones, busy ?? activeCertifiedStoneIds(loadSavedPrototypeOrders(), Date.now()));
  } catch (problem) {
    return problem instanceof Error ? problem.message : "Check the certified gemstone selected for each ring.";
  }
}

function recheckCertifiedReservation(record: PrototypeOrderRecord, orders: PrototypeOrderRecord[], at: string) {
  const reservation = record.certifiedReservation;
  if (!reservation) return;
  const current = certifiedSelections(reservation.stones.map(({ ringId, stoneId }) => ({
    id: ringId, design: { gemstone: stoneId, productId: record.items.find(({ id }) => id === ringId)?.productId ?? "" },
  })), catalogGemstones);
  if (!certifiedTermsMatch(current, reservation.stones)) {
    throw new Error("The certified gemstone details have changed. The atelier needs to check your quote.");
  }
  return reserveCertifiedStones(reservation, orders, record.id, Date.parse(at));
}

function verifyCertifiedQuote(record: PrototypeOrderRecord) {
  const quote = (record.plain ?? record.personalized)?.quote;
  if (!certifiedTermsMatch(record.certifiedReservation?.stones, quote?.certifiedStones)) {
    throw new Error("The certified gemstone details do not match this quote. The atelier needs to recheck it.");
  }
}

type Placement = {
  orderId: string;
  selection: PrototypeDesignDraft;
  sourcePlan: SourcePlan | null;
  contact: GuestContact;
  fulfillment?: PlainFulfillment;
  personalizationNoticeAcknowledgedAt?: string;
  benefitsConfirmed?: boolean;
};

function withOrderWrite<T>(write: () => T): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  return locks ? locks.request(ORDER_STORAGE_KEY, write) : Promise.resolve().then(write);
}

export function placePrototypeOrder(input: Placement) {
  return withOrderWrite(() => placeOrder(input));
}

function placeOrder(input: Placement): PrototypeOrderRecord {
  const orders = loadSavedPrototypeOrders();
  const existing = orders.find(({ id }) => id === input.orderId);
  if (existing) return existing;
  const issue = guestContactIssue(input.contact);
  if (issue) throw new Error(issue);
  const validation = validatePrototypeDraft(input.selection);
  if (!validation.valid || input.selection.items.some(({ design }) => !getPrototypeProduct(design.productId))) {
    throw new Error("Check the selected rings before placing your order.");
  }
  const sourcePlan = resolveOrderSourcePlan(input.selection, input.sourcePlan);
  if (orderRequiresSourcePlan(input.selection) && !sourcePlan) throw new Error("Choose how to personalize the two rings.");
  const allNone = isAllNoneSelection(input.selection);
  const createdAt = new Date().toISOString();
  const acknowledgedAt = input.personalizationNoticeAcknowledgedAt;
  const personalizationNotice = allNone ? null : createPersonalizationNotice(
    Boolean(acknowledgedAt), acknowledgedAt ?? "",
  );
  if (!allNone && (!personalizationNotice || Date.parse(personalizationNotice.acknowledgedAt) > Date.parse(createdAt))) {
    throw new Error("Acknowledge the personalization notice before paying the deposit.");
  }
  if (!input.fulfillment) throw new Error("Choose how you’ll receive your order.");
  const estimate = estimateProvisionalOrderQuote(input.selection);
  const hasBenefits = Object.keys(estimate.benefits).length > 0;
  if (hasBenefits && !input.benefitsConfirmed) throw new Error("Confirm the care and Digital Memory selections.");
  const provisionalQuote = hasBenefits ? { ...estimate, reviewedAt: createdAt } : estimate;
  const receiving = createPlainOrder(input.fulfillment);
  const plain = allNone ? receiving : undefined;
  const cartEntries = input.selection.cartEntries ?? [];
  if (cartEntries.length && !cartSelectionIsCurrent(cartEntries, loadPrototypeSavedCart())) {
    throw new Error("Your cart has changed. Return to the cart and choose the rings again.");
  }
  const stones = certifiedSelections(input.selection.items, catalogGemstones);
  const at = Date.parse(createdAt);
  const hold = createCertifiedHold(stones, orders, input.orderId, at);
  // The local checkout records a successful P1 and its reservation in the same write.
  const certifiedReservation = allNone ? hold : reserveCertifiedStones(hold, orders, input.orderId, at);
  const record = buildOrderRecord({
    ...input, createdAt, sourcePlan, plain, fulfillment: receiving.fulfillment, personalizationNotice: personalizationNotice ?? undefined,
    total: provisionalQuote.total, provisionalQuote, certifiedReservation,
  });
  savePrototypeOrderRecord(record);

  if (cartEntries.length) {
    const selected = new Map(cartEntries.map(({ id, addedAt }) => [id, addedAt]));
    for (const { id, addedAt } of loadPrototypeSavedCart()) {
      if (selected.get(id) === addedAt) removePrototypeCartItem(id);
    }
  }
  return record;
}

export function updatePlainPrototypeOrder(orderId: string, event: PlainOrderEvent, at?: string) {
  return withOrderWrite(() => updatePlainOrder(orderId, event, at ?? new Date().toISOString()));
}

function updatePlainOrder(orderId: string, event: PlainOrderEvent, at: string): PrototypeOrderRecord {
  const orders = loadSavedPrototypeOrders();
  const current = orders.find(({ id }) => id === orderId);
  if (!current?.plain) throw new Error("This order could not be found in this browser.");
  const customerAction = event.type === "confirm-quote" || event.type === "request-cancellation" || isCustomerReceivingEvent(event) ||
    (event.type === "settle-final" && event.method === "PAYOS");
  if (!customerAction && process.env.NODE_ENV !== "development") throw new Error("This action needs an atelier update.");
  if (event.type === "record-handover" && !matchesRingIds(current.items, event.ringItemIds)) {
    throw new Error("Record handover for every ring in this order.");
  }
  if (event.type === "issue-quote") {
    event = { ...event, benefits: finalQuoteBenefits(current, event.benefits, event.total),
      rings: plainQuoteRings(current.items, current.plain.changeReview), certifiedStones: current.certifiedReservation?.stones };
  }
  const plain = applyPlainOrderEvent(current.plain, event, at);
  if (plain === current.plain) throw new Error("This step is no longer available. Check your latest order details and try again.");
  let certifiedReservation = current.certifiedReservation;
  if (event.type === "confirm-quote" || event.type === "authorize-production") {
    verifyCertifiedQuote(current);
    certifiedReservation = recheckCertifiedReservation(current, orders, at);
  }
  return savePrototypeOrderRecord({ ...current, plain, certifiedReservation, total: plain.quote?.total ?? current.total, status: plainOrderStatus(plain, at) });
}

export function updatePersonalizedPrototypeOrder(orderId: string, event: PersonalizedOrderEvent | OrderReceivingEvent, at?: string) {
  return withOrderWrite(() => updatePersonalizedOrder(orderId, event, at ?? new Date().toISOString()));
}

function updatePersonalizedOrder(orderId: string, event: PersonalizedOrderEvent | OrderReceivingEvent, at: string): PrototypeOrderRecord {
  const orders = loadSavedPrototypeOrders();
  const current = orders.find(({ id }) => id === orderId);
  if (!current?.personalized) throw new Error("This order could not be found in this browser.");
  const customerAction = event.type === "set-fulfillment" || event.type === "submit-design" || isCustomerReceivingEvent(event) ||
    event.type === "confirm-quote" || ((event.type === "record-p2" || event.type === "record-p3") && event.outcome === "succeeded");
  if (!customerAction && process.env.NODE_ENV !== "development") throw new Error("This action needs an atelier update.");
  if (event.type === "issue-quote") {
    event = { ...event, benefits: finalQuoteBenefits(current, event.benefits, event.total), certifiedStones: current.certifiedReservation?.stones };
  }

  let submitted = current;
  if (event.type === "submit-design") {
    const { ringId } = event;
    submitted = withSubmittedRingDesign(current, ringId, event.transform);
    const item = submitted.items.find(({ id }) => id === ringId);
    if (submitted === current || !item) throw new Error("This ring is no longer ready to submit. Check your order for updates.");
    const wave = current.sources.find(({ type, ringItemIds }) => type === "soundwave" && ringItemIds.includes(item.id))?.soundWave;
    event = { ...event, transform: item.transform, soundWaveDurationMs: wave?.durationMs,
      soundWaveStartMs: wave ? event.soundWaveStartMs ?? wave.startMsByRing[item.id] : undefined };
  }

  const personalized = isReceivingEvent(event)
    ? applyPersonalizedReceivingEvent(current.personalized, event, at)
    : applyPersonalizedOrderEvent(current.personalized, event, at);
  if (personalized === current.personalized) throw new Error("This step is no longer available. Check your latest order details and try again.");
  if (event.type === "confirm-quote" || event.type === "authorize-production" || event.type === "record-p2") verifyCertifiedQuote(current);
  const items = submitted.items.map((item) => {
    const ring = personalized.rings.find(({ id }) => id === item.id);
    return !ring || ring.package === "none" ? item : { ...item, personalizationConfirmed: ring.current.state !== "draft" };
  });
  const certifiedReservation = event.type === "authorize-production"
    ? recheckCertifiedReservation(current, orders, at) : current.certifiedReservation;
  return savePrototypeOrderRecord({ ...submitted, personalized, certifiedReservation, items });
}

export function updatePrototypeOrderChange(orderId: string, event: OrderChangeEvent, at?: string) {
  return withOrderWrite(() => updateOrderChange(orderId, event, at ?? new Date().toISOString()));
}

function updateOrderChange(orderId: string, event: OrderChangeEvent, at: string): PrototypeOrderRecord {
  const current = loadSavedPrototypeOrders().find(({ id }) => id === orderId);
  if (!current) throw new Error("This order could not be found in this browser.");
  if (event.type === "review-change" && process.env.NODE_ENV !== "development") {
    throw new Error("This action needs an atelier update.");
  }
  const next = applyOrderChange(current, event, at);
  if (next === current) throw new Error("This request could not be saved. Check the current order and proposed change.");
  return savePrototypeOrderRecord(next.plain ? { ...next, status: plainOrderStatus(next.plain, at) } : next);
}

function finalQuoteBenefits(order: PrototypeOrderRecord, requested: RingBenefitSelections | undefined, total: number) {
  const fixed = (order.plain ?? order.personalized)?.changeReview?.benefits ?? order.provisionalQuote?.benefits;
  const selections = fixed ?? requested;
  if (selections && !validBenefitSelections(order.items, selections)) throw new Error("Check the benefit selections for each ring.");
  const terms = fixed ?? (selections && Object.fromEntries(Object.entries(selections).map(([id, ring]) => [id, quoteRingBenefits(ring)])));
  const care = Object.values(terms ?? {}).reduce((sum, ring) => sum + (ring.maintenancePrice ?? 0), 0);
  const stones = order.certifiedReservation?.stones.reduce((sum, stone) => sum + stone.price, 0) ?? 0;
  if (care + stones > total) {
    throw new Error("The quote total must include the selected care plans and certified gemstones.");
  }
  return terms;
}

function buildOrderRecord(input: {
  orderId: string;
  selection: PrototypeDesignDraft;
  total: number;
  sourcePlan: SourcePlan | null;
  createdAt?: string;
  contact?: GuestContact;
  personalizationNotice?: PersonalizationNotice;
  plain?: PlainOrder;
  fulfillment?: PlainFulfillment;
  provisionalQuote?: ProvisionalQuote;
  certifiedReservation?: CertifiedReservation;
}): PrototypeOrderRecord {
  const items: PrototypeOrderItem[] = input.selection.items.map((item) => {
    const product = getPrototypeProduct(item.design.productId);
    const materials = buildStudioMaterialOptions(product?.availableMaterials);
    const gemstones = buildStudioGemstoneOptions(product?.availableGemstones);
    return {
      id: item.id,
      productId: item.design.productId,
      name: product?.name ?? item.name,
      thumbnailUrl:
        product?.thumbnailUrl ?? "/image/ring-fingerprint-gold.jpeg",
      material: materialLabel(item.design, materials) || "Custom material",
      gemstone: gemstoneLabel(item.design, gemstones) || "Custom gemstone",
      size: item.design.size,
      personalization: packageLabel(item.design.package),
      transform: { ...item.design.transform },
      personalizationConfirmed: false,
    };
  });
  const sources = buildOrderSources(items, input.sourcePlan);
  const depositPaid = input.plain ? 0 : Math.round(input.total * 0.3);
  const personalized = !input.plain && items.some(isPersonalizedOrderItem)
    ? createPersonalizedOrder(items, sources, input.total, depositPaid, input.fulfillment) : undefined;
  return {
    id: input.orderId,
    orderNumber: customerOrderNumber(input.orderId),
    createdAt: input.createdAt ?? new Date().toISOString(),
    status: input.plain ? plainOrderStatus(input.plain) : "collecting-sources",
    total: input.total,
    depositPaid,
    source: "customer",
    sourcePlan: input.sourcePlan,
    ...(input.plain ? { plain: input.plain } : {}),
    ...(input.contact ? { contact: normalizeGuestContact(input.contact) } : {}),
    ...(input.personalizationNotice ? { personalizationNotice: input.personalizationNotice } : {}),
    ...(input.provisionalQuote ? { provisionalQuote: input.provisionalQuote } : {}),
    ...(input.certifiedReservation ? { certifiedReservation: input.certifiedReservation } : {}),
    ...(personalized ? { personalized } : {}),
    sources,
    items,
  };
}

function buildOrderSources(
  items: PrototypeOrderItem[],
  sourcePlan: SourcePlan | null,
): PrototypeOrderSource[] {
  const personalized = items.filter(isPersonalizedOrderItem);
  const [first, second] = personalized;
  if (
    first &&
    second &&
    first.personalization === second.personalization &&
    sourcePlan === "shared"
  ) {
    return [
      {
        id: "source-shared",
        type:
          first.personalization === "SoundWave" ? "soundwave" : "fingerprint",
        ringItemIds: [first.id, second.id],
        status: "pending",
      },
    ];
  }
  return personalized.map((item, index) => ({
    id: `source-${index + 1}`,
    type: item.personalization === "SoundWave" ? "soundwave" : "fingerprint",
    ringItemIds: [item.id],
    status: "pending",
  }));
}

type SavedOrderRecord = Omit<PrototypeOrderRecord, "status" | "sources"> & {
  status: PrototypeOrderStatus | "source-review";
  sources?: SavedOrderSource[];
};

function migrateLegacyPickupProof(order: SavedOrderRecord, items: PrototypeOrderItem[]) {
  const plain = order.plain;
  const proof = plain?.handover;
  if (!plain || !proof || proof.ringItemIds || order.status !== "completed" || order.source !== "customer" ||
    !proof.reference || !Number.isFinite(Date.parse(proof.at)) || !plain.payment ||
    plain.payment.quoteId !== plain.quote?.id || plain.appointment?.id !== proof.appointmentId ||
    plain.appointment.date !== vietnamOrderDay(proof.at) || Date.parse(plain.payment.at) > Date.parse(proof.at)) return plain;
  // These older records only stored an order-level proof for a completed full handover.
  return { ...plain, handover: { ...proof, ringItemIds: items.map(({ id }) => id) } };
}

function statusForPersonalizedOrder(order: PersonalizedOrder, base: PrototypeOrderStatus, at: string) {
  return rebookingStatus(order) ??
    personalizedOrderStatus(order, base, hasConfirmedReceivingDate(order.appointment, order.invoice?.issuedAt, at));
}

function normalizeStoredOrder(order: SavedOrderRecord): PrototypeOrderRecord {
  const items = order.items.map((item) => ({
    ...item,
    transform: item.transform ?? { orbit: 0.15, scale: 1, rotate: 0 },
    personalizationConfirmed: item.personalizationConfirmed ?? false,
  }));
  const sources = Array.isArray(order.sources) && order.sources.length
    ? order.sources.map(normalizeOrderSource)
    : buildOrderSources(items, order.sourcePlan ?? "separate");
  const storedStatus = order.status === "source-review" ? "collecting-sources" : order.status;
  const legacyPersonalization = storedStatus === "collecting-sources" || storedStatus === "personalization-ready" || storedStatus === "waiting-acceptance";
  const personalized = order.personalized ?? (!order.plain && order.source === "customer" && legacyPersonalization &&
    items.some(isPersonalizedOrderItem) ? createPersonalizedOrder(items, sources, order.total, order.depositPaid) : undefined);
  const baseStatus = personalized || legacyPersonalization ? personalizationStatus({ ...order, items, sources }) : storedStatus;
  const at = new Date().toISOString();
  const plain = migrateLegacyPickupProof(order, items);
  const status = plain ? plainOrderStatus(plain, at) : personalized
    ? statusForPersonalizedOrder(personalized, baseStatus, at)
    : baseStatus;
  return {
    ...order,
    orderNumber: order.orderNumber.replace(
      /^BR-/,
      `${BRAND.designCodePrefix}-`,
    ),
    status,
    ...(plain ? { plain } : {}),
    ...(personalized ? { personalized } : {}),
    sourcePlan: order.sourcePlan ?? null,
    sources,
    items,
  };
}

export function changePrototypeOrderRecord(
  orderId: string,
  change: (current: PrototypeOrderRecord) => PrototypeOrderRecord,
) {
  return withOrderWrite(() => {
    const current = loadPrototypeOrderById(orderId);
    if (!current) throw new Error("This order is no longer available in this browser.");
    const next = change(current);
    if (next === current) throw new Error("This step is no longer available. Reopen the order to see its latest status.");
    return savePrototypeOrderRecord(next);
  });
}

export async function updatePrototypeAfterSales(orderId: string, event: AfterSalesEvent) {
  const customerAction = event.type === "submit-claim" || event.type === "reply-evidence" || event.type === "answer-service-quote" ||
    event.type === "answer-warranty-return" ||
    event.type === "choose-handback" || (event.type === "pay-service" && event.outcome === "succeeded") ||
    (event.type === "claim-receiving" && isCustomerReceivingEvent(event.event));
  if (!customerAction && process.env.NODE_ENV !== "development") throw new Error("This action needs an atelier update.");
  return changePrototypeOrderRecord(orderId, (record) => applyAfterSalesEvent(record, event, new Date().toISOString()));
}

function savePrototypeOrderRecord(
  record: PrototypeOrderRecord,
): PrototypeOrderRecord {
  if (typeof window === "undefined") return record;
  if (record.personalized) record = { ...record,
    status: statusForPersonalizedOrder(record.personalized, personalizationStatus(record), new Date().toISOString()),
    total: record.personalized.quote?.total ?? record.personalized.estimate,
  };
  const current = loadSavedPrototypeOrders().filter(
    (order) => order.id !== record.id,
  );
  window.localStorage.setItem(
    ORDER_STORAGE_KEY,
    JSON.stringify([record, ...current]),
  );
  window.dispatchEvent(new Event(PROTOTYPE_ORDERS_UPDATED_EVENT));
  return record;
}

export function estimateProvisionalOrderQuote(selection: PrototypeDesignDraft): ProvisionalQuote {
  return snapshotProvisionalQuote(selection.items.map((item) => {
    const product = getPrototypeProduct(item.design.productId);
    const total = product ? estimateCatalogDesignPrice(
        product.basePrice,
        item.design,
        buildStudioMaterialOptions(product.availableMaterials),
        buildStudioGemstoneOptions(product.availableGemstones),
        product.baseMaterialId,
      ) : 0;
    return { id: item.id, design: item.design, total };
  }));
}

function migrateLegacyDepositedOrders(
  existing: PrototypeOrderRecord[],
): PrototypeOrderRecord[] {
  const knownIds = new Set(existing.map((order) => order.id));
  const migrated: PrototypeOrderRecord[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key) continue;
    const prefixes = [
      `${storageKey("prototype.order")}.`,
      `${legacyStorageKey("prototype.order")}.`,
    ];
    const prefix = prefixes.find(
      (candidate) => key.startsWith(candidate) && key.endsWith(".workspace"),
    );
    if (!prefix) continue;
    const orderId = key.slice(prefix.length, -".workspace".length);
    if (!orderId || knownIds.has(orderId)) continue;
    try {
      const workspace = JSON.parse(
        window.localStorage.getItem(key) ?? "{}",
      ) as {
        depositPaid?: boolean;
        sourcePlan?: SourcePlan | null;
      };
      if (!workspace.depositPaid) continue;
      const selection = loadPrototypeDraftForOrder(orderId);
      if (!selection) continue;
      migrated.push(
        buildOrderRecord({
          orderId,
          selection,
          total: estimateProvisionalOrderQuote(selection).total,
          sourcePlan: workspace.sourcePlan ?? null,
          createdAt: selection.updatedAt,
        }),
      );
      knownIds.add(orderId);
    } catch {
      // Ignore malformed legacy prototype entries.
    }
  }
  return [...migrated, ...existing];
}
