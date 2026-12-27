"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Gem } from "lucide-react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { Skeleton } from "@/components/ui/skeleton";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { designCatalogUrl, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { designThumbnailScene, type DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import { generatedGlbByteLimit } from "@/lib/catalog/shape-generation";
import { cn } from "@/lib/utils";
import { useRenderedRingImage } from "./use-rendered-ring-image";

export type DesignThumbnailFrame = { url?: string; pending: boolean };

const privateDownloads = new Set<() => void>();
let activeDownloads = 0;

function processPrivateDownloads() {
  while (activeDownloads < 2 && privateDownloads.size) {
    const next = privateDownloads.values().next().value!;
    privateDownloads.delete(next);
    next();
  }
}

export function ConfiguredDesignThumbnail({ design, privateShape, fallbackImage, className, priority, onFrame }: {
  design?: DesignPreviewDescriptor; privateShape?: Pick<DesignThumbnailScene, "key" | "modelUrl" | "metalColor">;
  fallbackImage?: string; className?: string; priority?: boolean; onFrame?: (frame: DesignThumbnailFrame) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [requested, setRequested] = useState(Boolean(priority));
  if (priority && !requested) setRequested(true);
  useEffect(() => {
    if (requested || (!design && !privateShape) || !element.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setRequested(true); observer.disconnect(); }
    }, { rootMargin: "80px" });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [design, privateShape, requested]);
  const [privateFrame, setPrivateFrame] = useState<{ key: string; url?: string }>();
  const modelUrl = privateShape?.modelUrl;
  const modelKey = privateShape?.key;
  useEffect(() => {
    if (!requested || !modelUrl || !modelKey) return;
    const controller = new AbortController();
    let url: string | undefined;
    const download = () => {
      activeDownloads++;
      void fetch(modelUrl, { signal: controller.signal, credentials: "same-origin", cache: "no-store" }).then(async (response) => {
        if (!response.ok || !response.headers.get("content-type")?.startsWith("model/gltf-binary")) throw new Error("Preview unavailable");
        const asset = await response.blob();
        if (controller.signal.aborted) return;
        if (!asset.size || asset.size > generatedGlbByteLimit) throw new Error("Preview unavailable");
        url = URL.createObjectURL(asset);
        setPrivateFrame({ key: modelKey, url });
      }).catch(() => { if (!controller.signal.aborted) setPrivateFrame({ key: modelKey }); }).finally(() => {
        activeDownloads--;
        processPrivateDownloads();
      });
    };
    privateDownloads.add(download);
    processPrivateDownloads();
    return () => {
      privateDownloads.delete(download);
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [requested, modelUrl, modelKey]);

  const request = useCatalogRequest(requested && design ? designCatalogUrl(design) : undefined);
  const scene = useMemo(() => {
    if (privateShape && privateFrame?.key === privateShape.key && privateFrame.url) {
      return { ...privateShape, modelUrl: privateFrame.url, gemstones: [], privateAsset: true };
    }
    const catalog = studioRingSchema.safeParse(request.data).data;
    return design && catalog ? designThumbnailScene(design, catalog) : undefined;
  }, [design, request.data, privateShape, privateFrame]);
  const { url, loading, onError } = useRenderedRingImage(scene);
  const pending = Boolean(design && !requested || privateShape && privateFrame?.key !== privateShape.key) || request.loading || loading;
  const reportFrame = useEffectEvent((frame: DesignThumbnailFrame) => onFrame?.(frame));
  useEffect(() => { reportFrame({ url, pending }); }, [url, pending]);
  return <div ref={element} data-design-thumbnail={url ? "ready" : fallbackImage ? "catalog" : pending ? "loading" : "placeholder"}
    className={cn("relative grid aspect-square shrink-0 place-items-center overflow-hidden bg-ring-background-warm", className)}>
    {!url && (fallbackImage ? <Image src={fallbackImage} alt="Catalog ring preview" sizes="112px" fill unoptimized className="object-contain" />
      : <><Gem className="size-7 text-customer-secondary/55" strokeWidth={1.25} aria-hidden />
        {!pending && <span className="sr-only">Design image unavailable</span>}</>)}
    {pending && !fallbackImage && <Skeleton className="absolute inset-0 h-full w-full rounded-none" />}
    {url && <Image key={url} src={url} alt={privateShape ? "Selected ring shape preview" : "Configured ring preview"} sizes="112px" fill unoptimized
      onError={onError}
      className="bg-ring-background-warm object-contain motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200" />}
  </div>;
}
