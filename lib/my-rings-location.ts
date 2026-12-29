import { z } from "zod";

export const myRingsTitle = "My Rings";
export const myRingsPath = "/account/rings";
export const legacyRingsPath = "/account/jewelry";
export const myRingsQaHref = `http://127.0.0.1:5215${myRingsPath}`;
export const physicalRingId = z.uuid().transform((id) => id.toLowerCase());

export function canonicalMyRingsPath(path: string) {
  for (const base of [myRingsPath, legacyRingsPath]) {
    if (path === base) return myRingsPath;
    if (path.startsWith(`${base}/`) && !path.slice(base.length + 1).includes("/")) {
      return `${myRingsPath}${path.slice(base.length)}`;
    }
  }
}

export function myRingsHref(selected?: string) {
  return selected ? `${myRingsPath}?${new URLSearchParams({ selected })}` : myRingsPath;
}

export function physicalRingHref(id: string, care = false) {
  return `${myRingsPath}/${id}${care ? "#care" : ""}`;
}
