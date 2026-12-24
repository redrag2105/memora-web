"use client";

import { useSyncExternalStore } from "react";
import { demoPreviewKinds, emptySignatureDemo, type SignatureDemo } from "@/lib/catalog/signature-demo";
import { useEngravingPreview } from "@/components/collection/use-engraving-preview";
import type { EngravingExampleKind } from "@/lib/engraving-examples";
import type { PublicRingPackage } from "@/lib/catalog/public-catalog";
import { studioSampleUrl } from "@/lib/catalog/studio-engraving";

const rings = new Map<string, SignatureDemo>();
const publishedStyles = new Map<string, NonNullable<SignatureDemo["styles"]>>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function signatureDemoSnapshot(ringId: string, initial = emptySignatureDemo) {
  return rings.get(ringId) ?? initial;
}

export function updateSignatureDemo(ringId: string, update: (state: SignatureDemo) => SignatureDemo, initial = emptySignatureDemo) {
  rings.set(ringId, update(signatureDemoSnapshot(ringId, initial)));
  listeners.forEach((listener) => listener());
}

export function useSignatureDemo(ringId: string, initial = emptySignatureDemo) {
  return useSyncExternalStore(subscribe, () => signatureDemoSnapshot(ringId, initial), () => initial);
}

export function useRingEngravingPreview(ringId: string, supported: readonly PublicRingPackage[], demo: boolean,
  liveKind?: EngravingExampleKind, savedStyle?: string, initial?: SignatureDemo, share = true) {
  const state = useSignatureDemo(demo && share ? ringId : "", initial);
  const kinds = demo ? demoPreviewKinds(state, supported) : [];
  const kind = demo ? state.focus && kinds.includes(state.focus) ? state.focus : kinds[0] : liveKind;
  const publishedStyle = useSyncExternalStore(subscribe,
    () => !demo && share && kind ? publishedStyles.get(ringId)?.[kind] : undefined,
    () => undefined);
  const sample = useEngravingPreview(kind, savedStyle ?? (demo && kind ? state.styles?.[kind] : publishedStyle), Boolean(savedStyle));
  return {
    kind, sample,
    select: (code: string) => {
      if (share && kind && studioSampleUrl(kind, code) && (!sample.options || sample.options.some((style) => style.code === code))) {
        if (demo) {
          updateSignatureDemo(ringId, (state) => ({ ...state, styles: { ...state.styles, [kind]: code } }), initial);
        } else {
          publishedStyles.set(ringId, { ...publishedStyles.get(ringId), [kind]: code });
          listeners.forEach((listener) => listener());
        }
      }
    },
  };
}
