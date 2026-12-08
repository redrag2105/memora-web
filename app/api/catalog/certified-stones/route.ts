import { certifiedStoneQuery, readPublicCertifiedStones } from "@/lib/catalog/public-certified-stones";
import { isMemoraPublicPriceEstimatesEnabled, MemoraPublicApiError, readMemoraPublicApi } from "@/lib/memora-public-api";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  if (!isMemoraPublicPriceEstimatesEnabled()) return respond({ error: "Certified stones are unavailable." }, 404);
  const query = new URL(request.url).searchParams;
  const input = certifiedStoneQuery.safeParse(Object.fromEntries(query));
  if (query.size !== 4 || !input.success) return respond({ error: "Choose a ring configuration." }, 400);
  try {
    const page = await readPublicCertifiedStones(input.data, readMemoraPublicApi);
    return page ? respond(page) : respond({ error: "Certified stones are unavailable for this configuration." }, 404);
  } catch (cause) {
    if (cause instanceof MemoraPublicApiError && cause.status === 404) {
      return respond({ error: "Certified stones are unavailable for this configuration." }, 404);
    }
    return respond({ error: "Certified stones are temporarily unavailable." }, 502);
  }
}
