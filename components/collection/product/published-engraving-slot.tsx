"use client";

import Image from "next/image";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { studioSampleResponse, studioSampleUrl } from "@/lib/catalog/studio-engraving";
import type { PublicRingPackage } from "@/lib/catalog/public-catalog";

type SignaturePackage = Exclude<PublicRingPackage, "NONE">;
const signatures = {
  FINGERPRINT: { kind: "fingerprint", image: "/showcase/atelier/mark-fingerprint.webp" },
  SOUNDWAVE: { kind: "soundwave", image: "/showcase/atelier/mark-soundwave.webp" },
} as const;

const sampleFallbackShape = {
  CIRCLE: "aspect-square rounded-full! object-cover!",
  HEART: "aspect-square object-cover! [clip-path:polygon(50%_100%,9%_60%,0_36%,5%_14%,26%_3%,43%_12%,50%_22%,57%_12%,74%_3%,95%_14%,100%_36%,91%_60%)]",
  SQUARE: "aspect-square rounded-xl! object-cover!",
} as const;

function publicSignatureSamplePath(kind: (typeof signatures)[SignaturePackage]["kind"], code: string) {
  return studioSampleUrl(kind, code) ? `/api/engraving-examples/${kind}?sample=${encodeURIComponent(code)}` : undefined;
}

export function SignatureSampleArtwork({ service, code, className, sampleSvg, resolveStyle = true, officialOnly }: {
  service: SignaturePackage; code?: string; className?: string; sampleSvg?: string; resolveStyle?: boolean; officialOnly?: boolean;
}) {
  const { kind, image } = signatures[service];
  const samplePath = resolveStyle && !sampleSvg && code ? publicSignatureSamplePath(kind, code) : undefined;
  const sample = useCatalogRequest(samplePath, undefined, 0, 15 * 60_000);
  const svg = sampleSvg ?? studioSampleResponse.safeParse(sample.data).data?.sampleSvg;
  if (officialOnly && !svg) return null;
  const shape = !svg && kind === "fingerprint" && code && Object.hasOwn(sampleFallbackShape, code)
    ? sampleFallbackShape[code as keyof typeof sampleFallbackShape] : "";
  return <Image unoptimized src={svg ? `data:image/svg+xml,${encodeURIComponent(svg)}` : image} alt="" width={240} height={96}
    className={`${className ?? ""} ${shape}`} />;
}
