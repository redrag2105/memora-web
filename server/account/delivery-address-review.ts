import { createHmac, timingSafeEqual } from "node:crypto";
import { readReviewedDeliveryPlace } from "../../lib/delivery-address-lookup.ts";

type Place = NonNullable<ReturnType<typeof readReviewedDeliveryPlace>>;
type ReviewPlace = { display: string; address: Omit<Place["address"], "latitude" | "longitude" | "ward"> & { ward?: string } };

function addressDigest(secret: Buffer, scope: string, credential: string, refId: string, expiry: number, place: ReviewPlace) {
  return createHmac("sha256", secret).update(JSON.stringify(["delivery-address-review", scope, credential, refId, expiry, place])).digest();
}

export function issueDeliveryAddressReview(secret: Buffer, scope: string, credential: string, refId: string, place: ReviewPlace) {
  const expiry = Date.now() + 15 * 60_000;
  return { refId, proof: `${expiry}.${addressDigest(secret, scope, credential, refId, expiry, place).toString("hex")}` };
}

export function verifyDeliveryAddressReview(secret: Buffer, scope: string, credential: string,
  review: { refId: string; proof: string }, place: ReviewPlace) {
  const [expiry, digest] = review.proof.split(".");
  if (!/^\d{13}$/.test(expiry) || !/^[a-f0-9]{64}$/.test(digest ?? "") || Number(expiry) <= Date.now()) return false;
  return timingSafeEqual(Buffer.from(digest, "hex"), addressDigest(secret, scope, credential, review.refId, Number(expiry), place));
}
