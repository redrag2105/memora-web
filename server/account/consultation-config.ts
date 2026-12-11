import { getAccountConfig } from "./config.ts";

export function getConsultationAccountConfig() {
  return getAccountConfig();
}

export function isAccountConsultationEnabled() {
  return Boolean(getConsultationAccountConfig());
}
