"use client";

import { MessageCircleMore } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ConsultationWorkspace } from "./consultation-workspace";

export function ConsultationLauncher({ accountEnabled, guestEnabled }: { accountEnabled: boolean; guestEnabled: boolean }) {
  const pathname = usePathname();
  const [view, setView] = useState<"account" | "guest">();
  const browsingCollections = pathname === "/collection" || pathname.startsWith("/collection/");
  if (pathname !== "/" && !browsingCollections) return null;

  return (
    <Dialog key={pathname}>
      <DialogTrigger asChild>
        <button type="button" aria-label="Ring consultation" data-ai-chat-root="" title="Ring consultation"
          className="fixed top-1/2 right-0 z-40 inline-flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-l-full border border-r-0 border-ring-primary/15 bg-ring-background text-ring-primary shadow-md transition-colors hover:bg-white active:bg-ring-background-warm focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring-primary motion-reduce:transition-none">
          <MessageCircleMore size={19} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent data-ai-chat-root="" data-lenis-prevent="" className="max-h-[min(90dvh,52rem)] overflow-y-auto overscroll-contain rounded-[1.75rem] border border-ring-accent/25 bg-ring-background p-5 text-ring-primary sm:max-w-xl sm:p-7">
        <DialogTitle className="pr-8 font-serif text-3xl">Ring consultation</DialogTitle>
        <DialogDescription>Ask about ring designs, materials or personalization.</DialogDescription>
        <ConsultationWorkspace view={view} accountEnabled={accountEnabled} guestEnabled={guestEnabled} onViewChange={setView} />
      </DialogContent>
    </Dialog>
  );
}
