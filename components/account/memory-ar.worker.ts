import { createMemoryArMatcher } from "../../lib/memory-ar-match.ts";
import openCv from "@techstark/opencv-js";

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
      // Await the package's runtime directly. Dynamic import can assimilate its thenable as a module namespace.
      const cv = await openCv;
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
