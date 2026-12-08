import { getProductionConfigurationErrors } from "./lib/deployment-config.ts";

/**
 * Runs once when the Next.js server instance starts.
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const errors = getProductionConfigurationErrors(process.env);
  if (!errors.length) return;

  const message = `Invalid Memora web runtime configuration. ${errors.join(". ")}.\n`;
  await new Promise<void>((resolve) => process.stderr.write(message, () => resolve()));
  process.exit(1);
}
