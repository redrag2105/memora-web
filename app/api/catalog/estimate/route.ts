import { estimatePublicRing, PublicRingEstimateError } from "@/lib/catalog/public-ring-estimate";
import { readGuestOrdersBody } from "@/server/guest/orders-http";
import {
  calculateMemoraPublicPriceEstimate,
  MemoraPublicApiError,
  readCachedMemoraCatalog,
} from "@/lib/memora-public-api";

function respond(data: unknown, status: number) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {

  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return respond({ error: "Send a ring configuration as JSON." }, 415);
  }
  const input = await readGuestOrdersBody(request, 20_000);

  try {
    const estimate = await estimatePublicRing(
      input, (path) => readCachedMemoraCatalog(path, request.signal),
      (path, body) => calculateMemoraPublicPriceEstimate(path, body, request.signal),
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
