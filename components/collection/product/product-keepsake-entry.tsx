"use client";

import { useEffect, useState } from "react";
import { StudioKeepsake } from "@/components/account/studio-keepsake";
import { useStudioOwner, verifyStudioAccount } from "@/components/shop/designer/use-studio-owner";
import { publicRingTemplateIdSchema } from "@/lib/catalog/public-catalog";
import { readPresetCheckoutEdit, type PresetCheckoutEdit } from "./use-preset-checkout-edit";

const entryKey = "memoraKeepsake";
const signInEntryKey = "memora:keepsake-sign-in";

type ProductEntry = { template: string; design: string };

function readProductEntry(template: string) {
  const entry: ProductEntry | undefined = history.state?.[entryKey];
  if (entry?.template === template) return publicRingTemplateIdSchema.safeParse(entry.design).data;
}

export function currentProductKeepsakeHistory() {
  return { [entryKey]: history.state?.[entryKey] };
}

export function rememberProductKeepsakeSignIn(template: string, destination: string) {
  const design = readProductEntry(template);
  try {
    if (design) sessionStorage.setItem(signInEntryKey, JSON.stringify({ template, design, destination, expires: Date.now() + 15 * 60_000 }));
    else sessionStorage.removeItem(signInEntryKey);
  } catch { /* The existing sign-in handoff still preserves ring selections. */ }
}

export function productKeepsakeSignInHistory(template: string, destination: string) {
  try {
    const handoff = JSON.parse(sessionStorage.getItem(signInEntryKey) ?? "null");
    if (handoff?.template === template && handoff.destination === destination) {
      sessionStorage.removeItem(signInEntryKey);
      if (handoff.expires > Date.now() && publicRingTemplateIdSchema.safeParse(handoff.design).success) {
        return { [entryKey]: { template, design: handoff.design } };
      }
    }
  } catch { /* The current product configuration is still available. */ }
  return currentProductKeepsakeHistory();
}

export default function ProductKeepsakeEntry({ template, selected, service, checkoutEdit, editingCheckout, onSignIn, onCheckout, onOpenChange, onDraftStatus }: {
  template: string;
  selected: boolean;
  service: "FINGERPRINT" | "SOUNDWAVE";
  checkoutEdit?: PresetCheckoutEdit;
  editingCheckout: boolean;
  onSignIn: () => void;
  onCheckout: () => void;
  onOpenChange: (open: boolean) => void;
  onDraftStatus?: (label?: string) => void;
}) {
  const { owner, checking, failed, retry } = useStudioOwner(true);
  const [productDesign, setProductDesign] = useState<string>();
  useEffect(() => {
    const restore = () => {
      const state = productKeepsakeSignInHistory(template, location.pathname + location.search);
      if (state[entryKey] && !readProductEntry(template)) history.replaceState({ ...history.state, ...state }, "");
      setProductDesign(readProductEntry(template));
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [template]);
  const draftId = checkoutEdit?.seed.draftId;
  const canEditCart = checkoutEdit?.scope === "account";
  const access = checking ? { label: "Checking account…", message: "Checking access to your device drafts." }
    : editingCheckout && (!canEditCart || !owner?.accountId || failed)
      ? { label: "Return to checkout", message: "Verify access to this ring at checkout.", request: onCheckout }
      : failed ? { label: "Retry account check", message: "Your account could not be verified.", request: retry }
        : !owner?.accountId ? { label: "Sign in to design", message: "Sign in to save a draft tied to your account on this device.", request: onSignIn } : undefined;

  async function verify(signal: AbortSignal) {
    if (!owner) throw new Error("Account unavailable");
    await verifyStudioAccount(owner, signal);
    if (editingCheckout) {
      if (!draftId || !canEditCart) throw new Error("Checkout access unavailable");
      const seed = await readPresetCheckoutEdit("account", draftId, template, AbortSignal.any([signal, AbortSignal.timeout(25_000)]));
      if (seed.revision !== checkoutEdit.seed.revision) throw new Error("Checkout ring changed");
    }
  }

  return <StudioKeepsake key={draftId ?? productDesign ?? template} selected={selected} services={[{ id: service, service }]}
    access={access} onOpenChange={onOpenChange} onDraftStatus={onDraftStatus} context={{
      owner: owner?.key ?? "pending",
      design: editingCheckout ? draftId : productDesign,
      source: editingCheckout ? "checkout" : "product",
      verify,
      ensureDesign: async (signal) => {
        await verify(signal);
        signal.throwIfAborted();
        if (editingCheckout) return draftId;
        const existing = readProductEntry(template);
        if (existing) return existing;
        const design = crypto.randomUUID();
        history.replaceState({ ...history.state, [entryKey]: { template, design } satisfies ProductEntry }, "");
        return design;
      },
    }} />;
}
