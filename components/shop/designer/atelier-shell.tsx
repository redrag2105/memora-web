"use client";

import { myDesignsPath } from "@/lib/my-designs-location";
import { StudioSoundSwitch } from "@/components/shop/designer/studio/studio-sound";

import Image from "next/image";
import { useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from "react";
import { ArrowLeft, CircleAlert, CircleCheck, Ellipsis, FolderOpen, Plus, RotateCcw, Save } from "lucide-react";
import { ShoppingBagBadge } from "@/components/ui/shopping-bag-badge";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { originalStudioSteps } from "@/lib/catalog/original-shape-session";
import { StudioProgress } from "./editorial/studio-navigation";
import ivory from "./ivory-atelier.module.css";
import { cn } from "@/lib/utils";
import { StudioTheme } from "@/lib/ui/studio-theme";
import styles from "./atelier-context.module.css";
import workspace from "./editorial/studio-workspace.module.css";
import { studioPanelTitle } from "./editorial/studio-controls";
import { RingStage, RingWorkbenchLayout, SettingPanel, StudioPanelHeading, StudioScene, StudioShell, StudioThemeToggle } from "./studio/studio-shell";
import type { StudioDraftState } from "./editorial/studio-save";

const shell = "min-h-dvh bg-(--luminous-porcelain) text-(--luminous-ocean) [font-family:var(--luminous-sans)] [&_button]:font-inherit [&_:is(h1,h2,h3):not([data-atelier-editorial])]:[font-family:var(--luminous-sans)] [&_[data-atelier-editorial]]:[font-family:var(--luminous-emphasis)]";
const inset = "mx-auto w-full max-w-[106rem] px-4 sm:px-7 xl:px-9";
const control = "inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current motion-reduce:transition-none";
export const previewFrame = `relative isolate min-w-0 overflow-hidden rounded-2xl ${ivory.exhibition}`;

const draftLabels: Partial<Record<StudioDraftState, string>> = {
  saving: "Saving…", failed: "Save failed · Retry", saved: "Saved on device",
};

function observeNetwork(refresh: () => void) {
  window.addEventListener("online", refresh);
  window.addEventListener("offline", refresh);
  return () => {
    window.removeEventListener("online", refresh);
    window.removeEventListener("offline", refresh);
  };
}

export type AtelierHeaderActions = { status?: string; draftState?: StudioDraftState; onSave?: () => void; onNew?: () => void;
  onNewPreset?: () => void; busy?: boolean; saveDisabled?: boolean; onRestore?: () => boolean | Promise<boolean> };

export function AtelierHeader({ back, cart, cartRef, status, draftState, onSave, onRestore, onNew, onNewPreset, busy, saveDisabled, designTitle, loading }: {
  back: { href: string; label: string }; cart?: string; cartRef?: Ref<HTMLAnchorElement>; designTitle?: ReactNode; loading?: boolean;
} & AtelierHeaderActions) {
  const statusId = useId();
  const [restoreOpen, setRestoreOpen] = useState(false);
  const saveButton = useRef<HTMLButtonElement>(null);
  const canSave = Boolean(onSave);
  useEffect(() => {
    if (!canSave) return;
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
          !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (event.repeat || document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], dialog[open]')) return;
      saveButton.current?.click();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [canSave]);
  const studio = useContext(StudioTheme);
  const iconBack = Boolean(studio || designTitle);
  const offline = useSyncExternalStore(observeNetwork, () => !navigator.onLine, () => false);
  const message = status ?? (draftState && draftLabels[draftState]);
  const statusText = offline && canSave && draftState !== "failed" ? ["Offline", message].filter(Boolean).join(" · ") : message;
  const SaveIcon = draftState === "failed" ? CircleAlert : Save;
  const backLink = <Link href={back.href} aria-label={back.label}
    className={cn(control, "shrink-0 justify-self-start", iconBack && "min-w-11 justify-center")}>
    <ArrowLeft size={18} aria-hidden />{!iconBack && <span className="hidden sm:inline">{back.label}</span>}
  </Link>;
  return <header data-studio-header className="bg-(image:--luminous-header) text-(--luminous-porcelain)">
    <div data-studio-header-inner data-design-titled={Boolean(designTitle) || undefined} className={cn(inset, "grid min-h-15 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]")}>
      <div data-studio-header-navigation className="flex min-w-0 items-center gap-1">
        {!studio && backLink}
        {designTitle}
      </div>
      <div data-studio-brand className={cn(styles.brand, "flex min-w-0 items-center justify-center gap-2 md:gap-4")}>
        {studio && backLink}
        <span className="flex min-w-0 items-center gap-1 md:gap-2">
          <Image src="/brand/memora-symbol.webp" alt="" width={44} height={32} unoptimized
            className="h-auto w-7 min-w-0 brightness-0 invert md:w-11" priority />
          <Image src="/brand/memora-wordmark.webp" alt="MEMORA" width={98} height={20} unoptimized
            className="h-auto w-17 min-w-0 brightness-0 invert md:w-24" priority />
        </span>
        <span className={cn(styles.brandLabel, "shrink-0 border-l border-white/30 pl-2.5 text-sm italic [font-family:var(--luminous-emphasis)] md:pl-4 md:text-lg")}>Studio</span>
      </div>
      <div className="flex min-w-0 items-center justify-end gap-1">
      {(onSave || statusText) && <span id={statusId} role="status" title={statusText} className={cn("sr-only text-right text-xs leading-4 text-(--luminous-glacier)",
        (onSave || statusText) && "xl:not-sr-only xl:grid xl:h-8 xl:w-32 xl:shrink-0 xl:items-center xl:overflow-hidden")}>
        <span className="line-clamp-2 wrap-anywhere">{statusText}</span>
      </span>}
      {onSave && <Button ref={saveButton} aria-keyshortcuts="Control+s Meta+s" type="button" variant="sculptural-inverse" size="customer" data-atelier-save-draft disabled={busy || saveDisabled}
        aria-label="Save draft" title={saveDisabled ? statusText ?? "Make a change to save a draft" : "Save a draft on this device"} aria-describedby={statusText ? statusId : undefined} pending={draftState === "saving"} pendingLabel={<span className="hidden md:inline">Saving…</span>}
        onClick={onSave} className="min-w-11 border-white/35 px-2.5 disabled:opacity-55">
        <SaveIcon size={15} className="md:hidden" aria-hidden /><span className="hidden whitespace-nowrap md:inline">Save draft</span>
      </Button>}
      {cart && <Link href={cart} ref={cartRef} className={cn(control, "relative justify-self-end")}>
        <ShoppingBagBadge />
      </Link>}
      {!loading && <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" data-atelier-design-actions aria-label="Design actions" className={control}><Ellipsis size={19} aria-hidden /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild className="min-h-11">
            <Link href={myDesignsPath}><FolderOpen size={15} aria-hidden /> My Designs</Link>
          </DropdownMenuItem>
          {onRestore && <DropdownMenuItem className="min-h-11" disabled={busy} onSelect={() => setRestoreOpen(true)}>
            <RotateCcw size={15} aria-hidden /> Restore last saved draft
          </DropdownMenuItem>}
          {onNew && <DropdownMenuItem className="min-h-11" disabled={busy} onSelect={onNew}>
            <Plus size={15} aria-hidden /> Start an original design
          </DropdownMenuItem>}
          {onNewPreset && <DropdownMenuItem className="min-h-11" disabled={busy} onSelect={onNewPreset}>
            <Plus size={15} aria-hidden /> Start a separate preset design
          </DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>}
      <StandardConfirmation atelierMotion destructive open={restoreOpen} onOpenChange={setRestoreOpen}
        title="Restore the last saved draft?" description="This replaces your changes in this tab with the version saved on this device. Your shopping bag stays unchanged."
        cancelLabel="Keep editing" confirmLabel="Restore draft" onConfirm={() => onRestore?.() ?? false}
        failureMessage="Couldn’t restore this version. Your changes are still here. Check My Designs for the latest draft." />
      {studio && (loading ? <span aria-hidden className="size-11 shrink-0" /> : <StudioSoundSwitch />)}
      <StudioThemeToggle />
      </div>
    </div>
  </header>;
}

type Ring = { id: string; name: string; status: string; saved: boolean };
export type AtelierMode = "configure" | "customize";

export function AtelierContext({ name, collection, source, status, tools, rings = [], activeId, disabled, onSwitch, onRemove }: {
  name: string; collection?: string; source?: string; status?: string; rings?: Ring[]; activeId?: string;
  tools?: ReactNode;
  disabled?: boolean; onSwitch?: (id: string) => void; onRemove?: (id: string) => void;
}) {
  const [title, ...edition] = name.split(/\s+[-–—]\s+/);
  const removing = useRef(false);
  const architectural = useContext(StudioTheme);
  if (architectural && !status && !tools && rings.length <= 1) return null;
  return <div data-atelier-context className={cn(styles.context, "border-b border-(--luminous-ocean)/13 py-3 sm:py-4")}>
    <div className="min-w-0">
      {!architectural && (collection || source) && <p className="mb-1 text-xs font-semibold text-(--luminous-muted)">{[collection, source].filter(Boolean).join(" · ")}</p>}
      {!architectural && <h1 title={name} data-atelier-editorial className={cn(workspace.sceneTitle, "font-medium italic")}>{title}
        {!!edition.length && <span className="mt-0.5 block text-[.72em] leading-tight font-medium italic tracking-normal [font-family:var(--luminous-emphasis)] sm:ml-3 sm:inline">{edition.join(" – ")}</span>}
      </h1>}
      {status && <p aria-hidden className="mt-1 text-xs text-(--luminous-muted) xl:hidden">{status}</p>}
    </div>
    {tools && <div className={cn(styles.tools, "w-fit min-w-0")}>{tools}</div>}
    {rings.length > 1 && <div role="group" aria-label="Rings in Studio" className={cn(styles.rings, "flex min-w-0 flex-wrap items-center gap-1")}>
      {rings.length > 1 && rings.map((ring, index) => <Button key={ring.id} type="button" variant="customer-secondary" size="customer"
        disabled={disabled} aria-pressed={ring.id === activeId} aria-label={`Ring ${index + 1}, ${ring.name}, ${ring.status}`}
        className="max-w-full gap-1.5 px-3 aria-pressed:border-(--luminous-ocean) aria-pressed:bg-(--luminous-glacier)"
        onClick={() => onSwitch?.(ring.id)}>{ring.saved && <CircleCheck size={14} aria-hidden />} Ring {index + 1}</Button>)}
      {onRemove && <DropdownMenu>
        <DropdownMenuTrigger asChild><Button type="button" variant="customer-icon" size="customer-icon" disabled={disabled}
          aria-label="Manage rings"><Ellipsis size={18} aria-hidden /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" onCloseAutoFocus={(event) => { if (removing.current) event.preventDefault(); removing.current = false; }}>
          {rings.map((ring, index) => <DropdownMenuItem key={ring.id} className="min-h-11 max-w-[min(22rem,calc(100vw-2rem))] wrap-anywhere"
            onSelect={() => { removing.current = true; onRemove(ring.id); }}>Remove Ring {index + 1} · {ring.name}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>}
    </div>}
  </div>;
}

export function AtelierNewDesignDialog({ open, onClose, onContinue, preset }: { open: boolean; onClose: () => void; onContinue: () => boolean; preset?: boolean }) {
  return <StandardConfirmation atelierMotion open={open} onOpenChange={(next) => { if (!next) onClose(); }}
    title={preset ? "Start a separate preset design?" : "Start an original design?"}
    description={preset ? "Save this draft on this device before opening a separate design from the same preset."
      : "Save this draft on this device before starting a new brief."}
    cancelLabel="Stay here" confirmLabel="Save draft and start new" onConfirm={onContinue}
    failureMessage="This device could not save your current draft. You can keep working here."
    onCloseAutoFocus={(event) => {
      event.preventDefault(); document.querySelector<HTMLElement>("[data-atelier-design-actions]")?.focus();
    }} />;
}

export function AtelierPanel({ title, headingId = "studio-step-title", children, actions, hidden, editorial, quietHeading, eyebrow }: {
  title: string; headingId?: string; children: ReactNode; actions?: ReactNode; hidden?: boolean; editorial?: boolean; quietHeading?: boolean;
  eyebrow?: string;
}) {
  const architectural = useContext(StudioTheme);
  return <section aria-labelledby={headingId} hidden={hidden} className="min-w-0">
    {architectural && editorial && !quietHeading
      ? <div className="pb-4"><StudioPanelHeading compact accentLastWord id={headingId} eyebrow={eyebrow}>{title}</StudioPanelHeading></div>
      : <h2 id={headingId} tabIndex={-1} data-atelier-editorial={editorial || undefined}
      className={quietHeading ? "sr-only" : cn("px-[var(--studio-panel-inset,1.25rem)] pt-5 pb-4", editorial ? studioPanelTitle : "text-lg font-bold tracking-tight")}>
      {title}
    </h2>}
    <div className={cn("min-w-0 px-[var(--studio-panel-inset,1.25rem)] pb-5", quietHeading && "pt-5")}>{children}</div>
    {actions}
  </section>;
}

export function AtelierShell({ back, cart, cartRef, header, context, stage, ruler, children, overlays, loading, origin, designStep, chapters, designTitle }: {
  back: { href: string; label: string }; cart?: string; cartRef?: Ref<HTMLAnchorElement>; header?: AtelierHeaderActions;
  context: ReactNode; stage: ReactNode; ruler: ReactNode; children: ReactNode; overlays?: ReactNode; loading?: boolean;
  origin?: "PRESET_REFINEMENT" | "CREATE_FROM_SCRATCH";
  designStep?: string;
  chapters?: boolean;
  designTitle?: string;
}) {
  const headerContent = <AtelierHeader back={back} cart={cart} cartRef={cartRef} {...header}
    designTitle={designTitle && <h1 data-studio-design-name title={designTitle}>{designTitle}</h1>} />;
  if (chapters) return <StudioShell data-luminous-atelier="" data-design-origin={origin} data-design-step={designStep}
    header={headerContent} progress={ruler}>
    <StudioScene scene="workbench">
      <RingWorkbenchLayout aria-label="Preset design workbench">
        <RingStage as="div" className={workspace.stageColumn}>{context}{stage}</RingStage>
        {children}
      </RingWorkbenchLayout>
    </StudioScene>
    {overlays}
  </StudioShell>;

  return <main data-luminous-atelier="" data-design-origin={origin} data-design-step={designStep} data-catalog-loading={loading ? "studio" : undefined}
    className={cn(shell, "flex flex-col [&>header]:shrink-0", workspace.viewport, workspace.scene)}>
    {headerContent}
    <div className={workspace.architecture}>
    <div className={workspace.frame} data-studio-layout="preset">
      {ruler}
      <div className={workspace.stageColumn}>{context}{stage}</div>
      {children}
    </div>
    </div>
    {overlays}
  </main>;
}

export function AtelierLoading({ back, message = "Loading Studio…", actions, editing }: {
  back: { href: string; label: string }; message?: string; actions?: ReactNode; editing?: boolean;
}) {
  if (!editing) return <StudioShell data-luminous-atelier="" data-catalog-loading={actions ? undefined : "studio"}
    header={<AtelierHeader back={back} cart="/cart" loading designTitle={<Skeleton className="h-5 w-[min(23vw,14rem)]" />} />}
    progress={<StudioProgress architectural chapters variant="workbench" steps={originalStudioSteps} />}>
    <StudioScene scene="workbench">
      <RingWorkbenchLayout>
        <RingStage aria-hidden>
          {!actions && <div className="relative min-h-[32svh] flex-1"><ModelPreviewSkeleton /></div>}
          {!actions && <Skeleton tone="inverse" className="mx-auto h-11 w-52 max-w-full rounded-full" />}
        </RingStage>
        <SettingPanel>
          <div data-atelier-panel-body className="grid gap-5 overflow-auto py-4">
            <p role={actions ? "alert" : "status"} className="text-sm font-semibold">{message}</p>
            {actions || <>
              <Skeleton className="h-12 w-4/5" />
              <Skeleton className="h-5 w-2/3" />
              {[1, 2, 3].map((row) => <Skeleton key={row} className="h-12 rounded-lg" />)}
              <Skeleton className="mt-4 h-12 w-1/2 justify-self-end rounded-full" />
            </>}
          </div>
        </SettingPanel>
      </RingWorkbenchLayout>
    </StudioScene>
  </StudioShell>;
  return <AtelierShell back={back} cart="/cart" loading
    ruler={<div aria-hidden data-studio-ruler-placeholder="" className="grid grid-cols-5 gap-1 min-[1120px]:grid-cols-1 min-[1120px]:gap-3">
      {[1, 2, 3, 4, 5].map((slot) => <Skeleton key={slot} className="h-11 rounded-lg bg-ring-primary/8 min-[1120px]:h-14" />)}
    </div>}
    context={<div className="border-b border-ring-primary/15 py-3">
      <p role={actions ? "alert" : "status"} className="text-sm font-semibold">{message}</p>
      {actions ?? <Skeleton className="mt-2 h-7 w-56 max-w-full bg-ring-primary/10" />}
    </div>}
    stage={<figure aria-hidden className={cn(workspace.stageFigure, "m-0 flex min-w-0 flex-col")}>
      <div className={cn(workspace.stageCanvas, "relative min-w-0")}><ModelPreviewSkeleton /></div>
    </figure>}>
    <div className={cn(workspace.panel, workspace.ivoryPanel)}>
      <div aria-hidden className="grid gap-3 p-[var(--studio-panel-inset)]">
        <Skeleton className="h-8 w-36 max-w-full bg-ring-primary/10" />
        {[1, 2, 3, 4].map((slot) => <Skeleton key={slot} className="h-12 w-full rounded-lg bg-ring-primary/8" />)}
      </div>
    </div>
  </AtelierShell>;
}
