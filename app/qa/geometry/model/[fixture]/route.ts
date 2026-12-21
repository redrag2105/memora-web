import { fixtureGlb } from "@/lib/design-geometry/fixture-models";

export async function GET(_request: Request, { params }: { params: Promise<{ fixture: string }> }) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const { fixture } = await params;
  if (fixture !== "band" && fixture !== "sculptural") return new Response(null, { status: 404 });
  return new Response(fixtureGlb(fixture), { headers: { "content-type": "model/gltf-binary", "cache-control": "private, no-store" } });
}
