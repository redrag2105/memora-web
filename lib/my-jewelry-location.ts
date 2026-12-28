import { z } from "zod";

export const myJewelryPath = "/account/jewelry";
export const physicalRingId = z.uuid().transform((id) => id.toLowerCase());

export function isMyJewelryRoute(path: string) {
  return path === myJewelryPath || (path.startsWith(`${myJewelryPath}/`) && !path.slice(myJewelryPath.length + 1).includes("/"));
}

export function myJewelryHref(selected?: string) {
  return selected ? `${myJewelryPath}?${new URLSearchParams({ selected })}` : myJewelryPath;
}

export function physicalRingHref(id: string, care = false) {
  return `${myJewelryPath}/${id}${care ? "#care" : ""}`;
}
