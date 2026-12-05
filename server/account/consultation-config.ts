import { getAccountConfig } from "./config.ts";

export function getConsultationAccountConfig() {
  return process.env.MEMORA_ACCOUNT_AI_CONSULTATION === "true" ? getAccountConfig() : null;
}

export function isAccountConsultationEnabled() {
  return Boolean(getConsultationAccountConfig());
}
