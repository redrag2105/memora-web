"use client";

import { ChevronLeft, Sparkles, X } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useCallback, useState } from "react";
import { Dialog, DialogClose, DialogDescription, DialogPortal, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ConsultationLoading } from "./consultation-loading";
import styles from "./consultation-chat.module.css";

const ConsultationWorkspace = dynamic(() => import("./consultation-workspace").then((module) => module.ConsultationWorkspace));

function DockWorkspace({ accountEnabled, guestEnabled, view, onViewChange }: {
  accountEnabled: boolean; guestEnabled: boolean; view?: "account" | "guest";
  onViewChange: (view: "account" | "guest") => void;
}) {
  const [ready, setReady] = useState(false);
  const finishLoading = useCallback(() => setReady(true), []);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {!ready && <ConsultationLoading className="pointer-events-none absolute inset-0" />}
      <ConsultationWorkspace view={view} accountEnabled={accountEnabled} guestEnabled={guestEnabled}
        onViewChange={onViewChange} onReady={finishLoading} loadingInParent={!ready} />
    </div>
  );
}

export function ConsultationLauncher({ accountEnabled, guestEnabled }: { accountEnabled: boolean; guestEnabled: boolean }) {
  const pathname = usePathname();
  const [view, setView] = useState<"account" | "guest">();
  const browsingCollections = pathname === "/collection" || pathname.startsWith("/collection/");
  if (pathname !== "/" && !browsingCollections) return null;

  return (
    <Dialog key={pathname}>
      <DialogTrigger asChild>
        <button type="button" aria-label="Chat with AI" data-ai-chat-root=""
          className="fixed top-1/2 right-0 z-40 flex w-10 -translate-y-1/2 cursor-pointer flex-col items-center gap-2.5 rounded-l-lg border border-r-0 border-ring-accent/30 bg-ring-background px-2 py-3.5 text-ring-primary shadow-[-6px_4px_20px_rgb(10_21_25/0.14)] transition-colors hover:bg-white active:bg-ring-background-warm focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring-primary motion-reduce:transition-none sm:w-11">
          <ChevronLeft size={15} strokeWidth={1.5} aria-hidden />
          <Sparkles size={16} strokeWidth={1.5} aria-hidden />
          <span aria-hidden className="rotate-180 text-[10px] font-semibold tracking-[0.16em] whitespace-nowrap uppercase [writing-mode:vertical-rl]">Chat with AI</span>
        </button>
      </DialogTrigger>
      <DialogPortal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ring-secondary/22 data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 duration-200 motion-reduce:animate-none" />
        <DialogPrimitive.Content data-ai-chat-root="" data-lenis-prevent="" className={cn(
          styles.dock, styles.surface, "flex min-h-0 flex-col overflow-hidden rounded-[1.75rem] border border-ring-accent/30 text-ring-primary shadow-[0_24px_60px_rgb(10_21_25/0.18)] outline-none",
        )}>
          <header className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 pb-2 sm:px-5">
            <div className="min-w-0">
              <DialogTitle className="font-serif text-2xl font-medium text-ring-primary sm:text-[1.75rem]">
                Chat with <span className="text-[#795d37] italic">Memora AI</span>
              </DialogTitle>
              <DialogDescription className="sr-only">Ask about ring designs, materials or personalization.</DialogDescription>
            </div>
            <DialogClose asChild>
              <button type="button" aria-label="Close chat" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-ring-primary/15 bg-white/50 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary">
                <X size={17} strokeWidth={1.6} aria-hidden />
              </button>
            </DialogClose>
          </header>
          <DockWorkspace view={view} accountEnabled={accountEnabled} guestEnabled={guestEnabled} onViewChange={setView} />
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
