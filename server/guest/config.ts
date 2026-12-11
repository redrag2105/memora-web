import { getAccountConfig } from "../account/config.ts";

export function isGuestCartEnabled() {
  return Boolean(getAccountConfig());
}

export function isGuestConsultationEnabled() {
  return Boolean(getAccountConfig());
}

export function isGuestOrdersEnabled() {
  return Boolean(getAccountConfig());
}
