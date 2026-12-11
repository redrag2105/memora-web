import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isWebArDemoRequest, webArDemoHeaders } from "@/server/qa/webar-demo-config";

const targets = {
  soundwave: join(process.cwd(), "server/qa/webar-targets/soundwave.png"),
  fingerprint: join(process.cwd(), "server/qa/webar-targets/fingerprint.png"),
};

export async function GET(request: Request, context: { params: Promise<{ kind: string }> }) {
  const { kind } = await context.params;
  if (!isWebArDemoRequest(request.headers) || (kind !== "soundwave" && kind !== "fingerprint")) {
    return new Response(null, { status: 404, headers: webArDemoHeaders });
  }

  const search = new URL(request.url).searchParams;
  const view = search.get("view");
  if (view === "ar-status" || view === "ar-access") return Response.json({ status: "ready" }, { headers: webArDemoHeaders });
  if (view !== null && view !== "ar-target") return new Response(null, { status: 404, headers: webArDemoHeaders });

  if (view === "ar-target" && search.get("delay") === "1") {
    await delay(2200, undefined, { signal: request.signal }).catch(() => undefined);
    if (request.signal.aborted) return new Response(null, { status: 408, headers: webArDemoHeaders });
  }

  const image = await readFile(targets[kind]);
  return new Response(new Uint8Array(image), { headers: { ...webArDemoHeaders,
    "Content-Type": "image/png", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `inline; filename="memora-qa-${kind}.png"`,
  } });
}
