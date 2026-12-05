import { guestCartEstimateSchema } from "@/lib/catalog/guest-cart";
import { estimatePublicRing, PublicRingEstimateError } from "@/lib/catalog/public-ring-estimate";
import {
  calculateMemoraPublicPriceEstimate,
  isMemoraPublicPriceEstimatesEnabled,
  isMemoraPublicStandardStoneEstimatesEnabled,
  MemoraPublicApiError,
  readMemoraPublicApi,
} from "@/lib/memora-public-api";
import { isGuestCartEnabled } from "@/server/guest/config";

function respond(data: unknown, status: number) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const publicEstimates = isMemoraPublicPriceEstimatesEnabled();
  if (!publicEstimates && !isGuestCartEnabled()) {
    return respond({ error: "Price estimates are unavailable." }, 404);
  }

  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return respond({ error: "Send a ring configuration as JSON." }, 415);
  }
  const input: unknown = await request.json().catch(() => null);
  if (!publicEstimates && !guestCartEstimateSchema.safeParse(input).success) {
    return respond({ error: "An estimate is unavailable for this guest cart selection." }, 422);
  }

  try {
    const estimate = await estimatePublicRing(
      input, readMemoraPublicApi, calculateMemoraPublicPriceEstimate, isMemoraPublicStandardStoneEstimatesEnabled(),
    );
    return respond(estimate, 200);
  } catch (cause) {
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
