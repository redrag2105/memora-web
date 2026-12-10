import { ENGRAVING_EXAMPLE_ENDPOINTS, parseEngravingExamples, parseEngravingStyleList } from "@/lib/engraving-examples";
import { studioSampleLimit, studioSampleUrl } from "@/lib/catalog/studio-engraving";
import { readCachedMemoraCatalog } from "@/lib/memora-public-api";

async function readStudioSample(url: string) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(8_000), next: { revalidate: 3600 } });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("image/svg+xml") || !response.body) throw new Error("Sample unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let sampleSvg = "";
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > studioSampleLimit) { await reader.cancel(); throw new Error("Sample too large"); }
    sampleSvg += decoder.decode(value, { stream: true });
  }
  return { sampleSvg: sampleSvg + decoder.decode() };
}

export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "soundwave" && kind !== "fingerprint") {
    return Response.json({ error: "Unknown engraving package." }, { status: 404 });
  }

  try {
    const query = new URL(request.url).searchParams;
    const sample = query.get("sample");
    if (sample !== null) {
      const url = studioSampleUrl(kind, sample);
      if (!url) return Response.json({ error: "Unknown engraving sample." }, { status: 404 });
      return Response.json(await readStudioSample(url), { headers: { "Cache-Control": "public, max-age=900" } });
    }
    const response = await readCachedMemoraCatalog(ENGRAVING_EXAMPLE_ENDPOINTS[kind]);
    const examples = query.get("view") === "styles" ? parseEngravingStyleList(kind, response) : parseEngravingExamples(kind, response);
    return Response.json(examples, { headers: { "Cache-Control": "public, max-age=90" } });
  } catch {
    return Response.json({ error: "Engraving examples are temporarily unavailable." }, { status: 502 });
  }
}
