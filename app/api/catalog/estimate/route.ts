import { estimatePublicRing, PublicRingEstimateError } from "@/lib/catalog/public-ring-estimate";
import { readGuestOrdersBody } from "@/server/guest/orders-http";
import {
  calculateMemoraPublicPriceEstimate,
  MemoraPublicApiError,
  readCachedMemoraCatalog,
} from "@/lib/memora-public-api";

export async function POST(request: Request) {
  const suppliedTrace = request.headers.get("X-Memora-Quote-Trace");
  const trace = process.env.NODE_ENV === "development"
    ? suppliedTrace && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(suppliedTrace) ? suppliedTrace : crypto.randomUUID()
    : undefined;
  const started = performance.now();
  const stages: string[] = [];
  const measure = (stage: string, elapsed: number) => {
    if (trace) stages.push(`${stage};dur=${elapsed.toFixed(1)}`);
  };
  async function timed<T>(stage: string, work: () => Promise<T>) {
    if (!trace) return work();
    const start = performance.now();
    try { return await work(); } finally { measure(stage, performance.now() - start); }
  }
  function respond(data: unknown, status: number) {
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (trace) {
      measure("estimate", performance.now() - started);
      headers.set("X-Memora-Quote-Trace", trace);
      headers.set("Server-Timing", stages.join(", "));
    }
    return Response.json(data, { status, headers });
  }

  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return respond({ error: "Send a ring configuration as JSON." }, 415);
  }
  const input = await timed("read-body", () => readGuestOrdersBody(request, 20_000));

  try {
    const estimate = await estimatePublicRing(
      input, (path) => timed(path.endsWith("/configuration-options") ? "configuration-options" :
        path.startsWith("/catalog/resize-policies") ? "resize-policies" : "template", () => readCachedMemoraCatalog(path, request.signal)),
      (path, body) => timed(path === "/pricing/estimates" ? "pricing" : "validate-configuration",
        () => calculateMemoraPublicPriceEstimate(path, body, request.signal)), { measure: trace ? measure : undefined, overlapReads: true },
    );
    return respond(estimate, 200);
  } catch (cause) {
    if ((cause instanceof DOMException && cause.name === "TimeoutError") ||
        (cause instanceof MemoraPublicApiError && cause.status === 504)) {
      return respond({ error: "Checking the price took too long. Try the estimate again in a moment." }, 504);
    }
    if (cause instanceof MemoraPublicApiError && cause.code === "plan-unpriced") {
      return respond({ code: cause.code, error: "There is no current price for the 3-year polishing plan." }, 422);
    }
    if (cause instanceof PublicRingEstimateError && cause.status === 400) {
      return respond({ error: "Choose a valid material, size and personalization package." }, 400);
    }
    if ((cause instanceof PublicRingEstimateError && cause.status === 422) ||
        (cause instanceof MemoraPublicApiError && [404, 422].includes(cause.status))) {
      return respond({ error: "A price estimate isn't available for this selection. Choose another option." }, 422);
    }
    return respond({ error: "Price estimates are temporarily unavailable. Please try again." }, 502);
  }
}
