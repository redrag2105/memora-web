/**
 * Runs once when the Next.js server instance starts.
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const apiBase = process.env.API_BASE_URL?.trim() || "(unset)";
  const resolved = (process.env.API_BASE_URL || "")
    .replace(/\/+$/, "") || "http://localhost:3000/api/v1";

  console.log("[bioring-web] API config on startup:");
  console.log(`  API_BASE_URL=${apiBase}`);
  console.log(`  resolved server base=${resolved}`);
}
