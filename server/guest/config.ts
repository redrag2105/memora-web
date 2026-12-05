import { getAccountConfig } from "../account/config.ts";

export function isGuestCartEnabled() {
  return process.env.MEMORA_GUEST_CART === "true" && Boolean(getAccountConfig());
}

export function isGuestConsultationEnabled() {
  return process.env.MEMORA_GUEST_CONSULTATION === "true" && Boolean(getAccountConfig());
}
