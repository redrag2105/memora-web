import { isAbsolute, relative, resolve } from "node:path";
import type { ShapeGenerationMode } from "../../lib/catalog/shape-generation.ts";

export function studioGenerationMode(env = process.env): ShapeGenerationMode {
  if (env.NODE_ENV !== "development") return "disabled";
  if (env.STUDIO_GENERATION_MODE === "meshy") return "meshy";
  return !env.STUDIO_GENERATION_MODE || env.STUDIO_GENERATION_MODE === "fixture" ? "fixture" : "disabled";
}

export function meshyDemoConfig(env = process.env) {
  const root = resolve(env.STUDIO_GENERATION_DATA_DIR || ".memora-studio-demo");
  const publicPath = relative(resolve("public"), root);
  const withinPublic = !isAbsolute(publicPath) && publicPath.split(/[\\/]/)[0] !== "..";
  const model = env.STUDIO_MESHY_MODEL?.trim() || "meshy-7.5";
  const budget = Number(env.STUDIO_MESHY_JOB_BUDGET);
  const accounts = (env.STUDIO_MESHY_ACCOUNT_IDS ?? "").split(",").map(value => value.trim()).filter(Boolean);
  return {
    root, model, accounts, key: env.MESHY_API_KEY?.trim(), budget,
    storageAllowed: !withinPublic,
    canSubmit: !withinPublic && ["meshy-7.5", "meshy-7.1", "meshy-6-lite"].includes(model) &&
      Number.isInteger(budget) && budget > 0 && budget <= 30 && accounts.length > 0,
  };
}
