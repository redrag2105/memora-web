"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useRef, type ReactNode, type Ref } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { ArrowLeft, Ellipsis, Orbit, Plus, RotateCcw, ShoppingBag, ZoomIn, ZoomOut } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { buttonVariants } from "@/components/ui/button";
import { PreviewOrbitButton, PreviewZoomControls, type ZoomAction } from "@/components/ui/preview-tools";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { motionTiming, reducedMotionQuery } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { PublicRingStudioStep } from "@/components/collection/public-ring-estimate";
import { studioSelection } from "./studio-controls";
import { useStudioContentReveal } from "./use-studio-content-reveal";
import workspace from "./studio-workspace.module.css";
import { useStudioPanelScroll } from "./use-studio-panel-scroll";
import { SettingPanel } from "../studio/studio-shell";

export const studioSteps = [
  { id: "material", label: "Material", guide: "Choose the metal for your ring." },
  { id: "gemstone", label: "Gemstone", guide: "Choose which positions to set with gemstones." },
  { id: "size", label: "Ring Size", guide: "Set the size for the selected material." },
  { id: "package", label: "Personalization", guide: "Choose how you’d like to make this ring yours." },
  { id: "ready", label: "Review", guide: "Check your selections before continuing." },
] as const;

export const studioGrid = "grid min-h-0 min-w-0 grid-cols-1 min-[768px]:grid-cols-[minmax(0,1fr)_minmax(21rem,42%)] min-[768px]:max-[1119px]:[@media(min-height:560px)]:grid-rows-[auto_minmax(0,1fr)] min-[1120px]:grid-cols-[clamp(15.25rem,18vw,18rem)_minmax(0,1fr)_clamp(22rem,32vw,29rem)]";
export const studioWorkspace = "bg-[radial-gradient(ellipse_at_43%_34%,var(--color-ring-background)_8%,var(--color-ring-background-warm)_65%,#e6dace_100%)]";
export const studioViewport = "min-h-dvh min-[768px]:[@media(min-height:560px)]:h-dvh";
export const studioStage = "m-0 flex min-h-0 min-w-0 scroll-mt-3 flex-col";
export const studioCanvas = "relative h-[clamp(10.5rem,27dvh,23rem)] min-h-0 min-w-0 min-[768px]:[@media(min-height:560px)]:h-auto min-[768px]:[@media(min-height:560px)]:flex-1";

export function StudioPanelRegion({ scrollScope, stepKey, scrollRevision, restoring, children, editor, editing, actions, contentFit }: {
  scrollScope?: string; stepKey: string; scrollRevision?: string; restoring: boolean; children: ReactNode;
  editor: ReactNode; editing: boolean; actions: ReactNode; contentFit?: boolean;
}) {
  const body = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useStudioContentReveal(content, stepKey, !restoring && !editing);
  useStudioPanelScroll(body, scrollScope, `${stepKey}:${scrollRevision ?? ""}`, !editing && !restoring);

  return <SettingPanel contentFit={contentFit && !editing} aria-label="Ring settings" className={cn(workspace.panel, workspace.ivoryPanel)} data-editing={editing || undefined}>
    <div ref={body} className={workspace.panelBody} inert={editing} data-atelier-panel-body data-lenis-prevent tabIndex={0}
      role="region" aria-label="Studio settings"><div ref={content} className={workspace.panelContent}>{children}</div></div>
    <div className={workspace.editor} data-studio-panel-editor="">{editor}</div>
    <div className={workspace.panelActions} data-studio-panel-footer="" inert={editing}>{actions}</div>
  </SettingPanel>;
}
const headerLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "shrink-0 gap-1.5 px-2.5 text-[13px] no-underline sm:px-3 sm:text-sm" });
const addRing = buttonVariants({ variant: "customer-secondary", size: "customer", className: "shrink-0 px-2.5" });
const ringOptions = buttonVariants({ variant: "customer-icon", size: "customer-icon" });
const viewControls = [
  { label: "Zoom in", Icon: ZoomIn, action: "in" },
  { label: "Zoom out", Icon: ZoomOut, action: "out" },
  { label: "Reset view", Icon: RotateCcw, action: "reset" },
] as const;
const viewControlClass = buttonVariants({ variant: "customer-icon", size: "customer-icon", className: "border-customer-border/45 bg-customer-surface/65" });

export function StudioPreviewToolbar({ photo, photoToolbar, photoStatus, ready, onZoom, orbiting, orbitDisabled, onOrbit, hint, modeControl, controls, children }: {
  photo: boolean; photoToolbar: Ref<HTMLDivElement>; photoStatus?: Ref<HTMLDivElement>; ready: boolean; onZoom: (action: ZoomAction) => void;
  orbiting?: boolean; orbitDisabled?: boolean; onOrbit?: () => void; hint?: string; modeControl?: ReactNode; controls?: ReactNode; children?: ReactNode;
}) {
  return <div data-studio-preview-toolbar role="group" aria-label="Viewer controls"
    className="grid min-h-[5.5rem] min-w-0 shrink-0 content-start justify-items-center gap-1 px-2 py-2 text-(--luminous-ocean)">
    <div ref={photoToolbar} hidden={!photo} className="w-full" />
    {!photo && <>
      <div className="flex max-w-full flex-wrap items-center justify-center gap-2">
        {modeControl}
        <div className={workspace.viewerTools}>
          <PreviewZoomControls onAction={onZoom} disabled={!ready} label="3D view controls" />
          {onOrbit && <PreviewOrbitButton active={Boolean(orbiting)} disabled={!ready || Boolean(orbitDisabled)} onClick={onOrbit} />}
          {controls}
        </div>
      </div>
      {hint && <p role="status" className="max-w-full text-center text-xs">{hint}</p>}
    </>}
    {photoStatus && <div ref={photoStatus} className="w-full text-center empty:hidden" />}
    {children}
  </div>;
}

export function StudioPreviewCaption({ title, children, ready, autoRotate = false, onView, onOrbit, sectionHeading, atelier, hideControls, className, controlsClassName, controlsDescription }: {
  title: ReactNode; children?: ReactNode; ready?: boolean; autoRotate?: boolean;
  onView?: (action: (typeof viewControls)[number]["action"]) => void; onOrbit?: () => void;
  sectionHeading?: boolean;
  atelier?: boolean;
  hideControls?: boolean;
  className?: string;
  controlsClassName?: string;
  controlsDescription?: string;
}) {
  const Heading = sectionHeading ? "h2" : "h1";
  const viewButton = atelier ? cn(viewControlClass, "rounded-full border-ring-primary/15 bg-white/45 text-(--luminous-ocean) enabled:hover:bg-white aria-pressed:border-(--luminous-ocean) aria-pressed:bg-(--luminous-ocean) aria-pressed:text-white aria-pressed:enabled:hover:bg-(--luminous-ocean)") : viewControlClass;
  return <figcaption className={cn(atelier ? "flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 sm:px-4" : "shrink-0 px-4 pt-2 pb-4 text-center sm:px-6 min-[768px]:pb-7", className)}>
    {!atelier && <Heading className="mx-auto max-w-[20ch] wrap-anywhere font-serif text-[clamp(1.6rem,2.55vw,3.35rem)] leading-[1.02]">{title}</Heading>}
    {!hideControls && <div role="group" aria-label="3D view controls" aria-describedby={controlsDescription}
      className={cn(atelier ? "flex gap-1" : "mt-3 flex justify-center gap-1.5 sm:mt-4", controlsClassName)}>
      {viewControls.map(({ label, Icon, action }) => <button key={action} type="button" className={viewButton} disabled={!ready}
        title={label} aria-label={label} onClick={() => onView?.(action)}><Icon size={17} aria-hidden /></button>)}
      {onOrbit && <button type="button" className={viewButton} disabled={!ready} aria-pressed={autoRotate} title="Auto-rotate" aria-label="Auto-rotate"
        onClick={onOrbit}><Orbit size={17} aria-hidden /></button>}
    </div>}
    {children && <p role="status" className={atelier ? "max-w-48 text-xs leading-4 text-(--luminous-muted)" : "mt-2 flex min-h-16 flex-col justify-center text-xs leading-4 text-shop-muted"}>{children}</p>}
  </figcaption>;
}

export function StudioHeader({ back, cart, cartRef, count, rings, activeId, busy, showRings, save, feedback, managementDisabled, onSelect, onAdd, onRemove, loading }: {
  back: { href: string; label: string };
  cart: string;
  cartRef?: Ref<HTMLAnchorElement>;
  count: number;
  rings: { id: string; name: string; status: string; saved: boolean }[];
  activeId: string;
  busy: boolean;
  showRings: boolean;
  save?: ReactNode;
  feedback?: string;
  managementDisabled?: boolean;
  onSelect?: (id: string) => void;
  onAdd?: () => void;
  onRemove?: (id: string) => void;
  loading?: boolean;
}) {
  const openingRemoval = useRef(false);
  return <header data-studio-header className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center border-b border-ring-primary/15 px-3 sm:px-6 min-[1120px]:min-h-18">
    <Link href={back.href} aria-label={back.label} className={cn(headerLink, "justify-self-start px-2")}>
      <ArrowLeft size={17} aria-hidden /><span className="hidden min-[375px]:inline">{back.label}</span>
    </Link>
    <div className="grid justify-items-center py-2 text-center">
      <MemoraLogo showMark={false} className="[&_.font-serif]:text-2xl [&_.font-serif]:text-ring-primary" />
    </div>
    <div className={cn("flex min-w-0 items-center justify-end gap-1", showRings
      ? "contents min-[768px]:col-start-3 min-[768px]:row-start-1 min-[768px]:flex" : "col-start-3 row-start-1")}>
      {showRings && <div role="group" aria-label="Rings in Studio"
        className="col-span-3 row-start-2 flex flex-wrap items-center justify-center gap-1 border-t border-ring-primary/10 py-1 min-[768px]:flex-nowrap min-[768px]:justify-end min-[768px]:border-0 min-[768px]:py-0">
        {rings.map(({ id, name, status }, index) => <button key={id} type="button" disabled={busy}
          aria-label={loading ? `Ring 0${index + 1}` : `Ring 0${index + 1}, ${name}, ${status}`} title={loading ? undefined : `${name} · ${status}`} aria-pressed={id === activeId}
          onClick={() => onSelect?.(id)} className={cn(studioSelection, "border-transparent whitespace-nowrap aria-pressed:border-ring-primary/50 aria-pressed:bg-customer-disabled aria-pressed:font-semibold aria-pressed:text-customer-ink aria-pressed:enabled:hover:bg-customer-disabled")}>
          Ring 0{index + 1}
        </button>)}
        {(onAdd || loading) && <button type="button" disabled={loading || managementDisabled} onClick={onAdd} className={addRing}>
          <Plus size={15} aria-hidden /> Add second ring
        </button>}
        {onRemove && <DropdownMenu>
          <DropdownMenuTrigger type="button" disabled={managementDisabled} aria-label="Manage rings" title="Manage rings" className={ringOptions}><Ellipsis size={19} /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[min(18rem,calc(100vw-1.5rem))] p-2 motion-reduce:animate-none"
            onCloseAutoFocus={(event) => { if (openingRemoval.current) event.preventDefault(); openingRemoval.current = false; }}>
            <DropdownMenuLabel className="text-xs tracking-wide text-shop-muted uppercase">Manage rings</DropdownMenuLabel>
            {rings.map(({ id, name, saved }, index) => <DropdownMenuItem key={id} className="min-h-12 gap-3 border-t border-ring-primary/10 px-2 py-2"
              aria-label={`Remove Ring 0${index + 1}, ${name}`} onSelect={() => { openingRemoval.current = true; onRemove(id); }}>
              <span className="min-w-0 flex-1 wrap-anywhere">
                <span className="block text-xs font-semibold">Ring 0{index + 1}</span><span className="block">{name}</span>
                <span className="block text-xs text-shop-muted">{saved ? "Saved in cart" : "In progress"}</span>
              </span>
              <span className="shrink-0 text-customer-error">Remove</span>
            </DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>}
      <div className="col-start-3 row-start-1 flex min-w-0 items-center justify-self-end gap-1">
        <span aria-live="polite" className="sr-only text-right text-xs leading-tight text-shop-muted min-[1050px]:not-sr-only min-[1050px]:max-w-36">{feedback}</span>
        {save}
        <Link ref={cartRef} href={cart} aria-label={count ? `Cart, ${count} selected rings` : "Open cart"}
          className={cn(headerLink, "relative min-w-11 whitespace-nowrap")}>
          <ShoppingBag size={17} aria-hidden /><span className="hidden min-[900px]:inline">Cart</span>{count > 0 && <span aria-hidden>{count}</span>}
        </Link>
      </div>
    </div>
  </header>;
}

export function StudioConfiguration({ step, ringId, children, actions, loading = false }: {
  step: PublicRingStudioStep | { index: number; total: number; label: string; guide: string };
  ringId: string;
  children: ReactNode;
  actions?: ReactNode;
  loading?: boolean;
}) {
  const body = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const titleId = loading ? undefined : "studio-step-title";
  const index = typeof step === "string" ? studioSteps.findIndex(({ id }) => id === step) : step.index;
  const current = typeof step === "string" ? studioSteps[index] : step;
  const total = typeof step === "string" ? studioSteps.length : step.total;
  useGSAP(() => {
    if (body.current) body.current.scrollTop = 0;
    if (loading || !content.current || window.matchMedia(reducedMotionQuery).matches) return;
    gsap.from(content.current, { opacity: .94, duration: motionTiming.micro / 1000, ease: "power1.out", clearProps: "opacity" });
  }, { scope: body, dependencies: [current.label, ringId, loading], revertOnUpdate: true });

  return <section aria-labelledby={titleId} aria-label={loading ? current.label : undefined} className="flex min-h-0 min-w-0 flex-col border-t border-ring-primary/15 bg-white/50 min-[768px]:border-t-0 min-[768px]:border-l min-[768px]:border-ring-primary/8">
    <div className="shrink-0 px-5 pt-6 pb-4 sm:px-7 xl:px-9">
      <p className="mb-1 text-xs font-medium tracking-[.16em] text-shop-muted">STEP {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}</p>
      <h2 id={titleId} tabIndex={-1} className="scroll-mt-4 font-serif text-3xl leading-tight xl:text-4xl">{current.label}</h2>
      <p className="mt-2 text-sm leading-relaxed text-shop-muted">{current.guide}</p>
    </div>
    <div ref={body} data-lenis-prevent className="min-h-0 flex-1 px-5 pb-6 [overflow-anchor:none] sm:px-7 min-[768px]:[@media(min-height:560px)]:overflow-y-auto min-[768px]:[@media(min-height:560px)]:overscroll-contain xl:px-9">
      <div ref={content}>{children}</div>
    </div>
    {actions}
  </section>;
}
