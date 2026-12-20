"use client";

import { useSyncExternalStore } from "react";
import { demoPreviewKinds, emptySignatureDemo, type SignatureDemo } from "@/lib/catalog/signature-demo";
import { useEngravingPreview } from "@/components/collection/use-engraving-preview";
import type { EngravingExampleKind } from "@/lib/engraving-examples";
import type { PublicRingPackage } from "@/lib/catalog/public-catalog";
import { studioSampleUrl } from "@/lib/catalog/studio-engraving";

const rings = new Map<string, SignatureDemo>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function updateSignatureDemo(ringId: string, update: (state: SignatureDemo) => SignatureDemo) {
  rings.set(ringId, update(rings.get(ringId) ?? emptySignatureDemo));
  listeners.forEach((listener) => listener());
}

export function useSignatureDemo(ringId: string, initial = emptySignatureDemo) {
  return useSyncExternalStore(subscribe, () => rings.get(ringId) ?? initial, () => initial);
}

export function useRingEngravingPreview(ringId: string, supported: readonly PublicRingPackage[], demo: boolean,
  liveKind?: EngravingExampleKind, savedStyle?: string, initial?: SignatureDemo, share = true) {
  const state = useSignatureDemo(share ? ringId : "", initial);
  const kinds = demo ? demoPreviewKinds(state, supported) : [];
  const kind = demo ? state.focus && kinds.includes(state.focus) ? state.focus : kinds[0] : liveKind;
  const sample = useEngravingPreview(kind, kind ? savedStyle ?? state.styles?.[kind] : undefined, Boolean(savedStyle));
  return {
    kind, sample,
    select: (code: string) => {
      if (share && kind && studioSampleUrl(kind, code) && (!sample.options || sample.options.some((style) => style.code === code))) {
        updateSignatureDemo(ringId, (current) => {
          const base = current === emptySignatureDemo && initial ? initial : current;
          return { ...base, styles: { ...base.styles, [kind]: code } };
        });
      }
    },
  };
}
