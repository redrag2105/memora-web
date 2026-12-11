import type { Mesh } from "three";
import { makeStudioEngraving, type EngravingPreviewResult } from "./studio-engraving.ts";
import { bindStudioRelief } from "./studio-engraving-relief.ts";

type Prepared = Awaited<ReturnType<typeof makeStudioEngraving>>;
type EngravingResource = Extract<Prepared, { reason: undefined }>;

export function createStudioEngravingPreview(mesh: Mesh, invalidate: () => void) {
  let binding: ReturnType<typeof bindStudioRelief>;
  let current: EngravingResource | undefined;
  let request: AbortController | undefined;
  return {
    async update(prepare: (signal: AbortSignal) => Promise<Prepared>, report: (result: EngravingPreviewResult) => void) {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const reportFailure = (reason: Extract<EngravingPreviewResult, { status: "unavailable" }>["reason"]) => {
        if (!controller.signal.aborted) report({ status: "unavailable", reason, retained: Boolean(current) });
      };
      try {
        const result = await prepare(controller.signal);
        if (result.reason !== undefined) { reportFailure(result.reason); return; }
        if (controller.signal.aborted) { result.dispose(); return; }
        binding ??= bindStudioRelief(mesh);
        if (!binding) { result.dispose(); reportFailure("UNSUPPORTED_MATERIAL"); return; }
        binding.apply(result.texture, result.depthUv);
        current?.dispose();
        current = result;
        invalidate();
        report({ status: "shown" });
      } catch {
        reportFailure("TEXTURE_DECODE_FAILED");
      }
    },
    cancel() { request?.abort(); },
    clear() {
      request?.abort();
      binding?.dispose();
      current?.dispose();
      binding = current = undefined;
      invalidate();
    },
  };
}
