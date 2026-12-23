export function multiRingCheckoutEnabled() {
  return process.env.MEMORA_MULTI_RING_CHECKOUT === "true";
}
