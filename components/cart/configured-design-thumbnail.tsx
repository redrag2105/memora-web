"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Gem } from "lucide-react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { Skeleton } from "@/components/ui/skeleton";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { designCatalogUrl, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { designThumbnailScene, type DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import { generatedGlbByteLimit } from "@/lib/catalog/shape-generation";
import { cn } from "@/lib/utils";
import { useRenderedRingImage } from "./use-rendered-ring-image";

export function ConfiguredDesignThumbnail({ design, privateShape, fallbackImage, className }: {
  design?: DesignPreviewDescriptor; privateShape?: Pick<DesignThumbnailScene, "key" | "modelUrl" | "metalColor">;
  fallbackImage?: string; className?: string;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if ((!design && !privateShape) || !element.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "80px" });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [design, privateShape]);
  const [privateFrame, setPrivateFrame] = useState<{ key: string; url?: string }>();
  const modelUrl = privateShape?.modelUrl;
  const modelKey = privateShape?.key;
  useEffect(() => {
    if (!visible || !modelUrl || !modelKey) return;
    const controller = new AbortController();
    let url: string | undefined;
    void fetch(modelUrl, { signal: controller.signal, credentials: "same-origin", cache: "no-store" }).then(async (response) => {
      if (!response.ok || !response.headers.get("content-type")?.startsWith("model/gltf-binary")) throw new Error("Preview unavailable");
      const asset = await response.blob();
      if (controller.signal.aborted) return;
      if (!asset.size || asset.size > generatedGlbByteLimit) throw new Error("Preview unavailable");
      url = URL.createObjectURL(asset);
      setPrivateFrame({ key: modelKey, url });
    }).catch(() => { if (!controller.signal.aborted) setPrivateFrame({ key: modelKey }); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [visible, modelUrl, modelKey]);

  const request = useCatalogRequest(visible && design ? designCatalogUrl(design) : undefined);
  const scene = useMemo(() => {
    if (privateShape && privateFrame?.key === privateShape.key && privateFrame.url) {
      return { ...privateShape, modelUrl: privateFrame.url, gemstones: [], privateAsset: true };
    }
    const catalog = studioRingSchema.safeParse(request.data).data;
    return design && catalog ? designThumbnailScene(design, catalog) : undefined;
  }, [design, request.data, privateShape, privateFrame]);
  const { url, loading, onError } = useRenderedRingImage(scene);
  const pending = Boolean(design && !visible || privateShape && privateFrame?.key !== privateShape.key) || request.loading || loading;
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
