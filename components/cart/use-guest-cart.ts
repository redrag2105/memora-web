"use client";

import { readStudioSelection } from "@/lib/catalog/studio-retail";
import { readStudioCheckout, studioCartSettled, waitForStudioCart } from "@/components/shop/designer/studio-cart-add";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  abandonGuestCart, changeGuestCartItem, duplicateGuestCartItem, GuestCartRequestError,
  loadGuestCart, loadGuestCartDraft, reviewGuestCart,
} from "@/lib/catalog/guest-cart-client";
import { canEditPlainGuestDraft, isSameGuestCartItem, type GuestCart as Cart, type GuestCartItem } from "@/lib/catalog/guest-cart";
import {
  ensureGuestSession, getGuestSessionChannel, guestSessionChanged, restartGuestSession,
} from "@/lib/guest-session-client";

type State =
  | { phase: "loading" }
  | { phase: "ready"; cart: Cart }
  | { phase: "error"; message: string; recovery: "retry" | "cart-expired" | "guest-expired" };

const unavailable = "The guest cart is temporarily unavailable.";
export const guestCartCheckIssueLabels = {
  PRICE_CHANGED: "The estimate has changed. Refresh this ring’s estimate.",
  REPRICING_FAILED: "An estimate is unavailable for this selection.",
  DRAFT_NOT_IN_CART: "This ring is no longer in the cart. Refresh the guest cart.",
};
export const guestCartPendingLabels = {
  size: "Updating estimate…",
  remove: "Removing ring…",
  duplicate: "Duplicating ring…",
  abandon: "Emptying guest cart…",
  review: "Checking estimates…",
};
type Action = keyof typeof guestCartPendingLabels;
type Change =
  | { kind: "size"; item: GuestCartItem; size: number }
  | { kind: "duplicate" | "remove"; item: GuestCartItem }
  | { kind: "abandon"; cartId: string };
const changeSuccess = {
  size: "Ring estimate updated.",
  remove: "Ring removed.",
  duplicate: "Ring copied to your cart.",
  abandon: "Guest cart cleared.",
};
type SizeEditor =
  | { phase: "loading"; draftId: string }
  | { phase: "ready"; draftId: string; item: GuestCartItem }
  | { phase: "error"; draftId: string; message: string; refreshCart: boolean };

function cartError(error: unknown): State {
  const code = error instanceof GuestCartRequestError ? error.code : undefined;
  return {
    phase: "error",
    message: error instanceof GuestCartRequestError ? error.message : unavailable,
    recovery: code === "guest-expired" || code === "cart-expired" ? code : "retry",
  };
}

export function useGuestCart() {
  const active = useRef<AbortController | null>(null);
  const editorRequest = useRef<AbortController | null>(null);
  const [state, setState] = useState<State>({ phase: "loading" });
  const [pending, setPending] = useState<Action | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [review, setReview] = useState<Awaited<ReturnType<typeof reviewGuestCart>> | null>(null);
  const [sizeEditor, setSizeEditor] = useState<SizeEditor | null>(null);
  const chooseStudioRings = useRef(true);

  const closeSize = useCallback(() => {
    editorRequest.current?.abort();
    editorRequest.current = null;
    setSizeEditor(null);
  }, []);

  const load = useCallback(async (session: "ensure" | "restart" | "current", savedDraftId?: string) => {
    active.current?.abort();
    closeSize();
    const controller = new AbortController();
    active.current = controller;
    setFeedback(null);
    setPending(null);
    setSelected([]);
    setReview(null);
    setState({ phase: "loading" });
    try {
      await waitForStudioCart();
      if (session === "ensure") await ensureGuestSession(controller.signal);
      if (session === "restart") await restartGuestSession(controller.signal);
      const cart = await loadGuestCart(controller.signal);
      if (active.current === controller) {
        setState({ phase: "ready", cart });
        if (chooseStudioRings.current) {
          chooseStudioRings.current = false;
          const purchase = readStudioCheckout();
          setSelected(purchase && !purchase.error
            ? purchase.draftIds.filter((id) => cart.items.some(({ draftId }) => draftId === id))
            : readStudioSelection(cart.items));
        }
        if (savedDraftId && cart.items.some(({ draftId }) => draftId === savedDraftId)) {
          setFeedback({ text: "A copy of the shared design was added to your cart." });
        }
      }
    } catch (error) {
      if (active.current === controller && !controller.signal.aborted) setState(cartError(error));
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, [closeSize]);

  useEffect(() => {
    void load("ensure");
    const onStudioCart = () => { if (!active.current) void load("current"); };
    window.addEventListener(studioCartSettled, onStudioCart);
    const channel = getGuestSessionChannel();
    function onSessionChange(event: MessageEvent<unknown>) {
      if (event.data === guestSessionChanged) void load("current");
    }
    channel?.addEventListener("message", onSessionChange);
    return () => {
      channel?.removeEventListener("message", onSessionChange);
      window.removeEventListener(studioCartSettled, onStudioCart);
      active.current?.abort();
      active.current = null;
      editorRequest.current?.abort();
      editorRequest.current = null;
    };
  }, [load]);

  async function change(action: Change) {
    if (active.current || editorRequest.current || state.phase !== "ready") return;
    if (action.kind === "abandon" && (state.cart.id !== action.cartId || !state.cart.items.length)) return;
    const controller = new AbortController();
    active.current = controller;
    setFeedback(null);
    setPending(action.kind);
    let confirmed = false;
    try {
      if (action.kind === "abandon") await abandonGuestCart(action.cartId, controller.signal);
      else if (action.kind === "duplicate") await duplicateGuestCartItem(state.cart.id, action.item, controller.signal);
      else await changeGuestCartItem(action.item, controller.signal, action.kind === "size" ? action.size : undefined);
      confirmed = true;
      const cart = await loadGuestCart(controller.signal);
      if (active.current !== controller) return;
      if (action.kind === "abandon" && cart.id === action.cartId) {
        throw new Error("The closed guest cart was returned as active.");
      }
      setState({ phase: "ready", cart });
      closeSize();
      setReview(null);
      setSelected((previous) => previous.filter((id) => cart.items.some(({ draftId }) => id === draftId)));
      setFeedback({ text: changeSuccess[action.kind] });
    } catch (error) {
      if (active.current !== controller || controller.signal.aborted) return;
      if (!confirmed && error instanceof GuestCartRequestError && ["invalid-selection", "rate-limit"].includes(error.code)) {
        setFeedback({ error: true, text: error.message });
      } else {
        const result = cartError(error);
        setState(confirmed && result.phase === "error"
          ? { ...result, message: "The change was confirmed. Refresh to see the updated cart." }
          : result);
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(null);
      }
    }
  }

  async function openSize(draftId: string) {
    if (active.current || state.phase !== "ready") return;
    const { cart } = state;
    const previous = cart.items.find((item) => item.draftId === draftId);
    if (!previous || !canEditPlainGuestDraft(previous)) return;
    editorRequest.current?.abort();
    const controller = new AbortController();
    editorRequest.current = controller;
    setSizeEditor({ phase: "loading", draftId });
    setFeedback(null);
    try {
      const item = await loadGuestCartDraft(cart.id, draftId, controller.signal);
      if (editorRequest.current !== controller) return;
      const items = cart.items.map((current) => current.draftId === draftId ? item : current);
      setState({ phase: "ready", cart: {
        ...cart, items, totalEstimatedPrice: items.reduce((total, current) => total + current.estimatedPrice, 0),
      } });
      if (!isSameGuestCartItem(previous, item)) setReview(null);
      setSizeEditor({ phase: "ready", draftId, item });
    } catch (error) {
      if (editorRequest.current !== controller || controller.signal.aborted) return;
      if (error instanceof GuestCartRequestError && ["guest-expired", "cart-expired"].includes(error.code)) {
        closeSize();
        setState(cartError(error));
        return;
      }
      setSizeEditor({
        phase: "error", draftId,
        message: error instanceof GuestCartRequestError ? error.message : unavailable,
        refreshCart: error instanceof GuestCartRequestError && error.code === "changed",
      });
    } finally {
      if (editorRequest.current === controller) editorRequest.current = null;
    }
  }

  function saveSize(event: FormEvent<HTMLFormElement>, draftId: string) {
    event.preventDefault();
    if (sizeEditor?.phase !== "ready" || sizeEditor.draftId !== draftId) return;
    const size = Number(new FormData(event.currentTarget).get("targetSize"));
    if (!Number.isFinite(size) || size <= 0) {
      setFeedback({ error: true, text: "Enter a valid target size." });
      return;
    }
    void change({ kind: "size", item: sizeEditor.item, size });
  }

  async function checkEstimates() {
    if (active.current || editorRequest.current || state.phase !== "ready" || !selected.length) return;
    const controller = new AbortController();
    active.current = controller;
    setFeedback(null);
    setReview(null);
    setPending("review");
    try {
      const result = await reviewGuestCart(state.cart, selected, controller.signal);
      if (active.current === controller) setReview(result);
    } catch (error) {
      if (active.current !== controller || controller.signal.aborted) return;
      if (error instanceof GuestCartRequestError && ["changed", "guest-expired", "cart-expired"].includes(error.code)) {
        setState(cartError(error));
      } else {
        setFeedback({ error: true, text: error instanceof GuestCartRequestError ? error.message : unavailable });
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(null);
      }
    }
  }

  function toggleSelection(draftId: string) {
    if (active.current || editorRequest.current) return;
    setSelected((previous) => {
      if (previous.includes(draftId)) return previous.filter((id) => id !== draftId);
      return previous.length < 2 ? [...previous, draftId] : previous;
    });
    setReview(null);
  }

  const previewPrice = useCallback((draftId: string, signal: AbortSignal) => state.phase === "ready"
    ? reviewGuestCart(state.cart, [draftId], signal, true) : Promise.resolve(undefined), [state]);

  return { state, pending, feedback, selected, review, sizeEditor, load, change, openSize, closeSize, saveSize, checkEstimates, toggleSelection, previewPrice };
}
