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

export function isFingerprintPlacementCheckEnabled(env = process.env) {
  return env.MEMORA_ACCOUNT_FP_PLACEMENT_CHECK === "true";
}
