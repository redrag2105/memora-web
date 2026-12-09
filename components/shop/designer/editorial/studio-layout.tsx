"use client";

import Link from "next/link";
import { useRef, type ReactNode, type Ref } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ArrowLeft, Ellipsis, Plus, ShoppingBag } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { cn } from "@/lib/utils";
import type { PublicRingStudioStep } from "@/components/collection/public-ring-estimate";

gsap.registerPlugin(useGSAP);

export const studioSteps = [
  { id: "material", label: "Material", guide: "Choose the metal for your ring." },
  { id: "gemstone", label: "Gemstone", guide: "Choose a stone or keep the original design." },
  { id: "size", label: "Ring Size", guide: "Set the size for the selected material." },
  { id: "package", label: "Personalization", guide: "Choose how you’d like to make this ring yours." },
  { id: "ready", label: "Review", guide: "Check your selections before continuing." },
] as const;

export const studioGrid = "grid min-h-0 min-w-0 grid-cols-1 min-[768px]:grid-cols-[minmax(0,1fr)_minmax(21rem,42%)] min-[768px]:max-[1119px]:[@media(min-height:560px)]:grid-rows-[auto_minmax(0,1fr)] min-[1120px]:grid-cols-[clamp(11rem,16vw,16rem)_minmax(0,1fr)_clamp(22rem,32vw,29rem)]";
export const studioViewport = "min-h-dvh min-[768px]:[@media(min-height:560px)]:h-dvh";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary";
const headerButton = cn(focus, "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 px-2.5 text-xs font-medium sm:px-3 sm:text-sm");

export function StudioHeader({ back, cart, cartRef, count, rings, activeId, busy, showRings, onSelect, onAdd, onRemove }: {
  back: { href: string; label: string };
  cart: string;
  cartRef: Ref<HTMLAnchorElement>;
  count: number;
  rings: { id: string; name: string; status: string }[];
  activeId: string;
  busy: boolean;
  showRings: boolean;
  onSelect: (id: string) => void;
  onAdd?: () => void;
  onRemove?: () => void;
}) {
  return <header data-studio-header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-ring-primary/15 px-3 sm:px-6 min-[1120px]:min-h-18">
    <Link href={back.href} aria-label={back.label} className={cn(headerButton, "justify-self-start px-0")}>
      <ArrowLeft size={17} aria-hidden /><span className="hidden min-[375px]:inline">{back.label}</span>
    </Link>
    <MemoraLogo showMark={false} className="py-4 [&_.font-serif]:text-2xl [&_.font-serif]:text-ring-primary" />
    <div className={cn("flex min-w-0 items-center justify-end gap-1", showRings
      ? "contents min-[768px]:col-start-3 min-[768px]:row-start-1 min-[768px]:flex" : "col-start-3 row-start-1")}>
      {showRings && <div role="group" aria-label="Rings in Studio"
        className="col-span-3 row-start-2 flex flex-wrap items-center justify-center gap-1 border-t border-ring-primary/10 py-1 min-[768px]:flex-nowrap min-[768px]:justify-end min-[768px]:border-0 min-[768px]:py-0">
        {rings.map(({ id, name, status }, index) => <button key={id} type="button" disabled={busy}
          aria-label={`Ring 0${index + 1}, ${name}, ${status}`} title={`${name} · ${status}`} aria-pressed={id === activeId}
          onClick={() => onSelect(id)} className={cn(headerButton, "border-b border-transparent whitespace-nowrap aria-pressed:border-ring-primary aria-pressed:font-semibold enabled:hover:bg-ring-primary/5 disabled:opacity-60")}>
          Ring 0{index + 1}
        </button>)}
        {onAdd && <button type="button" onClick={onAdd} className={cn(headerButton, "border border-ring-primary/25 whitespace-nowrap hover:bg-ring-primary/5")}>
          <Plus size={15} aria-hidden /> Add second ring
        </button>}
        {onRemove && <DropdownMenu>
          <DropdownMenuTrigger type="button" aria-label="Ring options" title="Ring options" className={cn(headerButton, "hover:bg-ring-primary/5")}><Ellipsis size={19} /></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onRemove}>Remove Ring 02 from Studio</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>}
      <Link ref={cartRef} href={cart} aria-label={count ? `Cart, ${count} selected rings` : "Open cart"}
        className={cn(headerButton, "relative col-start-3 row-start-1 justify-self-end whitespace-nowrap hover:bg-ring-primary/5")}>
        <ShoppingBag size={17} aria-hidden /><span className="hidden min-[900px]:inline">Cart</span>{count > 0 && <span aria-hidden>{count}</span>}
      </Link>
    </div>
  </header>;
}

export function StudioNavigation({ current, values, locked, busy, onSelect }: {
  current: PublicRingStudioStep;
  values: Record<PublicRingStudioStep, string>;
  locked: boolean;
  busy: boolean;
  onSelect: (id: PublicRingStudioStep) => void;
}) {
  const nav = useRef<HTMLElement>(null);
  useGSAP(() => {
    const rail = nav.current;
    const active = rail?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!rail || !active || rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollTo({ left: active.offsetLeft - (rail.clientWidth - active.offsetWidth) / 2,
      behavior: prefersReducedMotion() ? "instant" : "smooth" });
  }, { scope: nav, dependencies: [current] });

  return <nav ref={nav} aria-label="Configuration steps" className="relative col-span-full min-w-0 overflow-x-auto border-b border-ring-primary/15 min-[1120px]:col-span-1 min-[1120px]:overflow-y-auto min-[1120px]:border-r min-[1120px]:border-b-0 min-[1120px]:px-3 min-[1120px]:pt-8 xl:px-6">
    <ol className="flex w-max min-w-full min-[1120px]:w-full min-[1120px]:flex-col min-[1120px]:gap-1">
      {studioSteps.map(({ id, label }, index) => <li key={id} className="min-w-max flex-[1_0_auto] min-[1120px]:min-w-0">
        <button type="button" aria-current={id === current ? "step" : undefined}
          disabled={busy || (locked && id !== "ready")} onClick={() => onSelect(id)}
          className={cn(focus, "grid w-full grid-cols-[auto_1fr] items-start gap-x-2 border-b-2 border-transparent px-3 py-3 text-left text-shop-muted transition-colors motion-reduce:transition-none enabled:hover:bg-ring-primary/5 aria-[current=step]:border-ring-primary aria-[current=step]:text-ring-primary disabled:opacity-65 min-[1120px]:min-h-17 min-[1120px]:border-b-0 min-[1120px]:border-l-2 min-[1120px]:px-3 min-[1120px]:py-3.5")}>
          <span aria-hidden className="mt-0.5 text-[0.68rem] tabular-nums">{String(index + 1).padStart(2, "0")}</span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{label}</span>
            <span className="hidden wrap-anywhere text-xs leading-snug min-[1120px]:mt-1 min-[1120px]:block">{values[id]}</span>
          </span>
        </button>
      </li>)}
    </ol>
  </nav>;
}

export function StudioConfiguration({ step, ringId, children, actions }: {
  step: PublicRingStudioStep;
  ringId: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const index = studioSteps.findIndex(({ id }) => id === step);
  const current = studioSteps[index];
  useGSAP(() => {
    if (body.current) body.current.scrollTop = 0;
    if (!prefersReducedMotion()) {
      gsap.fromTo(content.current, { opacity: 0.45, y: 7 }, { opacity: 1, y: 0, duration: 0.22, ease: "power2.out", clearProps: "transform,opacity" });
    }
  }, { scope: body, dependencies: [step, ringId], revertOnUpdate: true });

  return <section aria-labelledby="studio-step-title" className="flex min-h-0 min-w-0 flex-col border-t border-ring-primary/15 bg-ring-background min-[768px]:border-t-0 min-[768px]:border-l">
    <div className="shrink-0 px-5 pt-6 pb-4 sm:px-7 xl:px-9">
      <p className="mb-1 text-xs font-medium tracking-[.16em] text-shop-muted">STEP {String(index + 1).padStart(2, "0")} / 05</p>
      <h2 id="studio-step-title" tabIndex={-1} className="scroll-mt-4 font-serif text-3xl leading-tight xl:text-4xl">{current.label}</h2>
      <p className="mt-2 text-sm leading-relaxed text-shop-muted">{current.guide}</p>
    </div>
    <div ref={body} data-lenis-prevent className="min-h-0 flex-1 px-5 pb-6 sm:px-7 min-[768px]:[@media(min-height:560px)]:overflow-y-auto min-[768px]:[@media(min-height:560px)]:overscroll-contain xl:px-9">
      <div ref={content}>{children}</div>
    </div>
    {actions}
  </section>;
}
