import { readDeploymentUrl } from "../../lib/deployment-config.ts";

type Environment = Readonly<Record<string, string | undefined>>;

export function isWebArDemoPath(path: string) {
  return path === "/demo/webar" || path.startsWith("/demo/webar/");
}

export function isWebArDemoRequest(headers: Headers, env: Environment = process.env) {
  if (env.MEMORA_DEPLOYMENT_TIER !== "qa" || env.MEMORA_WEBAR_DEMO !== "1") return false;
  const config = readDeploymentUrl(env.MEMORA_WEBAR_QA_ORIGIN, "origin", true);
  return config !== null && headers.get("host") === new URL(config).host && headers.get("x-forwarded-proto") === "https";
}

export const webArDemoHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(self), microphone=()",
};
