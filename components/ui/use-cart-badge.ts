"use client";

import { useEffect, useState } from "react";
import { accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { GuestCartRequestError, loadGuestCart } from "@/lib/catalog/guest-cart-client";
import { cartPickerInvalidated, guestCartReloadRequested, studioCartRingAdded, studioCartSettled,
  type StudioCartRingAdded } from "@/lib/catalog/guest-cart-concurrency";
import { peekCartRead, preloadStudioCart, rememberGuestCartRead, watchStudioCart } from "@/lib/catalog/studio-picker-cart";
import { getGuestSessionChannel, guestSessionChanged } from "@/lib/guest-session-client";

export function useCartBadge(scope: "guest" | "account" | undefined, pathname: string) {
  const [state, setState] = useState<{ scope: "guest" | "account"; ids: string[] }>();
  useEffect(() => {
    if (!scope) return;
    let request: AbortController | undefined;
    let timer: number | undefined;
    function refresh() {
      if (!scope) return;
      request?.abort();
      const current = new AbortController();
      request = current;
      const revision = watchStudioCart();
      const cached = peekCartRead();
      const read = cached?.scope === scope ? Promise.resolve(cached.rings.map(({ draftId }) => draftId))
        : scope === "account" ? preloadStudioCart().then((rings) =>
          peekCartRead()?.scope === "account" ? rings.map(({ draftId }) => draftId) : undefined)
          : loadGuestCart(AbortSignal.any([current.signal, AbortSignal.timeout(8_000)])).then((cart) => {
            if (!current.signal.aborted) rememberGuestCartRead(cart, revision);
            return cart.items.map(({ draftId }) => draftId);
          });
      void read.then((ids) => {
        if (!current.signal.aborted && ids !== undefined) setState({ scope, ids });
      }, (error: unknown) => {
        if (!current.signal.aborted && error instanceof GuestCartRequestError && error.status === 401) setState({ scope, ids: [] });
      });
    }
    function schedule() {
      request?.abort();
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 100);
    }
    function reset() {
      setState(undefined);
      schedule();
    }
    const onAccount = ({ data }: MessageEvent<unknown>) => { if (data === accountSessionChanged) reset(); };
    const onGuest = ({ data }: MessageEvent<unknown>) => { if (scope === "guest" && data === guestSessionChanged) reset(); };
    const onAdded = (event: Event) => {
      const receipt = (event as CustomEvent<StudioCartRingAdded>).detail;
      if (!scope || !receipt || receipt.scope !== scope) return;
      request?.abort();
      window.clearTimeout(timer);
      setState((previous) => previous?.scope === scope && !previous.ids.includes(receipt.draftId)
        ? { scope, ids: [...previous.ids, receipt.draftId] } : previous);
    };
    const accountChannel = getAccountSessionChannel();
    const guestChannel = getGuestSessionChannel();
    const updates = [cartPickerInvalidated, guestCartReloadRequested, studioCartSettled, "pageshow"];
    updates.forEach((event) => window.addEventListener(event, schedule));
    window.addEventListener(studioCartRingAdded, onAdded);
    window.addEventListener(accountSessionChanged, reset);
    accountChannel?.addEventListener("message", onAccount);
    guestChannel?.addEventListener("message", onGuest);
    refresh();
    return () => {
      window.clearTimeout(timer);
      request?.abort();
      updates.forEach((event) => window.removeEventListener(event, schedule));
      window.removeEventListener(studioCartRingAdded, onAdded);
      window.removeEventListener(accountSessionChanged, reset);
      accountChannel?.removeEventListener("message", onAccount);
      guestChannel?.removeEventListener("message", onGuest);
    };
  }, [scope, pathname]);
  return state && state.scope === scope ? state.ids.length : 0;
}
