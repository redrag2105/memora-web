import { activeOriginalEngravingPlacements, originalEngravingServices, selectedOriginalEngravings, type ShapeConfiguration } from "./original-shape-session.ts";
import { serviceNames } from "./signature-demo.ts";
import type { SurfaceEngraving } from "../design-geometry/surface-placements.ts";
import { localWaveformArtwork } from "../soundwave-audio.ts";

export const signatureSides = { outer: "Outer band", inner: "Inner band", side: "Side edge" } as const;

export function originalPersonalization(config: ShapeConfiguration, resolved?: readonly SurfaceEngraving[]) {
  const selected = selectedOriginalEngravings(config);
  const active = activeOriginalEngravingPlacements(config);
  const resolvedIds = resolved && new Set(resolved.map(({ id }) => id));
  const services = originalEngravingServices.map((service) => {
    const isSelected = selected?.includes(service) ?? false;
    const layouts = active.filter((mark) => mark.service === service).map((mark) => ({
      mark, protected: mark.artwork.kind === "source-preview",
      needsReview: Boolean(resolvedIds && !resolvedIds.has(mark.id)),
    }));
    const protectedSource = layouts.some((layout) => layout.protected);
    const localWaveform = layouts.some(({ mark }) => mark.artwork.ref === localWaveformArtwork);
    const needsReview = layouts.some((layout) => layout.needsReview);
    const source = !isSelected ? undefined : protectedSource ? "Protected source"
      : service === "FINGERPRINT" ? "In-store capture after deposit"
        : service === "SOUNDWAVE" ? config.soundwaveSourcePlan ? "Recording after deposit"
          : localWaveform ? "Local preview · Order audio still required" : "Recording plan pending" : undefined;
    const layout = !isSelected ? undefined : !layouts.length ? "Layout open"
      : layouts.length === 1 ? layouts[0].protected || localWaveform ? signatureSides[layouts[0].mark.side]
        : `Sample · ${signatureSides[layouts[0].mark.side]}`
        : `${layouts.length} ${protectedSource || localWaveform ? "layouts" : "sample layouts"}`;
    return { service, name: serviceNames[service], selected: isSelected, layouts, layout, source,
      protectedSource, needsReview, timingPending: source === "Recording plan pending" };
  });
  return { selected, services };
}

export type OriginalPersonalization = ReturnType<typeof originalPersonalization>;
