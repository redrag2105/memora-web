"use client";

import Image from "next/image";
import { ArrowLeft, ChevronRight, Layers3, LayoutGrid, ShoppingBag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { withCurrentAccountSession } from "@/lib/account-client";
import { accountCartViewSchema } from "@/lib/catalog/account-cart";
import { loadGuestCart } from "@/lib/catalog/guest-cart-client";
import { publicRingPackageNames, storefrontTemplateCodeSchema } from "@/lib/catalog/public-catalog";
import { studioCollectionsForTemplate, studioCollectionsSchema, studioRingSchema, type StudioChapter, type StudioCollection, type StudioRing } from "@/lib/catalog/studio-retail";
import { ensureGuestSession } from "@/lib/guest-session-client";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";
import { sameStudioOwner, type StudioOwner } from "./use-studio-owner";
import { cartDesignEditor } from "@/lib/catalog/cart-design";
import { seedStudioStones } from "@/lib/catalog/studio-draft";
import { ConfiguredDesignThumbnail } from "@/components/cart/configured-design-thumbnail";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";

export type StudioSavedRing = {
  draftId: string;
  templateCode?: string;
  name: string;
  material: string;
  size: string;
  packageLabel: string;
  price: number;
  gemstone?: string;
  memory?: string;
  care?: string;
  issue?: string;
  certificateIds?: string[];
  preview?: DesignPreviewDescriptor;
};
type PickerMode = "collection" | "browse" | "cart";
type Result = { mode: "collection" | "browse"; collections: StudioCollection[]; partial: boolean } |
  { mode: "cart"; rings: StudioSavedRing[] };
const rowClass = cn(pressable, "group flex min-h-14 w-full items-center gap-4 rounded-(--radius-action) border-b border-ring-primary/15 px-2 py-3 text-left transition-colors duration-150 hover:bg-ring-primary/5 motion-reduce:transition-none");
const pickerLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" });
const stoneSummary = (count: number) => count === 0 ? "Without gemstone" : count === 1 ? "1 gemstone" : `${count} gemstones`;
const stockIssue = (inStock?: boolean) => inStock === false ? "This saved ring is out of stock. Check your cart." : undefined;
const collectionMetal: Record<StudioCollection["material"], string> = {
  WG14K: "White Gold 14K", WG18K: "White Gold 18K", YG18K: "Yellow Gold 18K", RG18K: "Rose Gold 18K", PT950: "Platinum 950",
};

export async function loadSavedRings(signal: AbortSignal, owner?: StudioOwner): Promise<StudioSavedRing[]> {
  async function guest() {
    await ensureGuestSession(signal);
    const cart = await loadGuestCart(signal);
    return cart.items.map((item) => ({
      draftId: item.draftId, name: item.templateName, material: item.materialName, preview: item.preview,
      templateCode: storefrontTemplateCodeSchema.safeParse(item.templateCode).data,
      size: String(item.targetSize), packageLabel: publicRingPackageNames[item.configuration?.personalizationPackage ?? "NONE"],
      price: item.estimatedPrice,
      gemstone: item.configuration ? stoneSummary(item.configuration.gemstoneSelections.length) : undefined,
      memory: item.configuration && item.configuration.personalizationPackage !== "NONE" ? (item.configuration.memoryEnabled ? "Included" : "Declined") : undefined,
      care: item.maintenancePlan ? retailCarePlanLabel : "None",
      issue: stockIssue(item.inStock),
      certificateIds: item.configuration?.gemstoneSelections.flatMap(({ certifiedGemstoneId }) => certifiedGemstoneId ? [certifiedGemstoneId] : []),
    }));
  }
  return withCurrentAccountSession(async (session) => {
    if (owner && !sameStudioOwner(owner, session)) throw new Error("The account changed. Reopen Studio to continue.");
    if (session.state === "signed-out") return guest();
    const response = await fetch("/api/account/cart", { signal, cache: "no-store" });
    if (!response.ok) throw new Error("Cart unavailable");
    const view = accountCartViewSchema.parse(await response.json());
    return view.cart.items.map((item) => ({
      draftId: item.draftId, name: item.templateName, material: item.materialName, templateCode: item.templateCode, preview: item.preview,
      size: String(item.targetSize), packageLabel: publicRingPackageNames[item.personalizationPackage],
      price: item.estimatedPrice,
      gemstone: stoneSummary(item.gemstoneCount),
      memory: item.personalizationPackage !== "NONE" ? (item.memoryEnabled ? "Included" : "Declined") : undefined,
      care: item.hasMaintenance ? retailCarePlanLabel : "None",
      issue: stockIssue(item.inStock),
    }));
  });
}

export function verifySavedRingCertificates(ring: StudioSavedRing, signal: AbortSignal, owner?: StudioOwner) {
  if (ring.certificateIds || ring.issue) return Promise.resolve(ring);
  return withCurrentAccountSession(async (session) => {
    const scope = session.state === "signed-in" ? "account" : "guest";
    if (owner && !sameStudioOwner(owner, session)) throw new Error("The account changed. Reopen Studio to continue.");
    const response = await fetch(`/api/${scope}/cart/design?draft=${ring.draftId}`, {
      credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    });
    if (!response.ok) throw new Error("This saved ring could not be verified. Check your cart.");
    const { ring: catalog, seed } = cartDesignEditor.parse(await response.json());
    if (seed.draftId !== ring.draftId || (ring.templateCode && catalog.templateCode !== ring.templateCode) ||
        seed.targetSize !== Number(ring.size) || publicRingPackageNames[seed.personalizationPackage] !== ring.packageLabel) {
      throw new Error("This saved ring has changed. Reopen it from your cart.");
    }
    return { ...ring, templateCode: catalog.templateCode,
      certificateIds: seedStudioStones(seed).flatMap((stone) => stone.kind === "certified" ? [stone.id] : []) };
  });
}

export function PublishedRingPicker({ chapter, templateCode, excludeDraftId, owner, onClose, onPick, onPickSaved, restoreFocus }: {
  chapter?: StudioChapter;
  templateCode?: string;
  excludeDraftId?: string;
  owner?: StudioOwner;
  onClose: () => void;
  onPick: (ring: StudioRing) => void;
  onPickSaved: (ring: StudioSavedRing) => void;
  restoreFocus: () => void;
}) {
  const [mode, setMode] = useState<PickerMode>();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>();
  const [failedMode, setFailedMode] = useState<PickerMode>();
  const [picking, setPicking] = useState<string>();
  const [pickError, setPickError] = useState(false);
  const read = useRef<AbortController | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!mode) return;
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      try {
        if (mode === "cart") {
          const rings = await loadSavedRings(signal, owner);
          if (!signal.aborted) setResult({ mode, rings });
        } else if (mode) {
          const query = mode === "collection" && chapter ? `?chapter=${chapter}` : "";
          const response = await fetch(`/api/catalog/studio${query}`, { signal });
          if (!response.ok) throw new Error("Collections unavailable");
          const { collections, partial } = studioCollectionsSchema.parse(await response.json());
          const matching = mode === "collection" && !chapter && templateCode
            ? studioCollectionsForTemplate(collections, templateCode) : collections;
          if (!signal.aborted) setResult({ mode, collections: matching, partial });
        }
      } catch {
        if (!signal.aborted) setFailedMode(mode);
      }
    }
    void load();
    return () => controller.abort();
  }, [mode, chapter, templateCode, attempt, owner]);

  useEffect(() => () => read.current?.abort(), []);

  function goTo(next?: PickerMode) {
    read.current?.abort();
    read.current = null;
    setMode(next);
    setResult(undefined);
    setFailedMode(undefined);
    setPicking(undefined);
    setPickError(false);
    requestAnimationFrame(() => title.current?.focus());
  }

  async function choose(piece: StudioCollection["pieces"][number], collection: StudioCollection) {
    if (read.current) return;
    const controller = new AbortController();
    read.current = controller;
    setPicking(piece.id);
    setPickError(false);
    const query = new URLSearchParams({ ring: piece.id, chapter: collection.id, material: collection.material });
    try {
      const response = await fetch(`/api/catalog/studio?${query}`, { signal: controller.signal });
      if (!response.ok) throw new Error("Ring unavailable");
      const ring = studioRingSchema.parse(await response.json());
      if (!controller.signal.aborted && ring.templateId === piece.id &&
          ring.variants.length && ring.packages.length && ring.defaultVariantId) {
        onPick(ring);
      } else if (!controller.signal.aborted) {
        setPickError(true);
      }
    } catch {
      if (!controller.signal.aborted) setPickError(true);
    } finally {
      if (read.current === controller && !controller.signal.aborted) {
        read.current = null;
        setPicking(undefined);
      }
    }
  }

  async function chooseSaved(ring: StudioSavedRing) {
    if (read.current) return;
    const controller = new AbortController();
    read.current = controller;
    setPicking(ring.draftId);
    setPickError(false);
    try {
      const saved = await verifySavedRingCertificates(ring, AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]), owner);
      if (!controller.signal.aborted) onPickSaved(saved);
    } catch {
      if (!controller.signal.aborted) setPickError(true);
    } finally {
      if (read.current === controller && !controller.signal.aborted) {
        read.current = null;
        setPicking(undefined);
      }
    }
  }

  const choices = [
    ...(chapter || templateCode ? [{ id: "collection" as const, Icon: Layers3, name: "Same collection", detail: "Choose another piece or the same design." }] : []),
    { id: "cart" as const, Icon: ShoppingBag, name: "Choose from cart", detail: "Pair this design with a ring you have already saved." },
    { id: "browse" as const, Icon: LayoutGrid, name: "Browse collections", detail: "Pair rings from different collections." },
  ];
  const savedRings = result?.mode === "cart" ? result.rings.filter(({ draftId }) => draftId !== excludeDraftId) : [];

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[min(90dvh,46rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-none border border-ring-primary/20 bg-ring-background p-0 sm:max-w-2xl"
      onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <header className="border-b border-ring-primary/10 px-6 py-5 pr-12">
        {mode && <button type="button" onClick={() => goTo()} className={cn(pickerLink, "mb-2")}>
          <ArrowLeft size={15} aria-hidden /> Back
        </button>}
        <DialogTitle ref={title} tabIndex={-1} className="font-serif text-3xl text-ring-primary">
          {choices.find(({ id }) => id === mode)?.name ?? "Add your second ring"}
        </DialogTitle>
        <DialogDescription className="mt-1 text-sm text-shop-muted">
          {mode === "cart" ? "Your saved ring stays in your cart." : "Choose a design to pair with your first ring."}
        </DialogDescription>
      </header>
      <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-5 sm:p-6">
        {!mode && choices.map(({ id, Icon, name, detail }) => <button key={id} type="button" className={rowClass} onClick={() => goTo(id)}>
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ring-accent/12"><Icon size={20} aria-hidden /></span>
          <span className="min-w-0 flex-1"><span className="block font-serif text-xl">{name}</span><span className="text-sm text-shop-muted">{detail}</span></span>
          <ChevronRight size={18} className="shrink-0 text-ring-accent" aria-hidden />
        </button>)}
        {mode && failedMode === mode ? <p role="alert" className="text-sm text-red-800">
          {mode === "cart" ? "Your cart" : "The collection"} is temporarily unavailable.{" "}
          <button type="button" className={pickerLink} onClick={() => { setFailedMode(undefined); setAttempt(attempt + 1); }}>Try again</button>
        </p> : mode && !result && <div role="status" className="grid gap-3">
          <span className="sr-only">Loading {mode === "cart" ? "your rings" : "pieces"}…</span>
          {[1, 2, 3].map((row) => <Skeleton key={row} className="h-14 rounded-(--radius-action)" />)}
        </div>}
        {result && result.mode !== "cart" && result.partial && <p role="status" className="text-sm text-shop-muted">
          Some pieces could not be checked.{" "}
          <button type="button" className={pickerLink} onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>Try again</button>
        </p>}
        {result?.mode === "cart" && (savedRings.length ? savedRings.map((ring) =>
          <button key={ring.draftId} type="button" className={rowClass} onClick={() => void chooseSaved(ring)}
            disabled={Boolean(picking)} aria-busy={picking === ring.draftId}>
            <ConfiguredDesignThumbnail design={ring.preview} className="w-14 rounded-(--radius-action)" />
            <span className="min-w-0 flex-1"><span className="block wrap-anywhere font-serif text-xl">{ring.name}</span>
              <span className="text-sm text-shop-muted">{ring.material} · Size {ring.size} · {ring.packageLabel}</span></span>
            <ChevronRight size={18} className="shrink-0 text-ring-accent" aria-hidden />
          </button>
        ) : <p className="text-sm text-shop-muted">There are no other saved rings in your cart.</p>)}
        {result && result.mode !== "cart" && !result.collections.length && !result.partial &&
          <p className="text-sm text-shop-muted">{result.mode === "collection"
            ? "This ring has no collection available to browse." : "No collections have pieces available."}</p>}
        {result && result.mode !== "cart" && result.collections.map((collection) => <section key={collection.id} className="space-y-2">
          <h3 className="font-serif text-xl font-medium">{collection.name} · {collectionMetal[collection.material]}</h3>
          {!collection.pieces.length && <p className="text-sm text-shop-muted">No pieces are available in this collection.</p>}
          {collection.pieces.map((piece) => <button key={piece.id} type="button" disabled={Boolean(picking)} className={rowClass}
            onClick={() => void choose(piece, collection)}>
            {piece.image && <span className="relative size-14 shrink-0 overflow-hidden rounded-lg"><Image alt="" src={piece.image} fill sizes="56px" className="object-cover" /></span>}
            <span className="min-w-0 flex-1 wrap-anywhere font-serif text-lg">{piece.name}</span>
            {picking === piece.id ? <span role="status" className="text-sm text-shop-muted">Loading…</span> :
              <ChevronRight size={18} className="shrink-0 text-ring-accent" aria-hidden />}
          </button>)}
        </section>)}
        {pickError && <p role="alert" className="text-sm text-red-800">This piece could not be loaded. Try again or choose another piece.</p>}
      </div>
    </DialogContent>
  </Dialog>;
}
