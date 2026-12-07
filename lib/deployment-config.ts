type Environment = Readonly<Record<string, string | undefined>>;

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
const apiPath = "/api/v1";
const defaultPublicApi = "https://api.memora.style/api/v1";

const accountFlags = [
  "MEMORA_GUEST_CART",
  "MEMORA_GUEST_ORDERS",
  "MEMORA_GUEST_ORDER_INVOICE",
  "MEMORA_GUEST_ORDER_PAYMENTS",
  "MEMORA_GUEST_FINAL_QUOTE_CONFIRMATION",
  "MEMORA_ORDER_CANCELLATION_REQUEST",
  "MEMORA_GUEST_CONSULTATION",
  "MEMORA_ACCOUNT_AI_CONSULTATION",
  "MEMORA_ACCOUNT_FINAL_QUOTE_CONFIRMATION",
  "MEMORA_ACCOUNT_PAYMENT_STATUS_STREAM",
  "MEMORA_ACCOUNT_SOUNDWAVE_UPLOAD",
  "MEMORA_ACCOUNT_FP_PLACEMENT_CHECK",
] as const;

export function isProductionDeployment(env: Environment = process.env) {
  return env.MEMORA_PRODUCTION === "true";
}

export function isMemoraPublicPriceEstimatesEnabled(env: Environment = process.env) {
  return env.MEMORA_PUBLIC_PRICE_ESTIMATES === "true";
}

export function isMemoraPublicStandardStoneEstimatesEnabled(env: Environment = process.env) {
  return isMemoraPublicPriceEstimatesEnabled(env) && env.MEMORA_PUBLIC_STANDARD_STONE_ESTIMATES === "true";
}

export function readDeploymentUrl(raw: string | undefined, kind: "v1" | "origin", production: boolean) {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    const loopback = loopbackHosts.has(url.hostname);
    if ((production && loopback) || (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
        url.username || url.password || url.search || url.hash || value.includes("?") || value.includes("#")) {
      return null;
    }
    if (kind === "origin") return url.pathname === "/" ? url.origin : null;
    return url.pathname.replace(/\/+$/, "") === apiPath ? url.origin + apiPath : null;
  } catch {
    return null;
  }
}

export function getPublicApiBaseUrl(env: Environment = process.env) {
  const production = isProductionDeployment(env);
  const configured = env.MEMORA_PUBLIC_API_BASE_URL?.trim();
  return configured || production
    ? readDeploymentUrl(configured, "v1", production)
    : defaultPublicApi;
}

export function getProductionConfigurationErrors(env: Environment) {
  if (env.MEMORA_PRODUCTION && !["true", "false"].includes(env.MEMORA_PRODUCTION)) {
    return ["MEMORA_PRODUCTION must be true or false"];
  }
  if (!isProductionDeployment(env)) return [];

  const errors: string[] = [];
  if (!getPublicApiBaseUrl(env)) errors.push("MEMORA_PUBLIC_API_BASE_URL must be an HTTPS v1 API base");
  for (const flag of [...accountFlags, "MEMORA_PUBLIC_PRICE_ESTIMATES", "MEMORA_PUBLIC_STANDARD_STONE_ESTIMATES"]) {
    if (env[flag] && !["true", "false"].includes(env[flag])) errors.push(`${flag} must be true or false`);
  }

  const accountRequested = accountFlags.some((key) => env[key] === "true") ||
    ["MEMORA_ACCOUNT_API_BASE_URL", "MEMORA_ACCOUNT_ORIGIN", "MEMORA_ACCOUNT_SESSION_SECRET"].some((key) => env[key]?.trim());
  if (accountRequested) {
    if (!readDeploymentUrl(env.MEMORA_ACCOUNT_API_BASE_URL, "v1", true)) {
      errors.push("MEMORA_ACCOUNT_API_BASE_URL must be an HTTPS v1 API base");
    }
    if (!readDeploymentUrl(env.MEMORA_ACCOUNT_ORIGIN, "origin", true)) {
      errors.push("MEMORA_ACCOUNT_ORIGIN must be the HTTPS web origin");
    }
    if (!/^[a-f0-9]{64}$/i.test(env.MEMORA_ACCOUNT_SESSION_SECRET?.trim() ?? "")) {
      errors.push("MEMORA_ACCOUNT_SESSION_SECRET must contain 32 random bytes encoded as hex");
    }
  }
  if (env.MEMORA_ACCOUNT_SOUNDWAVE_UPLOAD === "true" &&
      !readDeploymentUrl(env.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN, "origin", true)) {
    errors.push("MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN must be the HTTPS signed upload origin");
  }
  if (env.MEMORA_PUBLIC_STANDARD_STONE_ESTIMATES === "true" && env.MEMORA_PUBLIC_PRICE_ESTIMATES !== "true") {
    errors.push("MEMORA_PUBLIC_STANDARD_STONE_ESTIMATES requires MEMORA_PUBLIC_PRICE_ESTIMATES=true");
  }
  return errors;
}
