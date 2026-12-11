import process from "node:process";
import { getProductionConfigurationErrors } from "./lib/deployment-config.ts";

export async function validateRuntimeConfiguration() {
  const errors = getProductionConfigurationErrors(process.env);
  if (!errors.length) return;

  const message = `Invalid Memora web runtime configuration. ${errors.join(". ")}.\n`;
  await new Promise<void>((resolve) => process.stderr.write(message, () => resolve()));
  process.exit(1);
}
