import { isProductionDeployment, readDeploymentUrl } from "../../lib/deployment-config.ts";

export function getSoundwaveStorageOrigin(env = process.env) {
  return readDeploymentUrl(env.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN, "origin", isProductionDeployment(env));
}