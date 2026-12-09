"use client";

import Image from "next/image";
import { useState } from "react";
import { Gem } from "lucide-react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { storefrontTemplateCodeSchema } from "@/lib/catalog/public-catalog";
import { cn } from "@/lib/utils";

export function useCartImages(hasItems: boolean) {
  const { data } = useCatalogRequest(hasItems ? "/api/catalog/cart-images" : undefined, undefined, 0, 300_000);
  return data as Partial<Record<string, string>> | undefined;
}

export function cartImage(images: ReturnType<typeof useCartImages>, templateCode?: string) {
  const code = storefrontTemplateCodeSchema.safeParse(templateCode).data;
  return code && images?.[code];
}

export function CartThumbnail({ image, className }: { image?: string; className?: string }) {
  const [failed, setFailed] = useState<string>();
  return <div className={cn("relative grid aspect-square shrink-0 place-items-center overflow-hidden bg-ring-background-warm", className)}>
    <Gem className="size-7 text-customer-secondary/55" strokeWidth={1.25} aria-hidden />
    {image && image !== failed && <Image src={image} alt="Catalog image for this ring design" title="Catalog image"
      sizes="112px" fill className="bg-ring-background-warm object-cover" onError={() => setFailed(image)} />}
  </div>;
}

export function ringPhysicalDetails(material: string, size: number, gemstoneCount = 0) {
  return [material, `Size ${size}`, ...(gemstoneCount ? [`${gemstoneCount} gemstone${gemstoneCount === 1 ? "" : "s"}`] : [])];
}

export function RingMetadata({ physical, services }: { physical: string[]; services?: string[] }) {
  return <div className="space-y-1 text-xs leading-relaxed wrap-anywhere text-customer-muted sm:text-sm">
    <p>{physical.join(" · ")}</p>
    {Boolean(services?.length) && <p>{services?.join(" · ")}</p>}
  </div>;
}
