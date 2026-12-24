"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { z } from "zod";
import { accountClient, withCurrentAccountSession } from "@/lib/account-client";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import { cartDesignEditor, confirmedCartDesignUpdate, type CartDesignSeed } from "@/lib/catalog/cart-design";
import { notifyCartChanged } from "@/lib/catalog/studio-picker-cart";
import { presetCheckoutEditScope } from "@/lib/catalog/preset-checkout-return";

type Scope = "guest" | "account";
export type PresetCheckoutEdit = { scope: Scope; seed: CartDesignSeed };
const failure = z.object({ error: z.string().min(1).max(250), code: z.string().optional() });

export class PresetCheckoutEditError extends Error {
  constructor(message: string, readonly code?: string, readonly reopen = false) { super(message); }
}

export async function readPresetCheckoutEdit(scope: Scope, id: string, productId: string, signal: AbortSignal) {
  if (presetCheckoutEditScope(id, location.pathname) !== scope) throw new Error("Open Edit ring from your current checkout to continue.");
  const url = `/api/${scope}/cart/design?${new URLSearchParams({ draft: id })}`;
  const read = () => fetch(url, { cache: "no-store", credentials: "same-origin", redirect: "error", signal });
  let response = await read();
  if (scope === "account" && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
    response = await read();
  }
  const body: unknown = await response.json();
  if (!response.ok) throw new Error(failure.safeParse(body).data?.error ?? "The saved ring could not be opened.");
  const data = cartDesignEditor.safeParse(body).data;
  if (data?.seed.draftId !== id || data.ring.templateId !== productId) throw new Error("The saved ring could not be verified.");
  if (data.seed.carePlan) throw new Error("Open the saved ring in your cart to edit its care plan and configuration.");
  return data.seed;
}

export function usePresetCheckoutEdit(draftId: string | undefined, productId: string, load: (seed: CartDesignSeed) => void) {
  const [result, setResult] = useState<{ draftId: string; edit?: PresetCheckoutEdit; error?: string }>();
  const loadSeed = useEffectEvent(load);
  useEffect(() => {
    if (!draftId) return;
    const abort = new AbortController();
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(25_000)]);
    async function open(id: string) {
      const scope = presetCheckoutEditScope(id, location.pathname);
      if (!scope) throw new Error("Open Edit ring from your current checkout to continue.");
      const seed = await readPresetCheckoutEdit(scope, id, productId, signal);
      if (abort.signal.aborted) return;
      loadSeed(seed);
      setResult({ draftId: id, edit: { scope, seed } });
    }
    void open(draftId).catch((error: unknown) => {
      if (!abort.signal.aborted) setResult({ draftId, error: error instanceof Error ? error.message : "The saved ring could not be opened." });
    });
    return () => abort.abort();
  }, [draftId, productId]);
  return result?.draftId === draftId ? result : undefined;
}

export async function savePresetCheckoutEdit({ scope, seed }: PresetCheckoutEdit, selection: AccountCartAddSelection) {
  return withCurrentAccountSession(async ({ state }) => {
    if ((scope === "account") !== (state === "signed-in")) {
      throw new PresetCheckoutEditError("The cart session changed. Return to checkout to reopen the saved ring.", undefined, true);
    }
    const uncertain = new PresetCheckoutEditError("The save could not be confirmed. Review the ring in checkout before trying again.", undefined, true);
    const response = await fetch(`/api/${scope}/cart/design`, {
      method: "PATCH", credentials: "same-origin", redirect: "error", cache: "no-store",
      signal: AbortSignal.timeout(25_000), headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draftId: seed.draftId, revision: seed.revision, selection }),
    }).catch(() => { notifyCartChanged(); throw uncertain; });
    const body: unknown = await response.json().catch(() => undefined);
    if (!response.ok && response.status < 500) {
      const problem = failure.safeParse(body).data;
      throw new PresetCheckoutEditError(problem?.error ?? "The ring could not be saved.", problem?.code,
        problem?.code === "revision-conflict" || response.status === 401 || response.status === 404);
    }
    const receipt = response.ok && confirmedCartDesignUpdate(body, seed.draftId, seed.revision, selection.estimatedPrice);
    if (!receipt) { notifyCartChanged(); throw uncertain; }
    notifyCartChanged();
    return receipt;
  });
}
