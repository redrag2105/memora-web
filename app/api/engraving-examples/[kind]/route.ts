import { ENGRAVING_EXAMPLE_ENDPOINTS, parseEngravingExamples } from "@/lib/engraving-examples";
import { readCachedMemoraCatalog } from "@/lib/memora-public-api";

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "soundwave" && kind !== "fingerprint") {
    return Response.json({ error: "Unknown engraving package." }, { status: 404 });
  }

  try {
    const response = await readCachedMemoraCatalog(ENGRAVING_EXAMPLE_ENDPOINTS[kind]);
    return Response.json(parseEngravingExamples(kind, response), { headers: { "Cache-Control": "public, max-age=90" } });
  } catch {
    return Response.json({ error: "Engraving examples are temporarily unavailable." }, { status: 502 });
  }
}
