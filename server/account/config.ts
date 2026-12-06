import { isProductionDeployment, readDeploymentUrl } from "../../lib/deployment-config.ts";

export interface AccountConfig {
  baseUrl: string;
  secret: Buffer;
  origin?: string;
}

export function getAccountConfig(env = process.env): AccountConfig | null {
  const production = isProductionDeployment(env);
  const base = readDeploymentUrl(env.MEMORA_ACCOUNT_API_BASE_URL, "v1", production);
  const secret = env.MEMORA_ACCOUNT_SESSION_SECRET?.trim();
  const originInput = env.MEMORA_ACCOUNT_ORIGIN?.trim();
  const origin = readDeploymentUrl(originInput, "origin", production);
  if (!base || !secret || !/^[a-f0-9]{64}$/i.test(secret) ||
      ((production || originInput) && !origin)) return null;
  return {
    baseUrl: base,
    secret: Buffer.from(secret, "hex"),
    origin: origin ?? undefined,
  };
}

export function isMemoryPinSettingsEnabled() {
  return process.env.MEMORA_MEMORY_PIN_SETTINGS === "true";
}

export function isMemoryGrantManagementEnabled() {
  return process.env.MEMORA_ACCOUNT_MEMORY_GRANTS === "true";
}

export function isMemoryNotesEnabled() {
  return process.env.MEMORA_ACCOUNT_MEMORY_NOTES === "true";
}

export function isFingerprintPlacementCheckEnabled(env = process.env) {
  return env.MEMORA_ACCOUNT_FP_PLACEMENT_CHECK === "true";
}
