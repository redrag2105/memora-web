"use client";

import { useMemo } from "react";
import { useCatalogRequest } from "./use-catalog-request";
import { parseStudioEngravingStyles, studioEngravingStyle, studioSampleResponse, type StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import type { EngravingExampleKind } from "@/lib/engraving-examples";

export function useEngravingPreview(kind?: EngravingExampleKind, code?: string, requireStoredStyle = false) {
  const endpoint = kind ? `/api/engraving-examples/${kind}` : undefined;
  const styles = useCatalogRequest(endpoint ? `${endpoint}?view=styles` : undefined, undefined, 0, 120_000, undefined, true);
  const styleSet = useMemo(() => kind ? parseStudioEngravingStyles(kind, styles.data) : undefined, [kind, styles.data]);
  const storedStyleMissing = Boolean(requireStoredStyle && code && styleSet && !styleSet.options.some((style) => style.code === code));
  const chosenStyle = storedStyleMissing ? undefined : studioEngravingStyle(styleSet, code);
  const sample = useCatalogRequest(endpoint && chosenStyle ? `${endpoint}?sample=${encodeURIComponent(chosenStyle.code)}` : undefined,
    undefined, 0, 15 * 60_000);
  const svg = studioSampleResponse.safeParse(sample.data).data?.sampleSvg;
  const preview = useMemo<StudioEngravingPreview | undefined>(() => {
    if (!kind) return undefined;
    if (chosenStyle && svg) return { kind, status: "ready", artwork: { ...chosenStyle, kind, sampleSvg: svg } };
    if (styles.loading || sample.loading) return { kind, status: "loading" };
    return { kind, status: "unavailable", reason: storedStyleMissing ? "stored-style" : chosenStyle ? "sample" : "styles" };
  }, [kind, chosenStyle, svg, styles.loading, sample.loading, storedStyleMissing]);
  return { preview, options: styleSet?.options, code: chosenStyle?.code, defaultCode: styleSet?.defaultCode,
    retry: chosenStyle ? sample.refresh : styles.refresh };
}
