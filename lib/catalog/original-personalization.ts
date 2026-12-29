import { activeOriginalEngravingPlacements, originalEngravingServices, originalEngravingText, selectedOriginalEngravings, type ShapeConfiguration } from "./original-shape-session.ts";
import { inspectOriginalEngravingText, serviceNames } from "./signature-demo.ts";
import type { SurfaceEngraving } from "../design-geometry/surface-placements.ts";
import { localWaveformArtwork } from "../soundwave-audio.ts";

export const signatureSides = { outer: "Outer band", inner: "Inner band", side: "Side edge" } as const;

function hasInvalidText(config: ShapeConfiguration, mark: SurfaceEngraving) {
  if (mark.service !== "TEXT" || mark.artwork.kind !== "sample") return false;
  const font = mark.fontId ?? "serif";
  if (font !== "serif" && font !== "sans") return true;
  const text = originalEngravingText(config, mark.layoutRevision) ?? mark.previewText ?? "";
  return inspectOriginalEngravingText(text, mark.side === "inner" ? "inside" : "shoulder", font).state !== "valid";
}

export function originalPersonalization(config: ShapeConfiguration, resolved?: readonly SurfaceEngraving[], audioInTab?: Readonly<Record<string, unknown>>) {
  const selected = selectedOriginalEngravings(config);
  const active = activeOriginalEngravingPlacements(config);
  const resolvedIds = resolved && new Set(resolved.map(({ id }) => id));
  const services = originalEngravingServices.map((service) => {
    const isSelected = selected?.includes(service) ?? false;
    const layouts = active.filter((mark) => mark.service === service).map((mark) => ({
      mark, protected: mark.artwork.kind === "source-preview",
      needsReview: Boolean(resolvedIds && !resolvedIds.has(mark.id)) || hasInvalidText(config, mark),
    }));
    const protectedSource = layouts.some((layout) => layout.protected);
    const localWaveform = layouts.some(({ mark }) => mark.artwork.ref === localWaveformArtwork);
    const needsReview = layouts.some((layout) => layout.needsReview);
    const audioExpired = localWaveform && audioInTab && layouts.some(({ mark }) =>
      mark.artwork.ref === localWaveformArtwork && !audioInTab[mark.layoutRevision]);
    const timingPending = isSelected && service === "SOUNDWAVE" && !protectedSource && !config.soundwaveSourcePlan && !localWaveform;
    const source = !isSelected ? undefined : protectedSource ? "Protected source"
      : service === "FINGERPRINT" ? "Store capture after first deposit"
        : service === "SOUNDWAVE" ? audioExpired ? "Local preview expired · Edit layout"
          : config.soundwaveSourcePlan ? "Sample waveform · Preview only"
            : localWaveform ? "Local waveform prepared · Order audio required" : "Recording plan pending" : undefined;
    const layout = !isSelected ? undefined : !layouts.length ? "Layout open"
      : layouts.length === 1 ? layouts[0].protected || localWaveform ? signatureSides[layouts[0].mark.side]
        : `Sample · ${signatureSides[layouts[0].mark.side]}`
        : `${layouts.length} ${protectedSource || localWaveform ? "layouts" : "sample layouts"}`;
    return { service, name: serviceNames[service], selected: isSelected, layouts, layout, source,
      protectedSource, needsReview, timingPending };
  });
  return { selected, services };
}

export type OriginalPersonalization = ReturnType<typeof originalPersonalization>;
