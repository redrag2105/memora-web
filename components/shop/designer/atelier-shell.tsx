"use client";

import Image from "next/image";
import { useId, useRef, type ReactNode, type Ref } from "react";
import { ArrowLeft, CircleAlert, CircleCheck, Ellipsis, PencilLine, Plus, Save, ShoppingBag, SwatchBook } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import ivory from "./ivory-atelier.module.css";
import { cn } from "@/lib/utils";
import styles from "./atelier-context.module.css";
import workspace from "./editorial/studio-workspace.module.css";
import { studioPanelTitle } from "./editorial/studio-controls";
import type { StudioDraftState } from "./editorial/studio-save";

const shell = "min-h-dvh bg-(--luminous-porcelain) text-(--luminous-ocean) [font-family:var(--luminous-sans)] [&_button]:font-inherit [&_:is(h1,h2,h3):not([data-atelier-editorial])]:[font-family:var(--luminous-sans)] [&_[data-atelier-editorial]]:[font-family:var(--luminous-emphasis)]";
const inset = "mx-auto w-full max-w-[106rem] px-4 sm:px-7 xl:px-9";
const control = "inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current motion-reduce:transition-none";
export const previewFrame = `relative isolate min-w-0 overflow-hidden rounded-2xl ${ivory.exhibition}`;

const draftLabels: Partial<Record<StudioDraftState, string>> = {
  unsaved: "Unsaved changes", saving: "Saving…", failed: "Draft save failed",
};

export type AtelierHeaderActions = { status?: string; draftState?: StudioDraftState; onSave?: () => void; onNew?: () => void; busy?: boolean; saveDisabled?: boolean };

export function AtelierHeader({ back, cart, cartRef, count = 0, status, draftState, onSave, onNew, busy, saveDisabled }: {
  back: { href: string; label: string }; cart?: string; cartRef?: Ref<HTMLAnchorElement>; count?: number;
} & AtelierHeaderActions) {
  const statusId = useId();
  const statusText = status ?? (draftState && draftLabels[draftState]);
  const SaveIcon = draftState === "failed" ? CircleAlert : Save;
  return <header data-studio-header className="bg-(image:--luminous-header) text-(--luminous-porcelain)">
    <div className={cn(inset, "grid min-h-15 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]")}>
      <Link href={back.href} aria-label={back.label} className={cn(control, "justify-self-start")}>
        <ArrowLeft size={17} aria-hidden /><span className="hidden sm:inline">{back.label}</span>
      </Link>
      <div className={cn(styles.brand, "flex min-w-0 items-center justify-center gap-2 md:gap-4")}>
        <span className="flex min-w-0 items-center gap-1 md:gap-2">
          <Image src="/brand/memora-symbol.webp" alt="" width={44} height={32} unoptimized
            className="h-auto w-7 min-w-0 brightness-0 invert md:w-11" priority />
          <Image src="/brand/memora-wordmark.webp" alt="MEMORA" width={98} height={20} unoptimized
            className="h-auto w-17 min-w-0 brightness-0 invert md:w-24" priority />
        </span>
        <span className={cn(styles.brandLabel, "shrink-0 border-l border-white/30 pl-2.5 text-sm italic [font-family:var(--luminous-emphasis)] md:pl-4 md:text-lg")}>Studio</span>
      </div>
      <div className="flex min-w-0 items-center justify-end gap-1">
      <span id={statusId} role="status" title={statusText} className={cn("sr-only text-right text-xs leading-4 text-(--luminous-glacier)",
        (onSave || statusText) && "xl:not-sr-only xl:grid xl:h-8 xl:w-32 xl:shrink-0 xl:items-center xl:overflow-hidden")}>
        <span className="line-clamp-2 wrap-anywhere">{statusText}</span>
      </span>
      {onSave && <Button type="button" variant="sculptural-inverse" size="customer" data-atelier-save-draft disabled={busy || saveDisabled}
        aria-label="Save draft" aria-describedby={statusText ? statusId : undefined} pending={draftState === "saving"} pendingLabel={<span className="hidden md:inline">Saving…</span>}
        onClick={onSave} className="min-w-11 border-white/35 px-2.5 disabled:opacity-55">
        <SaveIcon size={15} className="md:hidden" aria-hidden /><span className="hidden whitespace-nowrap md:inline">Save draft</span>
      </Button>}
      {cart && <Link href={cart} ref={cartRef} aria-label={count ? `Cart, ${count} selected rings` : "Open cart"}
        className={cn(control, "justify-self-end")}>
        <ShoppingBag size={18} aria-hidden />
        {count > 0 && <span aria-hidden className="grid min-w-5 place-items-center rounded-full bg-(--luminous-solid-gold) px-1 text-xs font-bold text-(--luminous-ocean)">{count}</span>}
      </Link>}
      {onNew && <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" data-atelier-design-actions aria-label="Design actions" disabled={busy} className={control}><Ellipsis size={19} aria-hidden /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end"><DropdownMenuItem className="min-h-11" onSelect={onNew}>
          <Plus size={15} aria-hidden /> Start an original design
        </DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>}
      </div>
    </div>
  </header>;
}

type Ring = { id: string; name: string; status: string; saved: boolean };
export type AtelierMode = "configure" | "customize";

export function AtelierContext({ name, collection, source, status, tools, rings = [], activeId, disabled, onSwitch, onAdd, onRemove }: {
  name: string; collection?: string; source?: string; status?: string; rings?: Ring[]; activeId?: string;
  tools?: ReactNode;
  disabled?: boolean; onSwitch?: (id: string) => void; onAdd?: () => void; onRemove?: (id: string) => void;
}) {
  const [title, ...edition] = name.split(/\s+[-–—]\s+/);
  const removing = useRef(false);
  return <div data-atelier-context className={cn(styles.context, "border-b border-(--luminous-ocean)/13 py-3 sm:py-4")}>
    <div className="min-w-0">
      {(collection || source) && <p className="mb-1 text-xs font-semibold text-(--luminous-muted)">{[collection, source].filter(Boolean).join(" · ")}</p>}
      <h1 title={name} data-atelier-editorial className={cn(workspace.sceneTitle, "font-medium italic")}>{title}
        {!!edition.length && <span className="mt-0.5 block text-[.72em] leading-tight font-medium italic tracking-normal [font-family:var(--luminous-emphasis)] sm:ml-3 sm:inline">{edition.join(" – ")}</span>}
      </h1>
      {status && <p aria-hidden className="mt-1 text-xs text-(--luminous-muted) xl:hidden">{status}</p>}
    </div>
    {tools && <div className={cn(styles.tools, "w-fit min-w-0")}>{tools}</div>}
    {(rings.length > 1 || onAdd) && <div role="group" aria-label="Rings in Studio" className={cn(styles.rings, "flex min-w-0 flex-wrap items-center gap-1")}>
      {rings.length > 1 && rings.map((ring, index) => <Button key={ring.id} type="button" variant="customer-secondary" size="customer"
        disabled={disabled} aria-pressed={ring.id === activeId} aria-label={`Ring ${index + 1}, ${ring.name}, ${ring.status}`}
        className="max-w-full gap-1.5 px-3 aria-pressed:border-(--luminous-ocean) aria-pressed:bg-(--luminous-glacier)"
        onClick={() => onSwitch?.(ring.id)}>{ring.saved && <CircleCheck size={14} aria-hidden />} Ring {index + 1}</Button>)}
      {onAdd && <Button type="button" variant="sculptural-utility" size="customer" disabled={disabled} onClick={onAdd} className="gap-2 px-1 pr-3" data-atelier-add-ring="">
        <ActionMedallion icon={Plus} tone="soft" className="size-8" /> Add second ring
      </Button>}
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

export function AtelierWorkspaceTabs({ mode, onMode }: { mode: AtelierMode; onMode: (mode: AtelierMode) => void }) {
  return <div role="tablist" aria-label="Design workspace" className="relative isolate grid max-w-full grid-cols-2 rounded-full bg-ring-primary/8 p-1">
      <span aria-hidden className={cn("pointer-events-none absolute inset-y-1 left-1 -z-10 w-[calc(50%-0.25rem)] rounded-full bg-(--luminous-ocean) transition-transform duration-200 ease-(--luminous-ease) motion-reduce:transition-none",
        mode === "customize" && "translate-x-full")} />
      {(["configure", "customize"] as const).map((value) => {
        const Icon = value === "customize" ? PencilLine : SwatchBook;
        return <button key={value} type="button" role="tab" id={`atelier-mode-${value}`} aria-controls={`atelier-panel-${value}`}
          aria-selected={mode === value} tabIndex={mode === value ? 0 : -1} onClick={() => onMode(value)}
          onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const target = event.key === "Home" ? "configure" : event.key === "End" ? "customize" : value === "configure" ? "customize" : "configure";
            document.getElementById(`atelier-mode-${target}`)?.focus();
            onMode(target);
          }}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors hover:bg-ring-primary/7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary aria-selected:text-white motion-reduce:transition-none sm:px-4">
          <Icon size={16} className={mode === value && value === "customize" ? "text-(--luminous-solid-gold)" : undefined} aria-hidden />
          {value === "configure" ? "Configure" : "Customize"}
        </button>;
      })}
  </div>;
}

export function AtelierNewDesignDialog({ open, onClose, onContinue }: { open: boolean; onClose: () => void; onContinue: () => boolean }) {
  return <StandardConfirmation atelierMotion open={open} onOpenChange={(next) => { if (!next) onClose(); }}
    title="Start an original design?"
    description="Keep this design on this device and return to it from its current page. Your new design starts with a fresh brief."
    cancelLabel="Stay here" confirmLabel="Keep draft and start new" onConfirm={onContinue}
    failureMessage="This device could not save your current draft. You can keep working here."
    onCloseAutoFocus={(event) => {
      event.preventDefault(); document.querySelector<HTMLElement>("[data-atelier-design-actions]")?.focus();
    }} />;
}

export function AtelierPanel({ title, headingId = "studio-step-title", children, actions, hidden, mode, editorial, quietHeading }: {
  title: string; headingId?: string; children: ReactNode; actions?: ReactNode; hidden?: boolean; mode?: AtelierMode; editorial?: boolean; quietHeading?: boolean;
}) {
  return <section id={mode ? `atelier-panel-${mode}` : undefined} role={mode ? "tabpanel" : undefined}
    aria-labelledby={mode ? `atelier-mode-${mode}` : headingId} hidden={hidden}
    className="min-w-0">
    <h2 id={headingId} tabIndex={-1} data-atelier-editorial={editorial || undefined}
      className={quietHeading ? "sr-only" : cn("px-[var(--studio-panel-inset,1.25rem)] pt-5 pb-4", editorial ? studioPanelTitle : "text-lg font-bold tracking-tight")}>
      {title}
    </h2>
    <div className={cn("min-w-0 px-[var(--studio-panel-inset,1.25rem)] pb-5", quietHeading && "pt-5")}>{children}</div>
    {actions}
  </section>;
}

export function AtelierShell({ back, cart, cartRef, count, header, context, stage, ruler, children, overlays, loading, origin }: {
  back: { href: string; label: string }; cart?: string; cartRef?: Ref<HTMLAnchorElement>; count?: number; header?: AtelierHeaderActions;
  context: ReactNode; stage: ReactNode; ruler: ReactNode; children: ReactNode; overlays?: ReactNode; loading?: boolean;
  origin?: "PRESET_REFINEMENT" | "CREATE_FROM_SCRATCH";
}) {
  return <main data-luminous-atelier="" data-design-origin={origin} data-catalog-loading={loading ? "studio" : undefined}
    className={cn(shell, "flex flex-col [&>header]:shrink-0", workspace.viewport, workspace.scene)}>
    <AtelierHeader back={back} cart={cart} cartRef={cartRef} count={count} {...header} />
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

export function AtelierLoading({ back, message = "Loading Studio…", actions }: {
  back: { href: string; label: string }; message?: string; actions?: ReactNode;
}) {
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
