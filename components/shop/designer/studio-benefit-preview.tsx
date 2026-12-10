"use client";

import Image from "next/image";
import { useState } from "react";
import { Play, Images } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const memoryExamples = [
  { image: "/image/memory-card-01.jpg", title: "A photo to keep" },
  { image: "/image/voice-note.png", title: "A voice to remember" },
];

export function StudioBenefitPreview({ kind }: { kind: "memory" | "ar" }) {
  const [open, setOpen] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const ar = kind === "ar";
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
      <DialogContent className={cn("max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl border-ring-accent/35 bg-ring-background p-6 sm:p-8",
        ar ? "sm:max-w-lg" : "sm:max-w-2xl")}>
        <DialogTitle className="font-serif text-3xl text-ring-primary">{ar ? "WebAR demo" : "Digital Memory examples"}</DialogTitle>
        <DialogDescription className="text-shop-muted">
          {ar ? "See how Memora brings a memory into view through the camera."
            : "Explore ways to keep a personal memory with your ring."}
        </DialogDescription>
        {ar ? <div className="mx-auto grid min-h-24 w-fit max-w-full place-items-center overflow-hidden rounded-xl bg-ring-primary text-white">
          {open && (videoFailed
            ? <p className="px-5 text-center text-sm" role="status">Could not load the demonstration. Reopen it to try again.</p>
            : <video controls playsInline preload="metadata" aria-label="Memora WebAR demonstration"
              src="/video/webar-demo.mp4" width={480} height={974} className="h-auto max-h-[62dvh] w-auto max-w-full object-contain"
              onError={() => setVideoFailed(true)} />)}
        </div> : <div className="grid grid-cols-2 gap-3">
          {memoryExamples.map(({ image, title }) => <figure key={image} className="min-w-0">
            <div className="relative aspect-4/3 overflow-hidden rounded-lg bg-ring-background-warm">
              <Image src={image} alt="" fill sizes="(max-width: 600px) 42vw, 280px" className="object-cover" />
            </div>
            <figcaption className="mt-2 font-serif text-lg leading-tight">{title}</figcaption>
          </figure>)}
        </div>}
      </DialogContent>
    </Dialog>
  );
}
