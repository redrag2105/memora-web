"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Gem } from "lucide-react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { Skeleton } from "@/components/ui/skeleton";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { designThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import { cn } from "@/lib/utils";

export function ConfiguredDesignThumbnail({ design, fallbackImage, className }: { design?: DesignPreviewDescriptor; fallbackImage?: string; className?: string }) {
  const element = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [result, setResult] = useState<{ key: string; url?: string }>();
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
  const sceneKey = scene?.key;
  const currentScene = useEffectEvent(() => scene);

  useEffect(() => {
    const scene = currentScene();
    if (!scene) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    let url: string | undefined;
    void import("./studio-thumbnail-renderer").then(({ renderDesignThumbnail }) => {
      if (cancelled) return;
      dispose = renderDesignThumbnail(scene, (blob) => {
        if (cancelled) return;
        url = blob ? URL.createObjectURL(blob) : undefined;
        setResult({ key: scene.key, url });
      });
    }).catch(() => {
      if (!cancelled) setResult({ key: scene.key });
    });
    return () => {
      cancelled = true;
      dispose?.();
      if (url) URL.revokeObjectURL(url);
    };
  }, [sceneKey]);

  const pending = Boolean(design && !visible) || request.loading || Boolean(sceneKey && result?.key !== sceneKey);
  const url = sceneKey && result?.key === sceneKey ? result.url : undefined;
  return <div ref={element} data-design-thumbnail={url ? "ready" : fallbackImage ? "catalog" : pending ? "loading" : "placeholder"}
    className={cn("relative grid aspect-square shrink-0 place-items-center overflow-hidden bg-ring-background-warm", className)}>
    {!url && (fallbackImage ? <Image src={fallbackImage} alt="Catalog ring preview" sizes="112px" fill unoptimized className="object-contain" />
      : <Gem className="size-7 text-customer-secondary/55" strokeWidth={1.25} aria-hidden />)}
    {pending && !fallbackImage && <Skeleton className="absolute inset-0 h-full w-full rounded-none" />}
    {url && sceneKey && <Image key={url} src={url} alt="Configured ring preview" sizes="112px" fill unoptimized
      onError={() => setResult((current) => current?.url === url ? { key: sceneKey } : current)}
      className="bg-ring-background-warm object-contain motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200" />}
  </div>;
}
