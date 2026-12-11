"use client";

import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useDirtyOrderNavigation } from "@/components/account/orders/use-dirty-order-navigation";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { studioViewport } from "@/components/shop/designer/editorial/studio-layout";

export function PersonalizationWorkspace({ backHref, title, description, dirty, children, ringLabel, ring, onSave, studio, ringNavigation }: {
  backHref: string; title: string; description?: string; dirty?: boolean; children: ReactNode; ringLabel?: string;
  ring?: { itemNo: number; templateName: string };
  onSave?: () => Promise<boolean>;
  studio?: boolean;
  ringNavigation?: (select: (proceed: () => void) => void) => ReactNode;
}) {
  const [leave, setLeave] = useState<{ proceed: () => void; switchRing?: boolean }>();
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const allow = useDirtyOrderNavigation(Boolean(dirty), (proceed) => { setSaveFailed(false); setLeave({ proceed }); });
  useGSAP(() => {
    if (content.current && !prefersReducedMotion()) gsap.from(content.current, { opacity: 0, y: 8, duration: 0.25,
      ease: "power2.out", clearProps: "opacity,transform" });
  }, { scope: content });

  async function saveAndLeave() {
    if (!leave || !onSave || saving) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      if (await onSave()) { setLeave(undefined); allow(leave.proceed); }
      else setSaveFailed(true);
    } catch { setSaveFailed(true); }
    finally { setSaving(false); }
  }

  return <main className={studio ? `flex flex-col bg-customer-page text-customer-ink ${studioViewport}` : "min-h-dvh bg-customer-page text-customer-ink"}>
    <header className={`grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-customer-border/45 px-3 sm:px-8 ${studio ? "min-h-[4.75rem]" : "min-h-16"}`}>
      <StorefrontLink href={backHref} aria-label="Back to your order" className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" })}>
        <ArrowLeft aria-hidden /><span className="hidden min-[390px]:inline">Back</span>
      </StorefrontLink>
      <MemoraLogo showMark={false} className="[&_.font-serif]:text-2xl [&_.font-serif]:text-ring-primary" />
      {ringNavigation ? <div className="justify-self-end">{ringNavigation((proceed) => {
        if (dirty) { setSaveFailed(false); setLeave({ proceed, switchRing: true }); }
        else proceed();
      })}</div> : (ringLabel || ring) && <span className="justify-self-end text-right text-xs text-customer-muted sm:text-sm">
        {ringLabel ?? `Ring ${String(ring?.itemNo).padStart(2, "0")}`}
      </span>}
    </header>
    <div ref={content} className={studio ? "flex min-h-0 flex-1 flex-col" : "mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-9"}>
      <h1 className={studio ? "sr-only" : "font-serif text-4xl leading-none sm:text-5xl"}>{title}</h1>
      {ring && <p className="mt-2 wrap-anywhere text-sm font-medium text-customer-muted">{ring.templateName}</p>}
      {description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-customer-muted sm:text-base">{description}</p>}
      {children}
    </div>
    <AlertDialog open={Boolean(leave)} onOpenChange={(open) => { if (!open && !saving) setLeave(undefined); }}>
      <AlertDialogContent appearance="customer" className="data-open:duration-180 data-closed:duration-150 motion-reduce:animate-none">
        <AlertDialogHeader>
          <AlertDialogTitle>{leave?.switchRing ? "Switch rings?" : "Leave this workspace?"}</AlertDialogTitle>
          <AlertDialogDescription>{onSave || saving
            ? "Save your changes or leave the last saved design in your order."
            : "Leaving discards the changes in progress."}</AlertDialogDescription>
        </AlertDialogHeader>
        {saveFailed && <p role="alert" className="text-sm text-customer-error">The save could not be confirmed. Stay here to check your engraving.</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Stay here</AlertDialogCancel>
          <AlertDialogAction variant="customer-destructive" disabled={saving} onClick={() => { if (leave) allow(leave.proceed); }}>Discard changes</AlertDialogAction>
          {(onSave || saving) && <Button type="button" variant="customer-primary" size="customer" pending={saving}
            pendingLabel="Saving…" onClick={() => void saveAndLeave()}>{leave?.switchRing ? "Save and switch" : "Save and leave"}</Button>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </main>;
}
