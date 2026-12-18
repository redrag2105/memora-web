"use client";

import { Button } from "@/components/ui/button";

import { ChevronLeft, Maximize2, Minimize2, Sparkles, X } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Dialog, DialogClose, DialogDescription, DialogPortal, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ConsultationLoading } from "./consultation-loading";
import { consultationId } from "@/lib/account-consultation";
import styles from "./consultation-chat.module.css";

const ConsultationWorkspace = dynamic(() => import("./consultation-workspace").then((module) => module.ConsultationWorkspace));
const consultationDialogId = "memora-consultation-dialog";

function DockWorkspace({ accountEnabled, guestEnabled, view, onViewChange, templateId, onNavigate }: {
  accountEnabled: boolean; guestEnabled: boolean; view?: "account" | "guest";
  onViewChange: (view: "account" | "guest") => void;
  templateId?: string; onNavigate: () => void;
}) {
  const [ready, setReady] = useState(false);
  const finishLoading = useCallback(() => setReady(true), []);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div data-ready={ready} aria-hidden={ready || undefined} className={styles.dockLoading}>
        <ConsultationLoading />
      </div>
      <ConsultationWorkspace view={view} accountEnabled={accountEnabled} guestEnabled={guestEnabled}
        onViewChange={onViewChange} onReady={finishLoading} loadingInParent={!ready} templateId={templateId} onNavigate={onNavigate} />
    </div>
  );
}

export function ConsultationLauncher({ accountEnabled, guestEnabled }: { accountEnabled: boolean; guestEnabled: boolean }) {
  const pathname = usePathname();
  const [view, setView] = useState<"account" | "guest">();
  const browsingCollections = pathname === "/collection" || pathname.startsWith("/collection/");
  if (pathname !== "/" && !browsingCollections) return null;
  const product = /^\/collection\/[^/]+\/([^/]+)$/.exec(pathname)?.[1];
  const templateId = consultationId.safeParse(product).data;
  return <ConsultationDock key={pathname} accountEnabled={accountEnabled} guestEnabled={guestEnabled} view={view} setView={setView} templateId={templateId} />;
}

function ConsultationDock({ accountEnabled, guestEnabled, view, setView, templateId }: {
  accountEnabled: boolean; guestEnabled: boolean; view?: "account" | "guest"; setView: (view: "account" | "guest") => void;
  templateId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const previous = useRef<DOMRect>(undefined);
  const resize = useRef<Animation>(undefined);
  useLayoutEffect(() => {
    const element = panel.current;
    const before = previous.current;
    previous.current = undefined;
    if (!element || !before) return;
    resize.current?.cancel();
    const after = element.getBoundingClientRect();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && after.width && after.height) {
      resize.current = element.animate([
        { transformOrigin: "top left", transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width}, ${before.height / after.height})` },
        { transformOrigin: "top left", transform: "none" },
      ], { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }
  }, [expanded]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" aria-label="Chat with AI" aria-controls={consultationDialogId} data-ai-chat-root=""
          className="fixed top-1/2 right-0 z-40 flex w-10 -translate-y-1/2 cursor-pointer flex-col items-center gap-2.5 rounded-l-lg border border-r-0 border-ring-accent/30 bg-ring-background px-2 py-3.5 text-ring-primary shadow-[-6px_4px_20px_rgb(10_21_25/0.14)] transition-colors hover:bg-white active:bg-ring-background-warm focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring-primary motion-reduce:transition-none sm:w-11">
          <ChevronLeft size={15} strokeWidth={1.5} aria-hidden />
          <Sparkles size={16} strokeWidth={1.5} aria-hidden />
          <span aria-hidden className="rotate-180 text-[10px] font-semibold tracking-[0.16em] whitespace-nowrap uppercase [writing-mode:vertical-rl]">Chat with AI</span>
        </button>
      </DialogTrigger>
      <DialogPortal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ring-secondary/22 data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 duration-200 motion-reduce:animate-none" />
        <DialogPrimitive.Content id={consultationDialogId} ref={panel} data-ai-chat-root="" data-lenis-prevent="" data-expanded={expanded} className={cn(
          styles.dock, styles.surface, "flex min-h-0 flex-col overflow-hidden rounded-[1.75rem] border border-ring-accent/30 text-ring-primary shadow-[0_24px_60px_rgb(10_21_25/0.18)] outline-none",
        )}>
          <header className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 pb-2 sm:px-5">
            <div className="min-w-0">
              <DialogTitle className="font-serif text-2xl font-medium text-ring-primary sm:text-[1.75rem]">
                Chat with <span className="text-[#795d37] italic">Memora AI</span>
              </DialogTitle>
              <DialogDescription className="sr-only">Ask about ring designs, materials or personalization.</DialogDescription>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button type="button" aria-label={expanded ? "Restore chat size" : "Expand chat"} aria-pressed={expanded}
                variant="customer-icon" size="customer-icon" onClick={() => {
                  previous.current = panel.current?.getBoundingClientRect();
                  setExpanded((value) => !value);
                }}>
                {expanded ? <Minimize2 size={17} strokeWidth={1.6} aria-hidden /> : <Maximize2 size={17} strokeWidth={1.6} aria-hidden />}
              </Button>
              <DialogClose asChild>
                <Button type="button" aria-label="Close chat" variant="customer-icon" size="customer-icon">
                  <X size={17} strokeWidth={1.6} aria-hidden />
                </Button>
              </DialogClose>
            </div>
          </header>
          <DockWorkspace view={view} accountEnabled={accountEnabled} guestEnabled={guestEnabled} onViewChange={setView}
            templateId={templateId} onNavigate={() => setOpen(false)} />
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
