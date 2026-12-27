import { z } from "zod";
import { orderListLimit, orderListStatusSchema, type AccountOrdersPage } from "../account-orders.ts";
import { orderCustomerStatus, type OrderTab } from "./order-customer-status.ts";

export const galleryDates = [
  ["all", "All dates"], ["30-days", "Last 30 days"], ["90-days", "Last 90 days"],
  ["year", "This year"], ["custom", "Custom date range"],
] as const;
export const gallerySorts = [
  ["newest", "Newest first"], ["oldest", "Oldest first"], ["highest", "Highest amount"], ["lowest", "Lowest amount"],
] as const;

const datePreset = z.enum(galleryDates.map(([value]) => value));
const sortOrder = z.enum(gallerySorts.map(([value]) => value));
const orderTab = z.enum(["all", "progress", "ready", "completed", "cancelled"]);
const isoDate = z.iso.date();
const listPage = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number);
const search = z.string().trim().max(120).regex(/^[\p{L}\p{M}\p{N} _.\/·&'’–—-]*$/u);

export type GalleryQuery = {
  q: string; tab: OrderTab; dates: z.infer<typeof datePreset>; from?: string; to?: string;
  sort: z.infer<typeof sortOrder>; page: number;
};
export const defaultGalleryQuery: GalleryQuery = { q: "", tab: "all", dates: "all", sort: "newest", page: 1 };

export function normalizeOrderSearch(value: string) {
  return value.trim().toLowerCase();
}

export function validOrderSearch(value: string) {
  return search.safeParse(value).success;
}

export function validGalleryRange(from?: string, to?: string) {
  return isoDate.safeParse(from).success && isoDate.safeParse(to).success && from! <= to!;
}

export function readGalleryQuery(params: URLSearchParams): GalleryQuery {
  const unique = (key: string) => params.getAll(key).length === 1 ? params.get(key) : undefined;
  const status = orderListStatusSchema.safeParse(unique("status")).data;
  const tab = orderTab.safeParse(unique("tab")).data ?? (status ? orderCustomerStatus(status).tab : undefined) ?? "all";
  const from = isoDate.safeParse(unique("from")).data;
  const to = isoDate.safeParse(unique("to")).data;
  const dates = datePreset.safeParse(unique("dates")).data ?? "all";
  return {
    q: normalizeOrderSearch(search.safeParse(unique("q")).data ?? ""),
    tab, page: listPage.safeParse(unique("page")).data ?? 1,
    ...(dates === "custom" && validGalleryRange(from, to) ? { dates, from, to } :
      { dates: dates === "custom" ? "all" : dates }),
    sort: sortOrder.safeParse(unique("sort")).data ?? "newest",
  };
}

export function galleryHref(query: GalleryQuery, guest: boolean, orderId?: string) {
  const params = new URLSearchParams();
  if (guest) params.set("view", "guest");
  if (orderId) params.set("order", orderId);
  if (query.page > 1) params.set("page", String(query.page));
  if (query.tab !== "all") params.set("tab", query.tab);
  const q = search.safeParse(query.q).data;
  if (q) params.set("q", normalizeOrderSearch(q));
  if (query.dates !== "all") params.set("dates", query.dates);
  if (query.dates === "custom" && query.from && query.to) {
    params.set("from", query.from);
    params.set("to", query.to);
  }
  if (query.sort !== "newest") params.set("sort", query.sort);
  return params.size ? `/orders?${params}` : "/orders";
}

export function needsOrderHistory(query: GalleryQuery) {
  return Boolean(query.q || query.tab === "progress" || query.dates !== "all" || query.sort !== "newest");
}

export const orderTimeZone = "Asia/Ho_Chi_Minh";
const calendar = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: orderTimeZone });
export const galleryOrderDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: orderTimeZone });

export function galleryDateBounds(query: GalleryQuery, now: Date) {
  if (query.dates === "all") return;
  if (query.dates === "custom") return { from: query.from!, to: query.to! };
  const to = calendar.format(now);
  if (query.dates === "year") return { from: `${to.slice(0, 4)}-01-01`, to };
  const first = new Date(`${to}T00:00:00Z`);
  first.setUTCDate(first.getUTCDate() - (query.dates === "30-days" ? 29 : 89));
  return { from: first.toISOString().slice(0, 10), to };
}

function compareOrderAmount(a: AccountOrdersPage["orders"][number], b: AccountOrdersPage["orders"][number], high: boolean) {
  if (a.totalAmount === null) return Number(b.totalAmount !== null);
  if (b.totalAmount === null) return -1;
  // Amounts can only be compared within the same currency.
  return a.currency.localeCompare(b.currency) || (high ? b.totalAmount - a.totalAmount : a.totalAmount - b.totalAmount);
}

export function ringSearchKey(text: string) {
  return normalizeOrderSearch(text).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function matchingRing(rings: readonly { templateName?: string }[], q: string) {
  const key = ringSearchKey(q);
  return key ? rings.findIndex(ring => ringSearchKey(ring.templateName ?? "").includes(key)) : -1;
}

export function filterOrderHistory(orders: AccountOrdersPage["orders"], query: GalleryQuery & { focusId?: string }, now = new Date(),
  designs?: ReadonlyMap<string, { rings: readonly { templateName?: string }[] }>) {
  const dates = galleryDateBounds(query, now);
  const term = normalizeOrderSearch(query.q);
  const matches = orders.filter((order) => {
    if (query.tab !== "all" && orderCustomerStatus(order.status).tab !== query.tab) return false;
    if (term && !normalizeOrderSearch(order.orderNo).includes(term) &&
      matchingRing(designs?.get(order.id.toLowerCase())?.rings ?? [], term) < 0) return false;
    if (!dates) return true;
    const date = calendar.format(new Date(order.createdAt));
    return date >= dates.from && date <= dates.to;
  }).sort((a, b) => {
    const amount = query.sort === "highest" || query.sort === "lowest" ? compareOrderAmount(a, b, query.sort === "highest") : 0;
    const time = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    return amount || (query.sort === "oldest" ? time : -time) || a.id.localeCompare(b.id);
  });
  const totalPages = Math.ceil(matches.length / orderListLimit);
  // The carousel's source order can differ from the sorted index (especially tied dates).
  const focus = query.focusId ? matches.findIndex(order => order.id === query.focusId) : -1;
  const page = focus >= 0 ? Math.floor(focus / orderListLimit) + 1 : Math.min(query.page, Math.max(1, totalPages));
  const offset = (page - 1) * orderListLimit;
  return { page, totalPages, total: matches.length, limit: orderListLimit, orders: matches.slice(offset, offset + orderListLimit) };
}

export function orderPageWindow(page: number, total: number) {
  if (total <= 4) return Array.from({ length: total }, (_, i) => i + 1);
  if (page <= 2) return [1, 2, 3, "end", total] as const;
  if (page >= total - 1) return [1, "start", total - 2, total - 1, total] as const;
  return [1, "start", page, "end", total] as const;
}
