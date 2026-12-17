"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Gem } from "lucide-react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { Skeleton } from "@/components/ui/skeleton";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { designThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import { cn } from "@/lib/utils";
import { useRenderedRingImage } from "./use-rendered-ring-image";

export function ConfiguredDesignThumbnail({ design, fallbackImage, className }: { design?: DesignPreviewDescriptor; fallbackImage?: string; className?: string }) {
  const element = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!design || !element.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "80px" });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [design]);

  const query = design?.templateCode ? `template=${encodeURIComponent(design.templateCode)}` : design?.templateId ? `ring=${design.templateId}` : undefined;
  const request = useCatalogRequest(visible && query ? `/api/catalog/cart-images?${query}` : undefined,
    undefined, 0, 120_000);
  const scene = useMemo(() => {
    const catalog = studioRingSchema.safeParse(request.data).data;
    return design && catalog ? designThumbnailScene(design, catalog) : undefined;
  }, [design, request.data]);
  const { url, loading, onError } = useRenderedRingImage(scene);
  const pending = Boolean(design && !visible) || request.loading || loading;
  return <div ref={element} data-design-thumbnail={url ? "ready" : fallbackImage ? "catalog" : pending ? "loading" : "placeholder"}
    className={cn("relative grid aspect-square shrink-0 place-items-center overflow-hidden bg-ring-background-warm", className)}>
    {!url && (fallbackImage ? <Image src={fallbackImage} alt="Catalog ring preview" sizes="112px" fill unoptimized className="object-contain" />
      : <Gem className="size-7 text-customer-secondary/55" strokeWidth={1.25} aria-hidden />)}
    {pending && !fallbackImage && <Skeleton className="absolute inset-0 h-full w-full rounded-none" />}
    {url && <Image key={url} src={url} alt="Configured ring preview" sizes="112px" fill unoptimized
      onError={onError}
      className="bg-ring-background-warm object-contain motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200" />}
  </div>;
}
