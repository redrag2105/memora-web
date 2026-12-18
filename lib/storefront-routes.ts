import { z } from "zod";
import { isCollectionChapter } from "./catalog/published-collection.ts";
import { publicRingTemplateIdSchema } from "./catalog/public-catalog.ts";

const orderIdSchema = z.uuid();

export function storefrontDestination(pathname: string) {
  const path = pathname.replace(/\/+$/, "");
  const orderMatch = /^\/orders\/([^/]+)$/.exec(path);
  const orderId = orderMatch && orderIdSchema.safeParse(orderMatch[1]).data;
  if (orderId) return `/order-status?order=${orderId.toLowerCase()}`;
  if (path === "/experts") return "/collection";
  const personalize = /^\/orders\/([^/]+)\/personalize$/.exec(path);
  if (personalize && orderIdSchema.safeParse(personalize[1]).success) return null;
  if (path === "/orders" || path.startsWith("/orders/")) {
    return "/order-status";
  }
  if (path === "/collection" || path === "/collection/catalog" || path === "/design" || path === "/design/shared" || path === "/design/new") return null;
  if (path.startsWith("/collection/") && isCollectionChapter(path.slice("/collection/".length))) return null;
  const piece = /^\/collection\/([^/]+)\/([^/]+)$/.exec(path);
  if (piece && isCollectionChapter(piece[1]) && publicRingTemplateIdSchema.safeParse(piece[2]).success) return null;
  const design = /^\/design\/([^/]+)$/.exec(path);
  if (design && publicRingTemplateIdSchema.safeParse(design[1]).success) return null;
  const cartDesign = /^\/design\/edit\/([^/]+)$/.exec(path);
  if (cartDesign && publicRingTemplateIdSchema.safeParse(cartDesign[1]).success) return null;
  const customReference = /^\/design\/custom\/([^/]+)$/.exec(path);
  if (customReference && publicRingTemplateIdSchema.safeParse(customReference[1]).success) return null;
  const originalDesign = /^\/design\/new\/([^/]+)$/.exec(path);
  if (originalDesign && orderIdSchema.safeParse(originalDesign[1]).success) return null;
  if (path === "/collection/guest-cart") return "/cart";
  return ["/collection", "/design", "/product", "/demo"].some((route) => path === route || path.startsWith(`${route}/`))
    ? "/collection"
    : null;
}
