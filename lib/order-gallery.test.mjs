import assert from "node:assert/strict";
import test from "node:test";
import { orderCustomerStatus, orderJournalAction, orderQuoteToReview, upstreamOrderStatus } from "./orders/order-customer-status.ts";
import {
  defaultGalleryQuery, filterOrderHistory, galleryDateBounds, galleryHref, needsOrderHistory, orderPageWindow, readGalleryQuery,
} from "./orders/order-gallery-query.ts";
import { orderPageTotal, readCompleteOrderHistory } from "./orders/order-history.ts";
import { orderActionPresentation } from "./orders/order-action-presentation.ts";
import { orderDesignSnapshotSchema, readOrderRings } from "./account-orders.ts";
import { matchingRing } from "./orders/order-gallery-query.ts";

const query = (value) => readGalleryQuery(new URLSearchParams(value));
const order = (number, fields = {}) => ({
  id: `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
  orderNo: `ORD-${number}`, status: "IN_PRODUCTION", itemsCount: 1, currency: "VND",
  totalAmount: number * 100, createdAt: "2026-12-01T00:00:00Z", ...fields,
});

test("the gallery searches every ring across pages independently of checkout selection limits", () => {
  const orders = Array.from({ length: 15 }, (_, i) => order(i + 1));
  const last = orders.at(-1);
  const rings = Array.from({ length: 30 }, (_, i) => ({
    itemNo: i + 1, id: order(50 + i).id, currentVersionId: order(100 + i).id, versionNo: 1,
    templateName: i === 29 ? "Nhẫn Mây · Đỏ" : "Aurelia",
  }));
  const snapshot = orderDesignSnapshotSchema.parse({ ...last, rings });
  assert.equal(readOrderRings({ statusCode: 200, data: { items: rings } }).length, 30);
  assert.equal(matchingRing(snapshot.rings, "May do"), 29);
  const designs = new Map([[last.id, snapshot]]);
  const search = query("q=nhan+may+do");
  assert.deepEqual(filterOrderHistory(orders, search, new Date(), designs).orders, [last]);
  assert.deepEqual(filterOrderHistory(orders, { ...search, tab: "ready" }, new Date(), designs).orders, []);
});

test("an independently eligible payment stays available while quote review has priority", () => {
  assert.deepEqual(orderActionPresentation({ quote: true, payment: true, handover: true }), {
    paymentPrimary: false, handoverFirst: false,
  });
  assert.deepEqual(orderActionPresentation({ quote: false, payment: true, handover: true }), {
    paymentPrimary: true, handoverFirst: false,
  });
  assert.equal(orderActionPresentation({ quote: false, payment: false, handover: true }).handoverFirst, true);
});

test("gallery query validates defaults, legacy status, ranges and shareable guest detail URLs", () => {
  assert.deepEqual(query("tab=nope&page=-1&sort=paid&dates=custom&from=2026-02-30&to=2026-12-08"), defaultGalleryQuery);
  assert.deepEqual(query("q=FIRST&q=SECOND&tab=unknown&status=COMPLETED"), { ...defaultGalleryQuery, tab: "completed" });
  assert.equal(query("dates=custom&from=2026-12-08&to=2026-12-01").dates, "all");
  assert.equal(query("q=person%40example.test").q, "");
  const filters = query("q=%20ORD-%20&tab=progress&page=2&sort=oldest&dates=custom&from=2026-12-01&to=2026-12-08");
  assert.equal(filters.q, "ord-");
  const href = galleryHref(filters, true, order(1).id);
  assert.equal(new URL(href, "https://example.test").searchParams.get("view"), "guest");
  assert.deepEqual(query(href.split("?")[1]), filters);
  assert.equal(needsOrderHistory(filters), true);
  assert.equal(needsOrderHistory(query("tab=completed&page=2")), false);
});

test("status groups use lifecycle states and leave unknown and refund statuses unclassified", () => {
  assert.equal(orderCustomerStatus("DESIGN_IN_PROGRESS").tab, "progress");
  assert.equal(orderCustomerStatus("READY_FOR_HANDOVER").label, "Ready for handover");
  assert.equal(orderCustomerStatus("COMPLETED").tab, "completed");
  assert.equal(orderCustomerStatus("CANCELLED").tab, "cancelled");
  for (const code of ["REQUESTED", "REFUND_PENDING", "REFUNDED", "UNKNOWN", "constructor"]) {
    assert.deepEqual(orderCustomerStatus(code), { label: "Status unavailable", tone: "neutral", tab: undefined });
  }
  assert.equal(upstreamOrderStatus("ready"), "READY_FOR_HANDOVER");
  assert.equal(upstreamOrderStatus("progress"), undefined);
});

test("journal links suggest review while the detail prioritizes only one issued final quote", () => {
  assert.equal(orderJournalAction("AWAITING_P1"), "View payment");
  assert.equal(orderJournalAction("READY_FOR_HANDOVER"), "View handover");
  assert.equal(orderJournalAction("UNKNOWN"), "View order");
  const current = { quoteType: "FINAL", status: "ISSUED", versionNo: 2 };
  const history = [{ quoteType: "PROVISIONAL", status: "ISSUED", versionNo: 1 },
    { quoteType: "FINAL", status: "SUPERSEDED", versionNo: 1 }, current];
  assert.equal(orderQuoteToReview("AWAITING_FINAL_CONFIRMATION", history), current);
  assert.equal(orderQuoteToReview("AWAITING_P1", history), undefined);
  assert.equal(orderQuoteToReview("AWAITING_FINAL_CONFIRMATION", [...history, { ...current, versionNo: 3 }]), undefined);
});

test("date presets and inclusive custom dates follow the Ho Chi Minh City calendar", () => {
  const now = new Date("2026-12-08T18:00:00Z");
  assert.deepEqual(galleryDateBounds(query("dates=30-days"), now), { from: "2026-11-10", to: "2026-12-09" });
  assert.deepEqual(galleryDateBounds(query("dates=90-days"), now), { from: "2026-09-11", to: "2026-12-09" });
  assert.deepEqual(galleryDateBounds(query("dates=year"), now), { from: "2026-01-01", to: "2026-12-09" });
  const custom = query("dates=custom&from=2026-12-09&to=2026-12-09");
  const orders = [order(1, { createdAt: "2026-12-08T17:00:00Z" }), order(2, { createdAt: "2026-12-09T16:59:59Z" }),
    order(3, { createdAt: "2026-12-08T16:59:59Z" }), order(4, { createdAt: "2026-12-09T17:00:00Z" })];
  assert.deepEqual(filterOrderHistory(orders, custom).orders.map(({ orderNo }) => orderNo), ["ORD-2", "ORD-1"]);
});

test("search uses the full snapshot and sorts before pagination, keeping missing amounts last", () => {
  const orders = Array.from({ length: 13 }, (_, i) => order(i + 1));
  orders[0] = order(1, { totalAmount: null, createdAt: "2026-11-01T00:00:00Z" });
  orders[12] = order(13, { orderNo: "MEM-Only-On-Next-Page", createdAt: "2026-12-07T00:00:00Z" });
  for (const q of ["  MEM-ONLY-ON-NEXT-PAGE  ", "only-on-next"]) {
    assert.deepEqual(filterOrderHistory(orders, { ...defaultGalleryQuery, q, tab: "progress", page: 9 }).orders, [orders[12]]);
  }
  assert.equal(filterOrderHistory(orders, query("sort=highest")).orders[0].id, orders[12].id);
  assert.equal(filterOrderHistory(orders, query("sort=lowest")).orders[0].id, orders[1].id);
  assert.equal(filterOrderHistory(orders, query("sort=lowest&page=2")).orders[0].totalAmount, null);
  assert.equal(filterOrderHistory(orders, query("sort=oldest")).orders[0].id, orders[0].id);
  assert.equal(filterOrderHistory(orders, query("sort=newest")).orders[0].id, orders[12].id);
  const focused = filterOrderHistory(orders, { ...defaultGalleryQuery, focusId: orders[0].id });
  assert.equal(focused.page, 2);
  assert.deepEqual(focused.orders, [orders[0]]);
  assert.deepEqual(orderPageWindow(1, 4), [1, 2, 3, 4]);
  assert.deepEqual(orderPageWindow(8, 13), [1, "start", 8, "end", 13]);
});

test("history refuses partial, duplicated or changing datasets and observes aborts", async () => {
  const first = { page: 1, totalPages: 2, total: 13, limit: 12, orders: Array.from({ length: 12 }, (_, i) => order(i + 1)) };
  const second = { ...first, page: 2, orders: [order(13)] };
  const signal = new AbortController().signal;
  assert.equal(orderPageTotal(second), 13);
  assert.equal(orderPageTotal({ ...second, total: 14 }), undefined);
  assert.deepEqual(await readCompleteOrderHistory(async (page) => page === 1 ? first : second, signal),
    { orders: [...first.orders, ...second.orders] });
  for (const bad of [{ ...second, totalPages: 3 }, { ...second, total: 14 }, { ...second, orders: [order(12)] }, { ...second, orders: [] }]) {
    assert.equal(await readCompleteOrderHistory(async (page) => page === 1 ? first : bad, signal), null);
  }
  let calls = 0;
  assert.equal(await readCompleteOrderHistory(async () => { calls++; return { ...first, totalPages: 11 }; }, signal), null);
  assert.equal(calls, 1);
  const abort = new AbortController();
  const reason = new Error("superseded request");
  await assert.rejects(readCompleteOrderHistory(async (page) => {
    assert.equal(page, 1);
    abort.abort(reason);
    return first;
  }, abort.signal), reason);
});
