import { getAccountConfig } from "../account/config.ts";

export function isGuestCartEnabled() {
  return process.env.MEMORA_GUEST_CART === "true" && Boolean(getAccountConfig());
}

export function isGuestConsultationEnabled() {
  return process.env.MEMORA_GUEST_CONSULTATION === "true" && Boolean(getAccountConfig());
}

export function isGuestOrdersEnabled() {
  return process.env.MEMORA_GUEST_ORDERS === "true" && Boolean(getAccountConfig());
}

export function isGuestOrderInvoiceEnabled() {
  return process.env.MEMORA_GUEST_ORDER_INVOICE === "true";
}

export function isGuestOrderPaymentsEnabled() {
  return process.env.MEMORA_GUEST_ORDER_PAYMENTS === "true";
}
