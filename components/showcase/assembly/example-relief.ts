import { engravingTextureSize as size, textureFromReliefPixels } from "@/components/3d/studio-engraving-relief";

// Only the fixed illustrations use this path. Studio and catalog uploads
// always go through the full placement, UV coverage and artwork checks.
type Example = "fingerprint" | "soundwave" | "always";
const examples = new Map<Example, Promise<ArrayBuffer>>();

export async function exampleRelief(kind: Example, signal: AbortSignal) {
  let pending = examples.get(kind);
  if (!pending) {
    pending = fetch("/showcase/assembly/" + kind + ".relief").then(async response => {
      if (!response.ok || !response.body) throw new Error("Illustration unavailable");
      const bytes = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      if (bytes.byteLength !== 12 + 4 * size * size) throw new Error("Invalid illustration");
      return bytes;
    });
    examples.set(kind, pending);
    void pending.catch(() => examples.delete(kind));
  }
  const data = await pending;
  signal.throwIfAborted();
  const [width, height, depthUv] = new Float32Array(data, 0, 3);
  const texture = textureFromReliefPixels(new Uint8Array(data, 12), size, size);
  return { reason: undefined, texture, depthUv, footprint: { width, height }, dispose: () => texture.dispose() };
}
