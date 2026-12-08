type Environment = Readonly<Record<string, string | undefined>>;

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
const apiPath = "/api/v1";
const defaultPublicApi = "https://api.memora.style/api/v1";

export function isProductionDeployment(env: Environment = process.env) {
  return env.NODE_ENV === "production";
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
  if (!isProductionDeployment(env)) return [];

  const errors: string[] = [];
  if (!getPublicApiBaseUrl(env)) errors.push("MEMORA_PUBLIC_API_BASE_URL must be an HTTPS v1 API base");
  if (!readDeploymentUrl(env.MEMORA_ACCOUNT_API_BASE_URL, "v1", true)) {
    errors.push("MEMORA_ACCOUNT_API_BASE_URL must be an HTTPS v1 API base");
  }
  if (!readDeploymentUrl(env.MEMORA_ACCOUNT_ORIGIN, "origin", true)) {
    errors.push("MEMORA_ACCOUNT_ORIGIN must be the HTTPS web origin");
  }
  if (!/^[a-f0-9]{64}$/i.test(env.MEMORA_ACCOUNT_SESSION_SECRET?.trim() ?? "")) {
    errors.push("MEMORA_ACCOUNT_SESSION_SECRET must contain 32 random bytes encoded as hex");
  }
  if (env.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN?.trim() &&
      !readDeploymentUrl(env.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN, "origin", true)) {
    errors.push("MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN must be the HTTPS signed upload origin");
  }
  return errors;
}
