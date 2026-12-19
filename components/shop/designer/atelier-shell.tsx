"use client";

import Image from "next/image";
import { useRef, type ReactNode, type Ref } from "react";
import { ArrowLeft, CircleCheck, Ellipsis, PencilLine, Plus, Save, ShoppingBag, SwatchBook } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import styles from "./atelier-context.module.css";

const shell = "min-h-dvh bg-(--luminous-porcelain) text-(--luminous-ocean) [font-family:var(--luminous-sans)] [&_button]:font-inherit [&_:is(h1,h2,h3):not([data-atelier-editorial])]:[font-family:var(--luminous-sans)] [&_[data-atelier-editorial]]:[font-family:var(--luminous-emphasis)]";
const inset = "mx-auto w-full max-w-[106rem] px-4 sm:px-7 xl:px-9";
const grid = "grid min-w-0 items-start gap-5 pb-8 md:gap-6 md:grid-cols-[minmax(0,1.33fr)_minmax(19rem,1fr)]";
const control = "inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current motion-reduce:transition-none";
export const previewFrame = "relative isolate min-w-0 overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_48%_44%,color-mix(in_srgb,var(--luminous-glacier)_38%,var(--luminous-ocean))_0%,var(--luminous-ocean)_56%,var(--luminous-midnight)_100%)] text-(--luminous-porcelain)";
export const previewCanvas = "relative aspect-[4/3] min-h-60 max-h-[35rem] min-w-0";

export type AtelierHeaderActions = { status?: string; onSave?: () => void; onNew?: () => void; busy?: boolean; saveDisabled?: boolean };

function AtelierHeader({ back, cart, cartRef, count = 0, status, onSave, onNew, busy, saveDisabled }: {
  back: { href: string; label: string }; cart?: string; cartRef?: Ref<HTMLAnchorElement>; count?: number;
} & AtelierHeaderActions) {
  return <header data-studio-header className="bg-(image:--luminous-header) text-(--luminous-porcelain)">
    <div className={cn(inset, "grid min-h-15 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]")}>
      <Link href={back.href} aria-label={back.label} className={cn(control, "justify-self-start")}>
        <ArrowLeft size={17} aria-hidden /><span className="hidden sm:inline">{back.label}</span>
      </Link>
      <div className="flex min-w-0 items-center justify-center gap-2 sm:gap-4">
        <span className="flex items-center gap-2">
          <Image src="/brand/memora-symbol.webp" alt="" width={44} height={32} unoptimized
            className="h-auto w-8 brightness-0 invert sm:w-11" priority />
          <Image src="/brand/memora-wordmark.webp" alt="MEMORA" width={98} height={20} unoptimized
            className="h-auto w-17 brightness-0 invert sm:w-24" priority />
        </span>
        <span className="hidden border-l border-white/30 pl-2.5 text-sm italic [font-family:var(--luminous-emphasis)] min-[360px]:inline sm:pl-4 sm:text-lg">Studio</span>
      </div>
      <div className="flex min-w-0 items-center justify-end gap-1">
      {status && <span className="hidden text-right text-xs text-(--luminous-glacier) xl:block">{status}</span>}
      {onSave && <button type="button" disabled={busy || saveDisabled} aria-label="Save draft" onClick={onSave}
        className={cn(control, "justify-center border border-white/35 px-2.5 disabled:opacity-55")}>
        <Save size={15} className="sm:hidden" aria-hidden /><span className="hidden whitespace-nowrap sm:inline">Save draft</span>
      </button>}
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
    <div className={cn(styles.identity, "min-w-0")}>
      {(collection || source) && <p className="mb-1 text-xs font-semibold text-(--luminous-muted)">{[collection, source].filter(Boolean).join(" · ")}</p>}
      <h1 className="wrap-anywhere text-[clamp(1.35rem,2.5vw,1.875rem)] leading-tight font-bold tracking-tight">{title}
        {!!edition.length && <span className="mt-0.5 block text-[.72em] leading-tight font-medium italic tracking-normal [font-family:var(--luminous-emphasis)] sm:ml-3 sm:inline">{edition.join(" – ")}</span>}
      </h1>
      <p aria-live="polite" className={cn("text-xs text-(--luminous-muted) xl:sr-only", status && "mt-1")}>{status}</p>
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
          {rings.map((ring, index) => <DropdownMenuItem key={ring.id} className="min-h-11"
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

export function AtelierNewDesignDialog({ open, onClose, onContinue }: { open: boolean; onClose: () => void; onContinue: () => void }) {
  return <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
    <DialogContent appearance="luminous" onCloseAutoFocus={(event) => {
      event.preventDefault(); document.querySelector<HTMLElement>("[data-atelier-design-actions]")?.focus();
    }}>
      <DialogTitle>Start an original design?</DialogTitle>
      <DialogDescription>Keep this design on this device and return to it from its current page. Your new design starts with a fresh brief.</DialogDescription>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="customer-secondary" size="customer" onClick={onClose}>Stay here</Button>
        <Button type="button" variant="customer-primary" size="customer" onClick={onContinue}>Keep draft and start new</Button>
      </div>
    </DialogContent>
  </Dialog>;
}

export function AtelierPanel({ title, headingId = "studio-step-title", children, actions, hidden, mode, editorial }: {
  title: string; headingId?: string; children: ReactNode; actions?: ReactNode; hidden?: boolean; mode?: AtelierMode; editorial?: boolean;
}) {
  return <section id={mode ? `atelier-panel-${mode}` : undefined} role={mode ? "tabpanel" : undefined}
    aria-labelledby={mode ? `atelier-mode-${mode}` : headingId} hidden={hidden}
    className="min-w-0">
    <h2 id={headingId} tabIndex={-1} data-atelier-editorial={editorial || undefined}
      className={cn("px-4 pt-5 pb-4 sm:px-5", editorial ? "text-[1.75rem] font-medium leading-tight sm:text-[2.125rem]" : "text-lg font-bold tracking-tight")}>
      {title}
    </h2>
    <div className="min-w-0 flex-1 px-4 pb-5 sm:px-5">{children}</div>
    {actions}
  </section>;
}

export function AtelierShell({ back, cart, cartRef, count, header, context, children, overlays, loading, origin }: {
  back: { href: string; label: string }; cart?: string; cartRef?: Ref<HTMLAnchorElement>; count?: number; header?: AtelierHeaderActions;
  context: ReactNode; children: ReactNode; overlays?: ReactNode; loading?: boolean; origin?: "PRESET_REFINEMENT" | "CREATE_FROM_SCRATCH";
}) {
  return <main data-luminous-atelier="" data-design-origin={origin} data-catalog-loading={loading ? "studio" : undefined} className={shell}>
    <AtelierHeader back={back} cart={cart} cartRef={cartRef} count={count} {...header} />
    <div className={inset}>
      {context}
      <div className={cn(grid, "mt-4 md:mt-5")}>{children}</div>
    </div>
    {overlays}
  </main>;
}

export function AtelierLoading({ back, message = "Loading Studio…", actions }: {
  back: { href: string; label: string }; message?: string; actions?: ReactNode;
}) {
  return <AtelierShell back={back} cart="/cart" loading context={<div className="border-b border-ring-primary/15 py-5">
    <p role={actions ? "alert" : "status"} className="text-sm font-semibold">{message}</p>
    {actions ?? <Skeleton className="mt-3 h-7 w-56 max-w-full" />}
  </div>}>
    <figure className={previewFrame}><div className={previewCanvas}><ModelPreviewSkeleton /></div><div className="h-16" /></figure>
    <AtelierPanel title="Design workspace"><div aria-hidden className="grid gap-3">
      {[1, 2, 3, 4].map((slot) => <Skeleton key={slot} className="h-12 w-full rounded-lg" />)}
    </div></AtelierPanel>
  </AtelierShell>;
}
