"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Play, Images } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { z } from "zod";
import { memoryKitNames, memoryKitThumbnail } from "@/lib/memory-kit";
import { memoryTemplateList } from "@/lib/memory-templates";

const availability = z.object({ available: z.literal(true), options: memoryTemplateList });

export function StudioBenefitPreview({ kind }: { kind: "memory" | "ar" }) {
  const [open, setOpen] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [activeTemplates, setActiveTemplates] = useState<Set<string>>();
  const ar = kind === "ar";
  const examples = activeTemplates?.size ? Object.entries(memoryKitNames).filter(([id]) => activeTemplates.has(id)) : Object.entries(memoryKitNames);
  useEffect(() => {
    if (ar || !open) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    void fetch("/api/account/memory/templates", { credentials: "same-origin", cache: "no-store", signal })
      .then(async (response) => response.ok ? availability.safeParse(await response.json()).data : undefined)
      .then((catalog) => {
        if (!controller.signal.aborted) setActiveTemplates(catalog && new Set(catalog.options.filter(({ templateVersion }) => templateVersion === 1)
          .flatMap(({ kitTemplateId }) => kitTemplateId ? [kitTemplateId] : [])));
      }).catch(() => { /* Template examples are bundled and available to guests. */ });
    return () => controller.abort();
  }, [ar, open]);
  const Icon = ar ? Play : Images;
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (nextOpen) setVideoFailed(false);
      setOpen(nextOpen);
    }}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex min-h-9 w-fit cursor-pointer items-center gap-2 rounded-sm text-left text-sm font-semibold text-ring-primary underline decoration-ring-accent underline-offset-4 hover:decoration-ring-primary focus-visible:outline-2 focus-visible:outline-offset-2">
          <Icon className="size-4" aria-hidden /> {ar ? "Watch the WebAR demo" : "See Digital Memory examples"}
        </button>
      </DialogTrigger>
      <DialogContent data-lenis-prevent className={cn("max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl border-ring-accent/35 bg-ring-background p-6 sm:p-8",
        ar ? "sm:max-w-lg" : "sm:max-w-2xl")}>
        <DialogTitle className="font-serif text-3xl text-ring-primary">{ar ? "WebAR demo" : "Digital Memory examples"}</DialogTitle>
        <DialogDescription className="text-shop-muted">
          {ar ? "See how Memora brings a memory into view through the camera."
            : "Browse poster designs for your photos and words."}
        </DialogDescription>
        {ar ? <div className="mx-auto grid min-h-24 w-fit max-w-full place-items-center overflow-hidden rounded-xl bg-ring-primary text-white">
          {open && (videoFailed
            ? <p className="px-5 text-center text-sm" role="status">Could not load the demonstration. Reopen it to try again.</p>
            : <video controls playsInline preload="metadata" aria-label="Memora WebAR demonstration"
              src="/video/webar-demo.mp4" width={480} height={974} className="h-auto max-h-[62dvh] w-auto max-w-full object-contain"
              onError={() => setVideoFailed(true)} />)}
        </div> : <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
          {examples.map(([id, title]) => <figure key={id} className="min-w-0">
            <div className="relative aspect-3/4 overflow-hidden rounded-lg bg-ring-background-warm">
              <Image src={memoryKitThumbnail({ id, version: 1 })} alt="" fill unoptimized sizes="(max-width: 600px) 42vw, 190px" className="object-contain" />
            </div>
            <figcaption className="mt-2 font-serif text-lg leading-tight">{title}</figcaption>
            {activeTemplates && <p className="mt-1 text-xs text-customer-muted">{activeTemplates.has(id) ? "Available" : "Preview only"}</p>}
          </figure>)}
        </div>}
      </DialogContent>
    </Dialog>
  );
}
