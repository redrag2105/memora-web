import { createMemoryArMatcher } from "../../lib/memory-ar-match.ts";

type ImageMessage = { kind: "reference" | "frame"; frame: ImageData };
const scope = self as unknown as {
  onmessage: (event: MessageEvent<ImageMessage>) => Promise<void>;
  postMessage: (message: unknown) => void;
};
let matcher: ReturnType<typeof createMemoryArMatcher> | undefined;
let invert = false;

scope.onmessage = async ({ data }) => {
  try {
    if (data.kind === "reference") {
      const opencvImport = await import("@techstark/opencv-js");
      const cv = await (opencvImport.default ?? opencvImport);
      matcher = createMemoryArMatcher(cv, data.frame);
      scope.postMessage({ kind: "ready" });
    } else if (matcher) {
      const corners = matcher.match(data.frame, invert);
      if (!corners) invert = !invert;
      scope.postMessage({ kind: "frame", corners });
    }
  } catch {
    scope.postMessage({ kind: "unavailable" });
  }
};
