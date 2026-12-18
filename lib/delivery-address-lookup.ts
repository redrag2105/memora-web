import { z } from "zod";

const wardCode = z.string().regex(/^\d{1,20}$/);
export const deliveryPlaceReference = z.string().min(1).max(512).regex(/^[^\s\u0000-\u001f\u007f]+$/u)
  .refine((value) => value !== "." && value !== "..");
const latitude = z.number().finite().min(-90).max(90);
const longitude = z.number().finite().min(-180).max(180);
const display = z.string().trim().min(1).max(500);
const coverage = z.enum(["served", "OFF_ROAD", "TOO_FAR", "OUTSIDE_PROVINCE", "ROUTING_UNAVAILABLE", "unconfirmed"]);
const ward = z.object({ code: wardCode, nameWithType: z.string().trim().min(1).max(180) });
const suggestion = z.object({ refId: deliveryPlaceReference, display, oldDisplay: display.optional() });
export const deliveryAddressReview = z.strictObject({
  refId: deliveryPlaceReference,
  proof: z.string().regex(/^\d{13}\.[a-f0-9]{64}$/u),
});
export const checkoutDeliveryPlace = z.strictObject({
  display, address: z.strictObject({
    street: z.string().trim().min(1).max(250), city: z.literal("Ho Chi Minh City"),
    ward: z.string().trim().min(1).max(100).optional(), wardCode,
  }),
});
export const checkoutDeliveryReview = checkoutDeliveryPlace.extend({ review: deliveryAddressReview });

export function checkoutDeliveryExpiresAt(delivery: z.output<typeof checkoutDeliveryReview>) {
  return Number(delivery.review.proof.split(".", 1)[0]);
}
const envelope = <T extends z.ZodType>(data: T) => z.object({ statusCode: z.literal(200), data });

export const deliveryAddressInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("wards") }),
  z.strictObject({ action: z.literal("suggest"), text: z.string().trim().min(3).max(200), wardCode: wardCode.optional() }),
  z.strictObject({ action: z.literal("place"), refId: deliveryPlaceReference, forChange: z.literal(true).optional(),
    forCheckout: z.literal(true).optional() }).refine(({ forChange, forCheckout }) => !(forChange && forCheckout)),
  z.strictObject({ action: z.literal("reverse"), latitude, longitude }).refine((point) => point.latitude !== 0 || point.longitude !== 0),
]);

const wardList = { wards: z.array(ward).max(500), attribution: display };
const suggestions = z.array(suggestion).max(10);
export const deliveryAddressResult = z.discriminatedUnion("result", [
  z.object({ result: z.literal("wards"), ...wardList }),
  z.object({ result: z.literal("suggestions"), items: suggestions }),
  z.object({ result: z.literal("coverage"), display, oldDisplay: display.optional(), coverage,
    roadDistanceKm: z.number().nonnegative().optional(), review: deliveryAddressReview.optional(),
    checkout: checkoutDeliveryReview.optional() }),
]);

const wardsReceipt = envelope(z.object({ provinceCode: z.literal("12"), ...wardList }));
const suggestionsReceipt = envelope(z.object({
  items: z.array(suggestion.extend({ provinceCode: z.literal("12") })).max(10).default([]),
}));
const coverageFields = {
  display, oldDisplay: display.optional(), provinceCode: z.string().max(20).optional(),
  inServiceArea: z.boolean().optional(), outOfAreaReason: z.string().max(40).optional(), roadDistanceKm: z.number().nonnegative().optional(),
};
const placeReceipt = envelope(z.object({ ...coverageFields, latitude, longitude,
  houseNumber: z.string().trim().max(100).optional().catch(undefined),
  street: z.string().trim().min(1).max(250).optional().catch(undefined),
  wardCode: wardCode.optional().catch(undefined),
  ward: z.string().trim().min(1).max(100).optional().catch(undefined),
}).refine((point) => point.latitude !== 0 || point.longitude !== 0));
const reverseReceipt = envelope(z.object(coverageFields));

export function readDeliveryAddressLookup(action: z.output<typeof deliveryAddressInput>["action"], payload: unknown) {
  if (action === "wards") {
    const { wards, attribution } = wardsReceipt.parse(payload).data;
    if (!wards.length || new Set(wards.map(({ code }) => code)).size !== wards.length) throw new Error("Unexpected wards");
    return { result: "wards", wards, attribution } as const;
  }
  if (action === "suggest") {
    const { items } = suggestionsReceipt.parse(payload).data;
    if (new Set(items.map(({ refId }) => refId)).size !== items.length) throw new Error("Unexpected suggestions");
    return { result: "suggestions", items: suggestions.parse(items) } as const;
  }
  const area = (action === "place" ? placeReceipt : reverseReceipt).parse(payload).data;
  const reason = coverage.exclude(["served", "unconfirmed"]).safeParse(area.outOfAreaReason).data;
  const state = area.inServiceArea ? (area.provinceCode === "12" && !area.outOfAreaReason ? "served" : "unconfirmed")
    : reason ?? "unconfirmed";
  return { result: "coverage", display: area.display, oldDisplay: area.oldDisplay, coverage: state, roadDistanceKm: area.roadDistanceKm } as const;
}

export function readReviewedDeliveryPlace(payload: unknown) {
  const { data } = placeReceipt.parse(payload);
  if (!data.inServiceArea || data.outOfAreaReason || data.provinceCode !== "12" || !data.houseNumber || !data.street || !data.wardCode) return;
  const street = `${data.houseNumber} ${data.street}`;
  if (street.length > 250) return;
  return { display: data.display, address: { street, city: "Ho Chi Minh City", ward: data.ward, wardCode: data.wardCode,
    latitude: data.latitude, longitude: data.longitude } };
}
