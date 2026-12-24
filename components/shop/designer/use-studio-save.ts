"use client";

import { notifyCartChanged } from "@/lib/catalog/studio-picker-cart";

import { useRef, useState } from "react";
import { z } from "zod";
import { withCurrentAccountSession } from "@/lib/account-client";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import { confirmedCartDesignUpdate } from "@/lib/catalog/cart-design";
import { guestOrderSyncRequired } from "@/lib/guest-order-sync";
import { addStudioCartRings, prepareStudioCheckout, type StudioCartReceipt } from "./studio-cart-add";
import { sameStudioOwner, type StudioOwner } from "./use-studio-owner";
import { changeStudioRing, studioRingChecked, studioRingSaved, type StudioMutationSnapshot } from "./studio-workspace-data";

type Edit = { scope: "guest" | "account"; draftId: string; revision: string };
type CartRing = { id: string; selection?: AccountCartAddSelection; receipt?: StudioCartReceipt;
  recheckEstimate?: (signal: AbortSignal) => Promise<boolean> };
type PurchaseSnapshot = StudioMutationSnapshot & { isCurrent: () => boolean };
type Status = { text: string; error?: boolean; needsGuestSync?: boolean; reviewCart?: boolean; editDraftIds?: string[]; editRingId?: string };
const editFailure = z.object({ error: z.string().min(1), code: z.string().optional() });

export function useStudioSave(onReceipt: (id: string, receipt: StudioCartReceipt, selection: AccountCartAddSelection) => void,
  onPriceChange: () => void) {
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [openingCheckout, setOpeningCheckout] = useState(false);
  const [status, setStatus] = useState<Status>();
  const [uncertain, setUncertain] = useState<string[]>([]);
  const [revisionConflict, setRevisionConflict] = useState(false);

  function begin(text: string) {
    if (busy.current || uncertain.length || revisionConflict) return false;
    busy.current = true;
    setSaving(true);
    setStatus({ text });
    return true;
  }

  function finish() {
    busy.current = false;
    setSaving(false);
    setOpeningCheckout(false);
  }

  function tracking(owner: StudioOwner, checkpoint: StudioMutationSnapshot) {
    checkpoint.persist(checkpoint.current);
    return {
      owner,
      beforeSend: (id: string) => changeStudioRing(checkpoint, id, (ring) => studioRingChecked(ring, true)),
      saved: (id: string, receipt: StudioCartReceipt) =>
        changeStudioRing(checkpoint, id, (ring) => studioRingSaved(ring, receipt.draftId)),
      rejected: (id: string, inspect: boolean) => {
        if (inspect) setUncertain([id]);
        else changeStudioRing(checkpoint, id, (ring) => studioRingChecked(ring, false));
      },
    };
  }

  async function reviewBeforeWrite(items: CartRing[], checkpoint: PurchaseSnapshot) {
    const signal = AbortSignal.timeout(22_000);
    try {
      for (const item of items) {
        if (item.receipt) continue;
        if (!item.recheckEstimate) throw new Error("Review the current estimate before continuing.");
        if (!await item.recheckEstimate(signal)) {
          setStatus({ text: "The price changed. Review the updated estimate, then confirm to continue.", error: true });
          return false;
        }
      }
      if (!checkpoint.isCurrent()) throw new Error("The design or account changed. Review the current selection before continuing.");
      return true;
    } catch (cause) {
      setStatus({ text: cause instanceof Error && !signal.aborted ? cause.message : "The price check took too long. Try again.", error: true });
      return false;
    }
  }

  async function saveRings(items: CartRing[], owner: StudioOwner, checkpoint: PurchaseSnapshot, onBegin?: () => void) {
    const unsaved = items.flatMap(({ id, selection, receipt }) => !receipt && selection ? [{ id, selection }] : []);
    if (!unsaved.length || !begin("Saving to cart…")) return false;
    let failed = false;
    let priceChanged = false;
    let count = 0;
    try {
      if (!await reviewBeforeWrite(items, checkpoint)) return false;
      onBegin?.();
      await addStudioCartRings(unsaved, (id, receipt) => {
        const entry = unsaved.find((ring) => ring.id === id)!;
        onReceipt(id, receipt, entry.selection);
        count++;
        priceChanged ||= receipt.price !== entry.selection.estimatedPrice;
      }, (text, inspect, code) => {
        failed = true;
        if (code === "price-changed") onPriceChange();
        const partial = count ? "One ring was saved. " : "";
        setStatus({ text: partial + (inspect ? "Check your cart to confirm the remaining save." : text),
          error: true, needsGuestSync: code === guestOrderSyncRequired });
      }, tracking(owner, checkpoint));
      if (!failed) setStatus({ text: priceChanged ? "Saved in cart at a new estimate. Review the price before continuing."
        : count === 1 ? "Ring saved in cart." : "Rings saved in cart." });
      return !failed && !priceChanged && count === unsaved.length;
    } finally { finish(); }
  }

  async function checkout(items: CartRing[], owner: StudioOwner, checkpoint: PurchaseSnapshot) {
    if (!begin("Checking availability…")) return;
    setOpeningCheckout(true);
    if (!await reviewBeforeWrite(items, checkpoint)) { finish(); return; }
    const lifecycle = tracking(owner, checkpoint);
    const href = await prepareStudioCheckout(items, {
      ...lifecycle,
      saved(id, receipt) {
        lifecycle.saved(id, receipt);
        const record = items.find((ring) => ring.id === id);
        if (record?.selection) onReceipt(id, receipt, record.selection);
      },
    }, (text, inspect, code, editDraftIds, editRingId) => {
      if (code === "price-changed") onPriceChange();
      setStatus({ text: inspect ? "Check your cart to confirm the save before continuing." : text,
        error: true, needsGuestSync: code === guestOrderSyncRequired,
        reviewCart: !editDraftIds?.length && code === "review-cart", editDraftIds, editRingId });
    }).catch(() => {
      setStatus({ text: "Availability could not be checked. Try again from Studio.", error: true });
    });
    if (!href) finish();
    return href;
  }

  async function saveEdit(edit: Edit, ring: CartRing, owner: StudioOwner, checkpoint: PurchaseSnapshot) {
    const selection = ring.selection;
    if (!selection || !begin("Saving changes…")) return false;
    checkpoint.persist(checkpoint.current);
    let posted = false;
    try {
      if (!await reviewBeforeWrite([ring], checkpoint)) return false;
      return await withCurrentAccountSession(async (session) => {
        if (!sameStudioOwner(owner, session) || (edit.scope === "account" && session.state !== "signed-in")) {
          throw new Error("The cart session changed. Reopen the saved design to continue.");
        }
        changeStudioRing(checkpoint, ring.id, (entry) => studioRingChecked(entry, true));
        posted = true;
        const response = await fetch(`/api/${edit.scope}/cart/design`, {
          method: "PATCH", credentials: "same-origin", cache: "no-store", redirect: "error",
          signal: AbortSignal.timeout(25_000), headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ draftId: edit.draftId, revision: edit.revision, selection }),
        });
        const body: unknown = await response.json();
        if (!response.ok && response.status < 500) {
          posted = false;
          changeStudioRing(checkpoint, ring.id, (entry) => studioRingChecked(entry, false));
          const error = editFailure.safeParse(body).data;
          if (error?.code === "price-changed") onPriceChange();
          if (error?.code === "revision-conflict" || response.status === 401 || response.status === 404) setRevisionConflict(true);
          throw new Error(error?.error ?? "Review the saved design before trying again.");
        }
        const receipt = confirmedCartDesignUpdate(body, edit.draftId, edit.revision, selection.estimatedPrice);
        if (!response.ok || !receipt) {
          throw new Error("The update could not be confirmed. Check the design in your cart.");
        }
        setStatus(undefined);
        notifyCartChanged();
        return receipt;
      });
    } catch (cause) {
      if (posted) { notifyCartChanged(); setUncertain([ring.id]); }
      setStatus({ text: posted ? "The update could not be confirmed. Check the design in your cart."
        : cause instanceof Error ? cause.message : "The design could not be updated.", error: true });
      return false;
    } finally { finish(); }
  }

  return {
    busy, saving, openingCheckout, status, setStatus, uncertain, setUncertain, revisionConflict,
    saveRings, checkout, saveEdit, finish,
  };
}
