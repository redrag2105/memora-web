/**
 * Runs once when the Next.js server instance starts.
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { validateRuntimeConfiguration } = await import("./instrumentation.node");
    await validateRuntimeConfiguration();
  }
}
