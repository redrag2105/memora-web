"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { StudioModelLoading } from "@/components/shop-3d/studio-model-loading";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { CartDesignSeed } from "@/lib/catalog/cart-design";
import { PublicRingEstimate, type PublicRingStudioStep, type StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { studioCartHref, type StudioRing } from "@/lib/catalog/studio-retail";
import { inferMetalOption, metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { formatVND } from "@/lib/formatters";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import type { RingStudioConfig } from "@/components/shop-3d/ring-studio-config";
import { pressable, RING_MOTION_DEFAULT } from "./constants";
import { ComponentsMenu } from "./components-menu";
import { DesignerBottomPanel } from "./designer-bottom-panel";
import { DesignerHeader } from "./designer-header";
import { DesignerStage } from "./designer-stage";
import { DraftRingSwitcher } from "./draft-ring-switcher";
import { PublishedRingPicker, type StudioSavedRing } from "./published-ring-picker";
import { addStudioCartRings, flyToStudioCart, prepareStudioCheckout, type StudioCartReceipt } from "./studio-cart-add";
import { useDesignerPanelMotion, useDesignerReveal } from "./use-designer-motion";

const steps: { id: PublicRingStudioStep; label: string }[] = [
  { id: "material", label: "Material" },
  { id: "gemstone", label: "Gemstone" },
  { id: "size", label: "Ring Size" },
  { id: "package", label: "Personalization" },
  { id: "ready", label: "All Set" },
];
type RingItem = { id: string } & ({ ring: StudioRing; saved?: never } | { saved: StudioSavedRing; ring?: never });

function PreviewUnavailable({ saved }: { saved?: boolean }) {
  return <p role="status" className="absolute top-[43%] left-1/2 w-max max-w-[85%] -translate-x-1/2 rounded-full bg-ring-background/95 px-4 py-2 text-center text-sm">
    {saved ? "This ring is configured in your cart." : "The 3D preview is temporarily unavailable."}
  </p>;
}

export function PublishedRingDesigner({ initialRing, collectionHref, edit }: {
  initialRing: StudioRing; collectionHref: string; edit?: { scope: "guest" | "account"; seed: CartDesignSeed };
}) {
  const [items, setItems] = useState<RingItem[]>([{ id: "first", ring: initialRing }]);
  const [activeId, setActiveId] = useState("first");
  const [progress, setProgress] = useState<Record<string, StudioRingProgress & { displayEstimate?: number }>>({});
  const [receipts, setReceipts] = useState<Record<string, StudioCartReceipt>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [panelOpen, setPanelOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [buyPrompt, setBuyPrompt] = useState(false);
  const [cartStatus, setCartStatus] = useState<{ text: string; error?: boolean }>();
  const [pendingCount, setPendingCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [openingCheckout, setOpeningCheckout] = useState(false);
  const [checkCart, setCheckCart] = useState(false);
  const [heightKey, setHeightKey] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const cartIconRef = useRef<HTMLAnchorElement>(null);
  const savingRef = useRef(false);
  const router = useRouter();
  useEffect(() => { router.prefetch("/checkout"); }, [router]);
  const washRef = useRef<HTMLDivElement>(null);
  const handStageRef = useRef<HTMLDivElement>(null);
  const handImageRef = useRef<HTMLImageElement>(null);
  const lightSweepRef = useRef<HTMLDivElement>(null);
  const stepContentRef = useRef<HTMLDivElement>(null);
  const panelBodyRef = useRef<HTMLDivElement>(null);
  const panelInnerRef = useRef<HTMLDivElement>(null);
  const chevronRef = useRef<HTMLSpanElement>(null);
  const panelHeightRef = useRef(0);
  const motionRef = useRef({ ...RING_MOTION_DEFAULT });
  const active = items.find(({ id }) => id === activeId) ?? items[0];
  const activeProgress = progress[active.id];
  const current = steps[stepIndex];
  const model = useCatalogRequest(active.ring && !active.ring.modelUrl
    ? `/api/catalog/studio?ring=${active.ring.templateId}&part=model` : undefined);
  const modelUrl = active.ring?.modelUrl ?? z.object({ modelUrl: z.url() }).safeParse(model.data).data?.modelUrl;
  const material = activeProgress?.material ?? active.saved?.material ?? "";
  const metal = inferMetalOption(material);
  const studioConfig: RingStudioConfig = {
    modelUrl, metal, metalColor: metalPreviewColor(material), finish: "polished", width: "classic", stone: "none", engraving: "none",
  };

  const reviewItems = items.map((item) => {
    const config = progress[item.id];
    const saved = item.saved;
    return {
      id: item.id, name: item.ring?.name ?? saved?.name ?? "",
      details: [saved?.material ?? config?.material, (saved?.size ?? config?.size) && `Size ${saved?.size ?? config?.size}`,
        config?.gemstone, saved?.packageLabel ?? config?.packageLabel,
        config?.selection?.memoryEnabled && "Digital Memory", config?.selection?.carePlan && "3-year polishing"].filter(Boolean).join(" · "),
      selection: config?.selection, receipt: receipts[item.id] ?? saved,
    };
  });
  const ringSummaries = reviewItems.map(({ id, name }) => ({
    id, name, packageLabel: items.find((item) => item.id === id)?.saved?.packageLabel ?? progress[id]?.packageLabel ?? "Choose a package",
  }));
  const complete = reviewItems.every(({ selection, receipt }) => selection || receipt);
  const allSaved = reviewItems.every(({ receipt }) => receipt);
  const certificates = reviewItems.flatMap(({ selection }) =>
    selection?.gemstone?.certifiedGemstoneId ? [selection.gemstone.certifiedGemstoneId] : []);
  const duplicateCertificate = new Set(certificates).size !== certificates.length;
  const activeSaved = Boolean(active.saved || receipts[active.id]);
  const total = reviewItems.reduce((sum, { selection, receipt }) => sum + (receipt?.price ?? selection?.estimatedPrice ?? 0), 0);

  useDesignerReveal({
    refs: { rootRef, headerRef, washRef, handStageRef, handImageRef, lightSweepRef, stepContentRef },
    stepId: `${activeId}:${current.id}`,
  });
  useDesignerPanelMotion({
    panelOpen, stepId: `${activeId}:${current.id}`, packageLength: active.ring?.packages.length ?? 0, contentKey: heightKey,
    rootRef, panelBodyRef, panelInnerRef, chevronRef, panelHeightRef, keepVisibleRef: headerRef,
  });
  useLayoutEffect(() => {
    const panel = panelInnerRef.current;
    const root = rootRef.current;
    if (!panel || !root) return;
    const header = headerRef.current;
    const observer = new ResizeObserver(() => setHeightKey(`${panel.scrollHeight}:${root.clientHeight}:${header?.offsetHeight ?? 0}`));
    observer.observe(panel);
    observer.observe(root);
    if (header) observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const updateProgress = useCallback((id: string, state: StudioRingProgress) => {
    setProgress((previous) => ({ ...previous,
      [id]: { ...state, displayEstimate: state.selection?.estimatedPrice ?? (state.estimating ? previous[id]?.displayEstimate : undefined) },
    }));
  }, []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  function goTo(index: number) {
    setStepIndex(index);
    setPanelOpen(true);
    if (panelBodyRef.current) panelBodyRef.current.scrollTop = 0;
  }

  function selectRing(id: string) {
    const item = items.find((entry) => entry.id === id);
    if (!item || id === activeId) return;
    setActiveId(id);
    goTo(item.saved || receipts[id] ? steps.length - 1 : 0);
  }

  function addSecondRing(ring: { ring: StudioRing } | { saved: StudioSavedRing }) {
    const id = crypto.randomUUID();
    setItems((previous) => previous.length === 1 ? [...previous, { id, ...ring }] : previous);
    setActiveId(id);
    goTo("saved" in ring ? steps.length - 1 : 0);
    setPickerOpen(false);
  }

  function removeSecondRing() {
    const second = items[1];
    if (!second) return;
    setItems((previous) => previous.slice(0, 1));
    setProgress((previous) => {
      const next = { ...previous };
      delete next[second.id];
      return next;
    });
    setReceipts((previous) => {
      const next = { ...previous };
      delete next[second.id];
      return next;
    });
    if (activeId === second.id) selectRing(items[0].id);
  }

  const menuValues: Record<PublicRingStudioStep, string> = {
    material: activeProgress?.material || active.saved?.material || "Choose material",
    gemstone: activeProgress?.gemstone ?? "Gemstones",
    size: (activeProgress?.size || active.saved?.size) ? `Size ${activeProgress?.size || active.saved?.size}` : "Choose ring size",
    package: activeProgress?.packageLabel ?? active.saved?.packageLabel ?? "Choose a package",
    ready: activeSaved ? "Saved in cart" : "Your selection",
  };
  const cartHref = studioCartHref(reviewItems.flatMap(({ receipt }) => receipt ? [receipt.draftId] : []));
  const cartCount = reviewItems.filter(({ receipt }) => receipt).length + pendingCount;
  const activeEstimate = receipts[active.id]?.price ?? active.saved?.price ?? activeProgress?.displayEstimate;

  function addToCart(button: HTMLElement) {
    if (!complete || allSaved || savingRef.current || checkCart || duplicateCertificate) return;
    const unsaved = reviewItems.flatMap(({ id, selection, receipt }) => !receipt && selection ? [{ id, selection }] : []);
    savingRef.current = true;
    setSaving(true);
    setPendingCount(unsaved.length);
    setCartStatus({ text: unsaved.length === 1 ? "Adding your ring to the cart…" : "Adding your rings to the cart…" });
    if (cartIconRef.current) flyToStudioCart(button, cartIconRef.current);
    let failed = false;
    void addStudioCartRings(unsaved, (id, receipt) => {
      setReceipts((previous) => ({ ...previous, [id]: receipt }));
      setPendingCount((count) => count - 1);
    }, (text, uncertain) => {
      failed = true;
      setCartStatus({ text, error: true });
      if (uncertain) setCheckCart(true);
    }).finally(() => {
      savingRef.current = false;
      setSaving(false);
      setPendingCount(0);
      if (!failed) setCartStatus({ text: unsaved.length === 1 ? "Ring added to cart." : "Rings added to cart." });
    });
  }

  function continueToCheckout() {
    if (!complete || duplicateCertificate || savingRef.current || checkCart) return;
    savingRef.current = true;
    setSaving(true);
    setOpeningCheckout(true);
    setBuyPrompt(false);
    router.push(prepareStudioCheckout(reviewItems));
  }

  async function saveDesign() {
    const selection = activeProgress?.selection;
    if (!edit || !selection || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setCartStatus({ text: "Updating your design…" });
    try {
      const response = await fetch(`/api/${edit.scope}/cart/design`, {
        method: "PATCH", credentials: "same-origin", cache: "no-store", redirect: "error",
        signal: AbortSignal.timeout(25_000), headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId: edit.seed.draftId, revision: edit.seed.revision, selection }),
      });
      const result: { draftId?: string; error?: string } = await response.json();
      if (!response.ok || result.draftId !== edit.seed.draftId) {
        if (response.status >= 500 || response.ok) setCheckCart(true);
        throw new Error(result.error ?? "The update could not be confirmed. Check the design in your cart.");
      }
      router.replace(studioCartHref([result.draftId]));
    } catch (cause) {
      if (cause instanceof TypeError || (cause instanceof Error && ["TimeoutError", "SyntaxError"].includes(cause.name))) setCheckCart(true);
      setCartStatus({ text: cause instanceof Error ? cause.message : "The design could not be updated.", error: true });
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div ref={rootRef} className="relative isolate h-dvh overflow-hidden bg-ring-background text-ring-primary">
      <RingCanvasErrorBoundary key={modelUrl ?? active.id} fallback={<PreviewUnavailable />}>
        <DesignerStage studioConfig={studioConfig} motionRef={motionRef} washRef={washRef}
          handStageRef={handStageRef} handImageRef={handImageRef} lightSweepRef={lightSweepRef}
          previewFallback={modelUrl ? undefined : model.loading ? <StudioModelLoading forceShow /> :
            <PreviewUnavailable saved={Boolean(active.saved)} />} showEngravingControls={false} />
      </RingCanvasErrorBoundary>
      <DesignerHeader productName={active.ring?.name ?? active.saved?.name ?? initialRing.name}
        collectionHref={collectionHref} headerRef={headerRef} backLabel={edit ? "Back to cart" : undefined}
        priceLabel={activeEstimate ? `Estimated ${formatVND(activeEstimate)}` : ""}
        pricePending={!activeSaved && activeProgress?.estimating && (current.id !== "size" || activeEstimate === undefined)}
        cart={<Link ref={cartIconRef} href={cartHref} aria-label={cartCount ? `Cart, ${cartCount} selected rings` : "Open cart"}
          className={cn(pressable, "pointer-events-auto absolute top-5 right-5 grid size-10 place-items-center rounded-full border border-ring-accent/55 bg-ring-background/90 text-ring-primary md:top-7 md:right-8",
            !edit && "lg:relative lg:inset-auto lg:shrink-0")}>
          <ShoppingBag size={18} aria-hidden />
          {cartCount > 0 && <span aria-hidden className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-ring-accent text-xs font-semibold">{cartCount}</span>}
        </Link>}
        ringSelection={!edit && <DraftRingSwitcher rings={ringSummaries} activeRingId={active.id} onSelect={selectRing}
          onAdd={() => setPickerOpen(true)} onRemoveSecond={removeSecondRing}
          className="static mx-auto w-full max-w-[34rem] translate-x-0 lg:mx-0 lg:w-[50%]"
          disabled={saving || checkCart} />} />
      <DesignerBottomPanel currentLabel={activeSaved ? "All Set" : current.label} stepLabel={String(stepIndex + 1).padStart(2, "0")}
        totalLabel={String(steps.length).padStart(2, "0")} panelOpen={panelOpen}
        canGoPrev={!activeSaved && stepIndex > 0} canGoNext={!activeSaved && stepIndex < steps.length - 1}
        panelBodyRef={panelBodyRef} panelInnerRef={panelInnerRef} stepContentRef={stepContentRef} chevronRef={chevronRef}
        onTogglePanel={() => setPanelOpen((open) => !open)} onPrev={() => goTo(stepIndex - 1)}
        onNext={() => goTo(stepIndex + 1)} onOpenMenu={() => setMenuOpen(true)}>
        {items.map((item) => item.ring && <PublicRingEstimate key={item.id} ringId={item.id} ring={item.ring}
          step={active.id === item.id ? current.id : undefined} saved={Boolean(receipts[item.id])} seed={edit?.seed}
          onConfiguration={updateProgress} />)}
        {(activeSaved || current.id === "ready") && <div className="mx-auto mt-4 max-w-xl border-t border-ring-accent/20 pt-4 text-center">
          {activeSaved && <p className="mb-2 inline-flex items-center gap-2 text-sm"><Check size={17} aria-hidden /> This ring is in your cart.</p>}
          <ul className="mb-4 divide-y divide-ring-accent/25 text-left">
            {reviewItems.map(({ id, name, details, receipt, selection }) => <li key={id} className="grid gap-1 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="min-w-0 font-serif text-xl leading-tight">{name}</span>
                {((receipt?.price ?? selection?.estimatedPrice) !== undefined) &&
                  <span className="text-sm font-semibold">{formatVND(receipt?.price ?? selection?.estimatedPrice ?? 0)}</span>}
              </div>
              {details && <p className="text-sm text-shop-muted">{details}</p>}
            </li>)}
          </ul>
          {items.length === 2 && complete && <p className="mb-3 flex justify-between gap-3 border-t border-ring-accent/25 pt-3 text-sm">
            <span>Estimated total</span><strong>{formatVND(total)}</strong>
          </p>}
          {!complete && items.length === 2 && <p className="text-sm text-shop-muted">Both rings need a current estimate.</p>}
          {cartStatus && <p role={cartStatus.error ? "alert" : "status"} className={cn("mb-3 text-sm", cartStatus.error && "text-red-800")}>{cartStatus.text}</p>}
          {duplicateCertificate && <p role="alert" className="text-sm text-red-800">Choose a different certified gemstone for each ring.</p>}
          {checkCart ? <p className="text-sm">Check your <Link href="/cart" className="underline">cart</Link> before trying again.</p>
            : complete && !duplicateCertificate && <div className="flex flex-wrap justify-center gap-3">
              {edit ? <button type="button" disabled={saving} onClick={() => void saveDesign()}
                className={cn(pressable, tw.btnPrimary, "px-5 py-3 disabled:opacity-55")}>
                {saving ? "Saving changes…" : "Save changes"}
              </button> : <>
              {!allSaved && <button type="button" disabled={saving} onClick={(event) => addToCart(event.currentTarget)}
                className={cn(pressable, tw.btnOutline, "inline-flex items-center gap-2 px-5 py-3 disabled:opacity-55")}>
                <ShoppingBag size={15} aria-hidden /> {saving ? "Adding to cart…" : "Add to cart"}
              </button>}
              <button type="button" disabled={saving} onClick={() => items.length === 1 ? setBuyPrompt(true) : continueToCheckout()}
                className={cn(pressable, tw.btnPrimary, "px-5 py-3 disabled:opacity-55")}>
                {openingCheckout ? "Opening checkout…" : "Buy now"}
              </button>
              </>}
            </div>}
        </div>}
      </DesignerBottomPanel>
      <ComponentsMenu open={menuOpen} rings={ringSummaries} activeRingId={active.id} collectionHref={collectionHref}
        currentId={activeSaved ? "ready" : current.id} onSelectRing={selectRing} onClose={closeMenu}
        groups={[{ id: "configuration", label: "Configuration", components: (activeSaved ? steps.slice(-1) : steps).map((step) => ({
          ...step, value: menuValues[step.id],
          swatch: step.id === "material" ? metalPreviewColor(material) : undefined,
        })) }]}
        onSelect={(id) => { goTo(steps.findIndex((step) => step.id === id)); closeMenu(); }} />
      {pickerOpen && <PublishedRingPicker chapter={initialRing.chapter} excludeDraftId={receipts.first?.draftId} onClose={() => setPickerOpen(false)}
        onPick={(ring) => addSecondRing({ ring })} onPickSaved={(saved) => addSecondRing({ saved })} />}
      <Dialog open={buyPrompt} onOpenChange={setBuyPrompt}>
        <DialogContent className="rounded-3xl border-ring-accent/30 bg-ring-background p-6 sm:p-8">
          <DialogTitle className="font-serif text-3xl">Add a second ring?</DialogTitle>
          <DialogDescription className="text-shop-muted">Choose a different design for someone you love, or continue with this ring.</DialogDescription>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className={cn(pressable, tw.btnOutline, "min-h-11 px-4 py-2.5")}
              onClick={() => { setBuyPrompt(false); setPickerOpen(true); }}>Yes, add a second ring</button>
            <button type="button" className={cn(pressable, tw.btnPrimary, "min-h-11 px-4 py-2.5")}
              onClick={continueToCheckout}>No, go to checkout</button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
