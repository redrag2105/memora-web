function id(serial: number) {
  return "ab850000-0000-4000-8000-" + String(serial).padStart(12, "0");
}

const createdAt = "2026-11-10T08:30:00+07:00";
export const receivedAt = "2026-12-20T14:30:00+07:00";
const completed = { kind: "purchase", completed: true, fullySettled: true, wholeOrderHandedOver: true, ringHandedOver: true, receivedAt };
const owner = { id: id(1), email: "ring-owner@example.invalid", fullName: "Studio QA" };
const other = { id: id(2), email: "other-owner@example.invalid", fullName: "Other QA account" };
const orderId = id(100);
export const total = 15750000;
const preview = { templateCode: "BAR_001_SW", variantId: "dadb13a4-b365-49ce-90f3-3fa07c235614", stones: [] };

export const order = { id: orderId, orderNo: "QA-RINGS-1701", status: "COMPLETED", fulfillmentMode: "DELIVERY", createdAt, updatedAt: receivedAt };
export const invoiceNo = "QA-INVOICE-1701";
export const claims = { claimId: id(300), page: 1, status: "NEED_MORE_INFO" };
export const memory = { cardId: id(301), state: "available" };

function physical(index: number, name: string, material: string, size: number) {
  return { physicalId: id(20 + index), lineageId: id(40 + index), currentVersionId: id(60 + index),
    displaySerial: "QA-RING-0" + index, name, material, size: String(size), preview,
    serialState: "active", disposition: "held", collectionAccess: true, acquisition: completed,
    care: { access: "granted", warranty: { status: "active", until: "2027-12-20" } } };
}

export const purchased = [
  { ...physical(1, "Nhẫn Dấu Ấn", "Yellow Gold 18K", 12), purchase: { orderId, ringItemId: id(71), orderNo: order.orderNo }, memory },
  { ...physical(2, "Nhẫn Dấu Ấn", "Rose Gold 18K", 15), purchase: { orderId, ringItemId: id(72), orderNo: order.orderNo } },
];

export const gift = {
  ...physical(3, "Nhẫn Tặng", "White Gold 18K", 13), acquisition: { kind: "gift", verifiedCareGrant: true },
  care: { access: "granted", warranty: { status: "active", until: "2027-12-20" }, request: claims },
  purchase: { orderId: id(199), ringItemId: id(200), orderNo: "QA-PRIVATE-GIFT-ORDER" },
};

const blockedOrders = [
  { id: id(101), orderNo: "QA-DEPOSIT-ONLY", status: "DESIGN_IN_PROGRESS", createdAt, updatedAt: createdAt },
  { id: id(102), orderNo: "QA-NOT-HANDED-OVER", status: "READY_FOR_HANDOVER", createdAt, updatedAt: createdAt },
  { id: id(103), orderNo: "QA-STATE-ONLY", status: "COMPLETED", createdAt, updatedAt: createdAt },
];

export const ineligible = [
  { ...physical(4, "Deposit Only QA", "Yellow Gold 18K", 11), acquisition: { kind: "purchase", completed: false, fullySettled: false,
    wholeOrderHandedOver: false, ringHandedOver: false },
    purchase: { orderId: blockedOrders[0].id, ringItemId: id(74) } },
  { ...physical(5, "Waiting for handover QA", "Yellow Gold 18K", 11),
    acquisition: { kind: "purchase", completed: false, fullySettled: true, wholeOrderHandedOver: false, ringHandedOver: false },
    purchase: { orderId: blockedOrders[1].id, ringItemId: id(75) } },
  { ...physical(6, "Completed status only QA", "Yellow Gold 18K", 11), acquisition: { ...completed, ringHandedOver: false },
    purchase: { orderId: blockedOrders[2].id, ringItemId: id(76) } },
];

const rings = purchased.map((ring, index) => ({
  id: ring.purchase.ringItemId, itemNo: index + 1, templateName: ring.name, personalizationPackage: "NONE",
  materialName: ring.material, targetSize: Number(ring.size), currentVersionId: ring.currentVersionId, preview,
}));

const absent = { state: "absent" };
const ledger = [
  { id: id(201), transactionType: "DEPOSIT", paymentStage: "DEPOSIT_P1", amount: total / 2, receiptNo: "QA-P1-1701" },
  { id: id(202), transactionType: "PAYMENT", paymentStage: "FINAL_P3", amount: total / 2, receiptNo: "QA-P3-1701" },
].map(payment => ({ ...payment, currency: "VND", status: "SUCCEEDED", paymentMethod: "PAYOS",
  requestedAt: createdAt, completedAt: receivedAt }));

const orderDetail = {
  order, rings, storeHandoverStatusAvailable: false, quotes: absent, confirmations: absent,
  nextPayment: { state: "ready", value: { stage: "FINAL_P3", amountDue: 0, paidAmount: total, orderTotal: total, currency: "VND", canPay: false } },
  payments: { state: "ready", value: ledger },
  invoice: { state: "ready", value: { invoiceNo, orderNo: order.orderNo, issuedAt: receivedAt, totalAmount: total,
    totalPaidAmount: total, remainingAmount: 0, currency: "VND",
    items: rings.map(ring => ({ componentType: "RING", description: ring.templateName, quantity: 1, unitAmount: total / 2, lineAmount: total / 2 })) } },
  consents: absent, personalizationSources: absent,
};

export type MyRingsFixtureMode = "inventory" | "empty" | "unavailable" | "expired" | "other-account" | "mismatched-detail" | "missing-order-link";

export function readMyRingsFixture(url: URL, mode: MyRingsFixtureMode = "inventory") {
  const respond = (body: unknown, status = 200) => ({ body, status });
  const account = mode === "other-account" || mode === "mismatched-detail" ? other : owner;
  if (url.pathname === "/api/account/session") return respond({ state: "signed-in", account });
  if (url.pathname.startsWith("/api/account/notifications")) return respond({ items: [], unreadCount: 0 });
  if (url.pathname === "/api/account/cart") return respond({ cart: { items: [] } });

  if (url.pathname === "/api/account/jewelry") {
    if (mode === "expired") return respond({ code: "UNAUTHORIZED" }, 401);
    if (mode === "unavailable") return respond({ code: "OWNERSHIP_UNAVAILABLE" }, 503);
    const physicalId = url.searchParams.get("physical");
    const candidates = [gift, ...purchased, ...ineligible];
    if (physicalId) {
      const ring = candidates.find(item => item.physicalId === physicalId);
      if (!ring || mode === "other-account") return respond({ code: "NOT_FOUND" }, 404);
      if (mode === "missing-order-link") return respond({ accountId: owner.id, ring: { ...ring, purchase: undefined } });
      return respond({ accountId: owner.id, ring });
    }
    return respond({ accountId: account.id, complete: true,
      rings: mode === "empty" || account === other ? [] : candidates, actionableRequestCount: account === owner ? 1 : 0 });
  }

  if (url.pathname === "/api/account/orders") {
    if (account !== owner) return respond({ error: "Order unavailable" }, 404);
    const requested = url.searchParams.get("order");
    const ringId = url.searchParams.get("ring");
    if (url.searchParams.has("designOrders")) return respond([{ id: orderId, status: order.status, rings }]);
    if (!requested) return respond({ page: 1, totalPages: 1, orders: [order, ...blockedOrders].map((item, index) => ({
      ...item, itemsCount: index ? 1 : rings.length, totalAmount: index ? total / 2 : total, currency: "VND",
    })) });
    if (requested !== orderId) return respond({ error: "Order unavailable" }, 404);
    const paymentId = url.searchParams.get("payment");
    if (paymentId) {
      const payment = ledger.find(item => item.id === paymentId);
      return payment ? respond({ order, payment }) : respond({ error: "Transaction unavailable" }, 404);
    }
    if (url.searchParams.get("timeline") === "activity") {
      return respond({ events: [{ code: "ORDER_CREATED", occurredAt: order.createdAt }] });
    }
    if (url.searchParams.has("download")) return respond({ error: "Document downloads are outside this QA preview." }, 404);
    if (!ringId) return respond(orderDetail);
    const ring = rings.find(item => item.id === ringId);
    if (!ring) return respond({ error: "Ring unavailable" }, 404);
    return respond({ order, ring, siblings: rings, versions: [{ id: ring.currentVersionId, versionNo: 1,
      templateName: ring.templateName, materialName: ring.materialName, targetSize: ring.targetSize,
      personalizationPackage: "NONE", status: "REVIEW_NOT_REQUIRED", createdAt, isCurrent: true, preview,
    }] });
  }
  return respond({ error: "No fixture for this read." }, 404);
}
