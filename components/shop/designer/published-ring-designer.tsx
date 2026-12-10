"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import type { CartDesignSeed } from "@/lib/catalog/cart-design";
import { gemstoneChoices } from "@/lib/catalog/gemstone-selection";
import { PublicRingEstimate, type PublicRingStudioStep, type StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { studioCartHref, type StudioRing } from "@/lib/catalog/studio-retail";
import { studioGrid, studioSteps, studioViewport, studioWorkspace, StudioConfiguration, StudioHeader } from "./editorial/studio-layout";
import { StudioNavigation } from "./editorial/studio-navigation";
import { StudioActions, StudioReview, type StudioReviewRing } from "./editorial/studio-review";
import { StudioProductStage } from "./editorial/studio-product-stage";
import { StudioRemoveRing, type StudioRemoval } from "./editorial/studio-remove-ring";
import { PublishedRingPicker, type StudioSavedRing } from "./published-ring-picker";
import { guestOrderSyncRequired } from "@/lib/guest-order-sync";
import { addStudioCartRings, flyToStudioCart, prepareStudioCheckout, type StudioCartReceipt } from "./studio-cart-add";

type RingItem = { id: string } & ({ ring: StudioRing; saved?: never } | { saved: StudioSavedRing; ring?: never });
type ConfirmedRing = StudioCartReceipt & { certificateIds: string[] };
const initialId = "initial-ring";

function withoutRing<T>(records: Record<string, T>, id: string) {
  const result = { ...records };
  delete result[id];
  return result;
}

function certificatesFor(selection?: StudioRingProgress["selection"]) {
  return selection ? gemstoneChoices(selection).flatMap(({ certifiedGemstoneId }) => certifiedGemstoneId ? [certifiedGemstoneId] : []) : [];
}

export function PublishedRingDesigner({ initialRing, collectionHref, edit }: {
  initialRing: StudioRing; collectionHref: string; edit?: { scope: "guest" | "account"; seed: CartDesignSeed };
}) {
  const [items, setItems] = useState<RingItem[]>([{ id: initialId, ring: initialRing }]);
  const liveIds = useRef(new Set([initialId]));
  const [activeId, setActiveId] = useState(initialId);
  const [stepsByRing, setStepsByRing] = useState<Record<string, PublicRingStudioStep>>({});
  const [progress, setProgress] = useState<Record<string, StudioRingProgress & { displayEstimate?: number }>>({});
  const [receipts, setReceipts] = useState<Record<string, ConfirmedRing>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [removal, setRemoval] = useState<StudioRemoval>();
  const [cartStatus, setCartStatus] = useState<{ text: string; error?: boolean; needsGuestSync?: boolean }>();
  const [pendingCount, setPendingCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [openingCheckout, setOpeningCheckout] = useState(false);
  const [checkCart, setCheckCart] = useState(false);
  const cartIconRef = useRef<HTMLAnchorElement>(null);
  const pickerTriggerRef = useRef<HTMLElement | null>(null);
  const savingRef = useRef(false);
  const router = useRouter();
  const navigate = useStorefrontNavigation();
  useEffect(() => { router.prefetch("/checkout"); }, [router]);

  const active = items.find(({ id }) => id === activeId) ?? items[0];
  const activeProgress = progress[active.id];
  const reviewItems = items.map((item) => {
    const config = progress[item.id];
    const saved = item.saved;
    const receipt = receipts[item.id] ?? saved;
    return {
      id: item.id,
      name: item.ring?.name ?? saved?.name ?? "",
      material: saved?.material ?? config?.material,
      gemstone: saved?.gemstone ?? (config?.stoneIssue ? "Needs review" : config?.gemstone),
      size: saved?.size ?? (config?.sizeValid ? config.size : undefined),
      packageLabel: saved?.packageLabel ?? config?.packageLabel,
      memory: saved?.memory ?? config?.memory,
      care: saved?.care ?? config?.care,
      estimate: receipt?.price ?? config?.selection?.estimatedPrice,
      breakdown: receipt ? undefined : config?.breakdown,
      estimating: !receipt && config?.estimating,
      issue: saved?.issue ?? (!receipt ? config?.issue : undefined),
      locked: Boolean(receipt),
      selection: config?.selection,
      certificateIds: saved?.certificateIds ?? receipts[item.id]?.certificateIds ?? certificatesFor(config?.selection),
      receipt,
    } satisfies StudioReviewRing & { receipt?: StudioCartReceipt; selection?: StudioRingProgress["selection"]; certificateIds: string[] };
  });
  const activeReview = reviewItems.find(({ id }) => id === active.id) ?? reviewItems[0];
  const current = activeReview.locked ? "ready" : stepsByRing[active.id] ?? "material";
  const stepIndex = studioSteps.findIndex(({ id }) => id === current);
  const complete = reviewItems.every(({ selection, receipt, issue }) => !issue && (selection || receipt));
  const allSaved = reviewItems.every(({ receipt }) => receipt);
  const certificates = reviewItems.flatMap(({ certificateIds }) => certificateIds);
  const duplicateCertificate = new Set(certificates).size !== certificates.length;
  const total = complete ? reviewItems.reduce((sum, { estimate }) => sum + (estimate ?? 0), 0) : undefined;
  const blocker = duplicateCertificate ? "Choose a different certified gemstone for each position."
    : complete ? undefined
      : activeReview.issue ?? (reviewItems.some(({ estimating }) => estimating) ? "Waiting for a current estimate."
        : items.length === 2 ? "Resolve the configuration issues for both rings to continue." : "Complete this ring’s configuration to continue.");
  const cartHref = studioCartHref(reviewItems.flatMap(({ receipt }) => receipt ? [receipt.draftId] : []));
  const cartCount = reviewItems.filter(({ receipt }) => receipt).length + pendingCount;
  const activeEstimate = activeReview.estimate ?? activeProgress?.displayEstimate;

  const updateProgress = useCallback((id: string, state: StudioRingProgress) => {
    setProgress((previous) => !liveIds.current.has(id) ? previous : ({ ...previous,
      [id]: { ...state, displayEstimate: state.selection?.estimatedPrice ?? (state.estimating ? previous[id]?.displayEstimate : undefined) },
    }));
  }, []);

  function goTo(step: PublicRingStudioStep, id = active.id, focusPanel = false) {
    if (savingRef.current || (step !== "ready" && items.some((item) => item.id === id && (item.saved || receipts[id])))) return;
    setActiveId(id);
    setStepsByRing((previous) => ({ ...previous, [id]: step }));
    if (focusPanel) {
      requestAnimationFrame(() => {
        const heading = document.getElementById("studio-step-title");
        heading?.focus({ preventScroll: true });
        if (!window.matchMedia("(min-width: 768px) and (min-height: 560px)").matches) heading?.scrollIntoView({ block: "start" });
      });
    }
  }

  function addSecondRing(ring: { ring: StudioRing } | { saved: StudioSavedRing }) {
    if (edit || savingRef.current || checkCart || liveIds.current.size !== 1 ||
        ("saved" in ring && ring.saved.draftId === activeReview.receipt?.draftId)) return;
    const id = crypto.randomUUID();
    liveIds.current.add(id);
    setItems((previous) => previous.length === 1 ? [...previous, { id, ...ring }] : previous);
    setActiveId(id);
    setPickerOpen(false);
  }

  function removeRing(id: string) {
    if (edit || savingRef.current || checkCart || liveIds.current.size !== 2 || !liveIds.current.delete(id)) return;
    const remaining = Array.from(liveIds.current)[0];
    setItems((previous) => previous.filter((item) => item.id !== id));
    setProgress((previous) => withoutRing(previous, id));
    setReceipts((previous) => withoutRing(previous, id));
    setStepsByRing((previous) => withoutRing(previous, id));
    setActiveId((previous) => previous === id ? remaining : previous);
    setRemoval(undefined);
    setCartStatus(undefined);
  }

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
      if (!liveIds.current.has(id)) return;
      const certificateIds = certificatesFor(unsaved.find((entry) => entry.id === id)?.selection);
      setReceipts((previous) => ({ ...previous, [id]: { ...receipt, certificateIds } }));
      setPendingCount((count) => count - 1);
    }, (text, uncertain, code) => {
      failed = true;
      setCartStatus({ text, error: true, needsGuestSync: code === guestOrderSyncRequired });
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
    const href = prepareStudioCheckout(reviewItems);
    if (navigate) navigate(href);
    else router.push(href);
  }

  async function saveDesign() {
    const selection = activeProgress?.selection;
    if (!edit || !selection || savingRef.current || checkCart) return;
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
      const href = studioCartHref([result.draftId]);
      if (navigate) navigate(href, { replace: true });
      else router.replace(href);
    } catch (cause) {
      if (cause instanceof TypeError || (cause instanceof Error && ["TimeoutError", "SyntaxError"].includes(cause.name))) setCheckCart(true);
      setCartStatus({ text: cause instanceof Error ? cause.message : "The design could not be updated.", error: true });
      savingRef.current = false;
      setSaving(false);
    }
  }


  const values: Record<PublicRingStudioStep, string> = {
    material: activeProgress?.stockIssue ? "Out of stock" : activeReview.material || "Choose metal",
    gemstone: activeProgress?.stoneIssue ? "Needs review" : activeProgress?.gemstoneSummary ?? activeReview.gemstone ?? "See saved design",
    size: activeProgress?.adjustmentNote ? `Size ${activeReview.size} · Adjusted` : activeReview.size ? `Size ${activeReview.size}` : "Enter a valid size",
    package: activeReview.packageLabel ?? "Choose a package",
    ready: activeReview.locked ? "Saved in cart" : "Check your design",
  };
  const canManage = !edit && !saving && !checkCart;
  const actionLabel = openingCheckout ? "Opening checkout…" : edit ? (saving ? "Saving changes…" : "Save changes") : "Continue to checkout";
  function restoreHeaderFocus() {
    const pressed = pickerTriggerRef.current;
    if (pressed?.isConnected) pressed.focus();
    else document.querySelector<HTMLButtonElement>('[data-studio-header] button[aria-pressed="true"]')?.focus();
  }

  return <main className={`flex flex-col bg-ring-background text-ring-primary ${studioViewport}`}>
    <StudioHeader back={{ href: collectionHref, label: edit ? "Back to cart" : "Collection" }}
      cart={cartHref} cartRef={cartIconRef} count={cartCount} activeId={active.id} busy={saving} showRings={!edit}
      rings={reviewItems.map(({ id, name, locked, estimate }) => ({
        id, name, saved: locked, status: locked ? "saved in cart" : estimate === undefined ? "needs review" : "estimate ready",
      }))}
      onSelect={(id) => setActiveId(id)}
      onAdd={canManage && items.length === 1 ? () => {
        pickerTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setPickerOpen(true);
      } : undefined}
      onRemove={canManage && items.length === 2 ? (id) => {
        const index = reviewItems.findIndex((review) => review.id === id);
        const ring = reviewItems[index];
        if (!ring || savingRef.current) return;
        pickerTriggerRef.current = document.querySelector('[data-studio-header] [aria-label="Manage rings"]');
        setRemoval({ id, number: index + 1, name: ring.name, saved: ring.locked });
      } : undefined} />
    <div className={`flex-1 ${studioGrid} ${studioWorkspace}`}>
      <StudioNavigation current={current} values={values} locked={activeReview.locked} busy={saving} onSelect={(step) => goTo(step)} />
      <StudioProductStage ringId={active.id} ring={active.ring} saved={Boolean(active.saved)}
        name={activeReview.name} material={activeReview.material} gemstones={activeProgress?.gemstonePreviews} engraving={activeProgress?.engraving} />
      <StudioConfiguration step={current} ringId={active.id} actions={
        <StudioActions step={current} price={activeEstimate} total={total} showTotal={current === "ready" && items.length === 2}
          updatingTotal={reviewItems.some(({ estimating }) => estimating)}
          progress={!activeReview.locked ? activeProgress : undefined} busy={saving} blocker={blocker} cartStatus={cartStatus}
          checkCart={checkCart} actionLabel={actionLabel} previous={stepIndex > 0}
          onNext={() => goTo(studioSteps[Math.min(stepIndex + 1, studioSteps.length - 1)].id, active.id, true)}
          onBack={() => goTo(studioSteps[Math.max(stepIndex - 1, 0)].id, active.id, true)}
          onAdd={!edit && !allSaved ? (event) => addToCart(event.currentTarget) : undefined}
          onPrimary={edit ? () => void saveDesign() : continueToCheckout} />
      }>
        {items.map((item) => item.ring && <fieldset key={item.id} disabled={saving || checkCart} className="min-w-0">
          <PublicRingEstimate ringId={item.id} ring={item.ring}
            step={active.id === item.id ? current : undefined} saved={Boolean(receipts[item.id])} seed={edit?.seed}
            onConfiguration={updateProgress} onChangeMaterial={() => goTo("material")} />
        </fieldset>)}
        {current === "ready" && <StudioReview rings={reviewItems} busy={saving || checkCart} onEdit={(id, step) => goTo(step, id, true)} />}
      </StudioConfiguration>
    </div>
    {pickerOpen && <PublishedRingPicker chapter={active.ring?.chapter} templateCode={active.ring?.templateCode ?? active.saved?.templateCode}
      excludeDraftId={activeReview.receipt?.draftId}
      onClose={() => setPickerOpen(false)} restoreFocus={restoreHeaderFocus}
      onPick={(ring) => addSecondRing({ ring })} onPickSaved={(saved) => addSecondRing({ saved })} />}
    <StudioRemoveRing target={removal} disabled={!canManage} onConfirm={removeRing} onClose={() => setRemoval(undefined)} restoreFocus={restoreHeaderFocus} />
  </main>;
}
