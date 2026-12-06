import { isProductionDeployment } from "../lib/deployment-config.ts";
import type { StorefrontMode } from "../lib/storefront-mode.ts";
import { getAccountConfig, isFingerprintPlacementCheckEnabled } from "./account/config.ts";

export function getStorefrontMode(env = process.env): StorefrontMode {
  const accountEnabled = Boolean(getAccountConfig(env));
  return {
    production: isProductionDeployment(env),
    accountEnabled,
    guestCartEnabled: accountEnabled && env.MEMORA_GUEST_CART === "true",
    placementCheckEnabled: accountEnabled && isFingerprintPlacementCheckEnabled(env),
  };
}
