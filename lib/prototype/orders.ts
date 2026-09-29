import type { EngravingTransform } from "@/components/shop-3d/ring-studio-config";
import type { PrototypeDesignDraft, SourcePlan } from "./design-draft";
import { getPrototypeProduct } from "./catalog";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  estimateCatalogDesignPrice,
  gemstoneLabel,
  materialLabel,
} from "@/lib/catalog/studio-options";
import { loadPrototypeDraftForOrder } from "./design-draft";

export type PrototypeOrderStatus =
  | "collecting-sources"
  | "source-review"
  | "personalization-ready"
  | "waiting-acceptance"
  | "deposit-2"
  | "production"
  | "waiting-ship"
  | "shipping"
  | "completed";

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
  status: "pending" | "submitted" | "accepted";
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
};

const ORDER_STORAGE_KEY = "bioring.prototype.customer-orders.v1";
export const PROTOTYPE_ORDERS_UPDATED_EVENT = "bioring:orders-updated";

const mockOrders: PrototypeOrderRecord[] = [
  mockTwoRingOrder(
    "BR-260930",
    "aurelia-signature",
    "fingerprint",
    "nocturne-band",
    "soundwave",
    17_470_000,
    0,
  ),
  mockTwoRingOrder(
    "BR-260929",
    "aurelia-line",
    "soundwave",
    "roseraie-vow",
    "soundwave",
    19_550_000,
    1,
  ),
  mockOrder("BR-260925", "source-review", "roseraie-vow", 10_575_000, 5),
  mockOrder("BR-260923", "source-review", "aurelia-line", 8_975_000, 7),
  mockOrder(
    "BR-260921",
    "personalization-ready",
    "lumiere-veil",
    12_175_000,
    9,
  ),
  mockOrder(
    "BR-260918",
    "personalization-ready",
    "nocturne-signet",
    7_795_000,
    12,
  ),
  mockOrder(
    "BR-260914",
    "waiting-acceptance",
    "aurelia-signature",
    10_295_000,
    16,
  ),
  mockOrder("BR-260911", "waiting-acceptance", "roseraie-vow", 10_575_000, 19),
  mockOrder("BR-260907", "deposit-2", "nocturne-signet", 7_795_000, 23),
  mockOrder("BR-260904", "deposit-2", "aurelia-line", 8_975_000, 26),
  mockOrder("BR-260831", "production", "roseraie-vow", 10_575_000, 30),
  mockOrder("BR-260827", "production", "lumiere-orbit", 12_775_000, 34),
  mockOrder("BR-260822", "waiting-ship", "lumiere-veil", 12_175_000, 39),
  mockOrder("BR-260818", "waiting-ship", "aurelia-line", 8_975_000, 43),
  mockOrder("BR-260811", "shipping", "nocturne-band", 7_175_000, 50),
  mockOrder("BR-260807", "shipping", "roseraie-vow", 10_575_000, 54),
  mockOrder("BR-260726", "completed", "aurelia-signature", 10_295_000, 66),
  mockOrder("BR-260618", "completed", "aurelia-line", 8_975_000, 104),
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
  const sourceStatus =
    status === "collecting-sources"
      ? "pending"
      : status === "source-review"
        ? "submitted"
        : "accepted";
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
  return `BR-${token.slice(-8).toUpperCase()}`;
}

export function loadSavedPrototypeOrders(): PrototypeOrderRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(ORDER_STORAGE_KEY) ?? "[]",
    ) as PrototypeOrderRecord[];
    const saved = Array.isArray(parsed)
      ? parsed
          .filter((order) => order?.id && Array.isArray(order.items))
          .map(normalizeStoredOrder)
      : [];
    const migrated = migrateLegacyDepositedOrders(saved);
    if (migrated.length !== saved.length) {
      window.localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(migrated));
    }
    return migrated;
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

export function saveDepositedPrototypeOrder(input: {
  orderId: string;
  selection: PrototypeDesignDraft;
  total: number;
  sourcePlan: SourcePlan | null;
}): PrototypeOrderRecord {
  const record = buildDepositedOrderRecord(input);

  if (typeof window !== "undefined") {
    const current = loadSavedPrototypeOrders().filter(
      (order) => order.id !== record.id,
    );
    window.localStorage.setItem(
      ORDER_STORAGE_KEY,
      JSON.stringify([record, ...current]),
    );
    window.dispatchEvent(new Event(PROTOTYPE_ORDERS_UPDATED_EVENT));
  }
  return record;
}

function buildDepositedOrderRecord(input: {
  orderId: string;
  selection: PrototypeDesignDraft;
  total: number;
  sourcePlan: SourcePlan | null;
  createdAt?: string;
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
      personalization:
        item.design.package === "soundwave" ? "SoundWave" : "FingerPrint",
      transform: { ...item.design.transform },
      personalizationConfirmed: false,
    };
  });
  return {
    id: input.orderId,
    orderNumber: customerOrderNumber(input.orderId),
    createdAt: input.createdAt ?? new Date().toISOString(),
    status: "collecting-sources",
    total: input.total,
    depositPaid: Math.round(input.total * 0.3),
    source: "customer",
    sourcePlan: input.sourcePlan,
    sources: buildOrderSources(items, input.sourcePlan),
    items,
  };
}

function buildOrderSources(
  items: PrototypeOrderItem[],
  sourcePlan: SourcePlan | null,
): PrototypeOrderSource[] {
  const [first, second] = items;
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
  return items.map((item, index) => ({
    id: `source-${index + 1}`,
    type: item.personalization === "SoundWave" ? "soundwave" : "fingerprint",
    ringItemIds: [item.id],
    status: "pending",
  }));
}

function normalizeStoredOrder(
  order: PrototypeOrderRecord,
): PrototypeOrderRecord {
  const items = order.items.map((item) => ({
    ...item,
    transform: item.transform ?? { orbit: 0.15, scale: 1, rotate: 0 },
    personalizationConfirmed: item.personalizationConfirmed ?? false,
  }));
  const hadSources = Array.isArray(order.sources) && order.sources.length > 0;
  return {
    ...order,
    status:
      order.source === "customer" && !hadSources
        ? "collecting-sources"
        : order.status,
    sourcePlan: order.sourcePlan ?? null,
    sources: hadSources
      ? order.sources
      : buildOrderSources(items, order.sourcePlan ?? "separate"),
    items,
  };
}

export function savePrototypeOrderRecord(
  record: PrototypeOrderRecord,
): PrototypeOrderRecord {
  if (typeof window === "undefined") return record;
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

export function withPrototypeSourceStatus(
  order: PrototypeOrderRecord,
  sourceId: string,
  status: PrototypeOrderSource["status"],
): PrototypeOrderRecord {
  const sources = order.sources.map((source) =>
    source.id === sourceId ? { ...source, status } : source,
  );
  const allAccepted = sources.every((source) => source.status === "accepted");
  const allSubmitted = sources.every((source) => source.status !== "pending");
  return {
    ...order,
    sources,
    items: allAccepted
      ? order.items.map((item) => ({
          ...item,
          personalizationConfirmed: false,
        }))
      : order.items,
    status: allAccepted
      ? "personalization-ready"
      : allSubmitted
        ? "source-review"
        : "collecting-sources",
  };
}

export function withAllPrototypeSourcesAccepted(
  order: PrototypeOrderRecord,
): PrototypeOrderRecord {
  return {
    ...order,
    status: "personalization-ready",
    items: order.items.map((item) => ({
      ...item,
      personalizationConfirmed: false,
    })),
    sources: order.sources.map((source) => ({
      ...source,
      status: "accepted",
    })),
  };
}

export function withPrototypePersonalizationDesign(
  order: PrototypeOrderRecord,
  transforms: Record<string, EngravingTransform>,
): PrototypeOrderRecord {
  return {
    ...order,
    status: "waiting-acceptance",
    items: order.items.map((item) => ({
      ...item,
      transform: transforms[item.id] ?? item.transform,
    })),
  };
}

export function withPrototypeRingPersonalization(
  order: PrototypeOrderRecord,
  itemId: string,
  transform: EngravingTransform,
): PrototypeOrderRecord {
  const items = order.items.map((item) =>
    item.id === itemId
      ? { ...item, transform, personalizationConfirmed: true }
      : item,
  );
  return {
    ...order,
    items,
    status: items.every((item) => item.personalizationConfirmed)
      ? "waiting-acceptance"
      : "personalization-ready",
  };
}

function estimateSelectionTotal(selection: PrototypeDesignDraft): number {
  return selection.items.reduce((total, item) => {
    const product = getPrototypeProduct(item.design.productId);
    if (!product) return total;
    return (
      total +
      estimateCatalogDesignPrice(
        product.basePrice,
        item.design,
        buildStudioMaterialOptions(product.availableMaterials),
        buildStudioGemstoneOptions(product.availableGemstones),
        product.baseMaterialId,
      )
    );
  }, 0);
}

function migrateLegacyDepositedOrders(
  existing: PrototypeOrderRecord[],
): PrototypeOrderRecord[] {
  const knownIds = new Set(existing.map((order) => order.id));
  const migrated: PrototypeOrderRecord[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    const match = key?.match(/^bioring\.prototype\.order\.(.+)\.workspace$/);
    if (!key || !match?.[1] || knownIds.has(match[1])) continue;
    try {
      const workspace = JSON.parse(
        window.localStorage.getItem(key) ?? "{}",
      ) as {
        depositPaid?: boolean;
        sourcePlan?: SourcePlan | null;
      };
      if (!workspace.depositPaid) continue;
      const orderId = match[1];
      const selection = loadPrototypeDraftForOrder(orderId);
      if (!selection) continue;
      migrated.push(
        buildDepositedOrderRecord({
          orderId,
          selection,
          total: estimateSelectionTotal(selection),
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
