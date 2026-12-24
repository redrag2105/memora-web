"use client";

import { exactCheckoutDraftIds, readCartSelection } from "@/lib/catalog/studio-retail";
import { retainCartSelection, toggleCartSelection } from "@/lib/catalog/cart-selection";
import { readLargeCartEditSelection } from "@/lib/catalog/cart-edit-selection";
import { CartRemovalScopeChanged, cartRemovalMessage, removeCartSelection } from "@/lib/catalog/cart-removal";
import { readStudioCheckout, studioCartSettled, waitForStudioCart } from "@/components/shop/designer/studio-cart-add";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  abandonGuestCart, changeGuestCartItem, duplicateGuestCartItem, GuestCartRequestError,
  guestCartSession, loadGuestCart, loadGuestCartDraft, reviewGuestCart,
} from "@/lib/catalog/guest-cart-client";
import { canEditPlainGuestDraft, isSameGuestCartItem, type GuestCart as Cart, type GuestCartItem } from "@/lib/catalog/guest-cart";
import { cartMutationScope, confirmCartIds, notifyCartChanged, peekCartRead, readStudioCart, rememberGuestCartRead, watchStudioCart } from "@/lib/catalog/studio-picker-cart";
import { useCartSnapshot } from "@/components/ui/use-cart-badge";
import { customerToast as toast } from "@/lib/ui/customer-toast";
import {
  ensureGuestSession, getGuestSessionChannel, GuestSessionError, guestSessionChanged, restartGuestSession,
} from "@/lib/guest-session-client";

type State =
  | { phase: "loading" }
  | { phase: "ready"; cart: Cart }
  | { phase: "error"; message: string; recovery: "retry" | "cart-expired" | "guest-expired"; meaningful?: boolean };

const unavailable = "The guest cart is temporarily unavailable.";
export const guestCartCheckIssueLabels = {
  PRICE_CHANGED: "The estimate has changed. Refresh this ring’s estimate.",
  REPRICING_FAILED: "An estimate is unavailable for this selection.",
  DRAFT_NOT_IN_CART: "This ring is no longer in the cart. Refresh the guest cart.",
  OUT_OF_STOCK: "This material or gemstone is out of stock.",
};
export const guestCartPendingLabels = {
  size: "Updating estimate…",
  remove: "Removing ring…",
  bulkRemove: "Removing selected rings…",
  duplicate: "Duplicating ring…",
  abandon: "Emptying guest cart…",
  review: "Checking estimates…",
};
type Action = keyof typeof guestCartPendingLabels;
type Change =
  | { kind: "size"; item: GuestCartItem; size: number }
  | { kind: "duplicate"; item: GuestCartItem }
  | { kind: "remove"; item: GuestCartItem }
  | { kind: "abandon"; cartId: string };
const changeSuccess = {
  size: "Ring estimate updated.",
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
    message: error instanceof GuestCartRequestError || error instanceof GuestSessionError ? error.message : unavailable,
    recovery: code === "guest-expired" || code === "cart-expired" ? code : "retry",
    meaningful: error instanceof GuestCartRequestError && (code === "uncertain" || error.status === 401 || error.status === 403),
  };
}

export function useGuestCart(preserveOnRefresh = false) {
  const sharedCart = useCartSnapshot();
  const active = useRef<AbortController | null>(null);
  const editorRequest = useRef<AbortController | null>(null);
  const [state, setState] = useState<State>(() => {
    const cached = preserveOnRefresh ? peekCartRead() : undefined;
    return cached?.scope === "guest" ? { phase: "ready", cart: cached.cart } : { phase: "loading" };
  });
  const [pending, setPending] = useState<Action | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean; focus?: boolean } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [review, setReview] = useState<Awaited<ReturnType<typeof reviewGuestCart>> | null>(null);
  const [sizeEditor, setSizeEditor] = useState<SizeEditor | null>(null);
  const chooseStudioRings = useRef(true);
  const lastCart = useRef<Cart | undefined>(undefined);
  const [refreshing, setRefreshing] = useState(state.phase === "ready");
  const [refreshFailed, setRefreshFailed] = useState(false);
  useEffect(() => { lastCart.current = state.phase === "ready" ? state.cart : undefined; }, [state]);
  useEffect(() => {
    const value = sharedCart.value;
    if (!preserveOnRefresh || sharedCart.status !== "ready" || !value || value.scope !== "guest" ||
      active.current || editorRequest.current || sizeEditor || state.phase !== "ready" || state.cart === value.cart ||
      value.owner !== guestCartSession(state.cart)?.owner) return;
    setState({ phase: "ready", cart: value.cart });
    setSelected((previous) => retainCartSelection(previous, value.cart.items));
    setReview(null);
  }, [preserveOnRefresh, sharedCart, state, pending, refreshing, sizeEditor]);

  const closeSize = useCallback(() => {
    editorRequest.current?.abort();
    editorRequest.current = null;
    setSizeEditor(null);
  }, []);

  const load = useCallback(async (session: "ensure" | "restart" | "current", savedDraftId?: string, resetSession = false) => {
    if (preserveOnRefresh && active.current && !resetSession) return;
    const prior = preserveOnRefresh && session !== "restart" && !resetSession ? lastCart.current : undefined;
    active.current?.abort();
    closeSize();
    const controller = new AbortController();
    active.current = controller;
    setFeedback(null);
    setPending(null);
    if (!prior) setSelected([]);
    setReview(null);
    if (!prior) setState({ phase: "loading" });
    if (resetSession || session === "restart") {
      lastCart.current = undefined;
      if (preserveOnRefresh) chooseStudioRings.current = false;
    }
    setRefreshing(Boolean(prior));
    setRefreshFailed(false);
    try {
      await waitForStudioCart();
      const owner = session === "ensure" ? await ensureGuestSession(controller.signal) : guestCartSession(prior)?.owner;
      if (session === "restart") await restartGuestSession(controller.signal);
      const cartRevision = watchStudioCart();
      const cached = peekCartRead();
      const shared = preserveOnRefresh && !savedDraftId && session !== "restart" &&
        cached?.scope === "guest" && cached.owner === owner ? await readStudioCart(Boolean(prior)).catch(() => undefined) : undefined;
      const cart = shared?.scope === "guest" && shared.owner === owner ? shared.cart : await loadGuestCart(controller.signal);
      if (active.current === controller) {
        rememberGuestCartRead(cart, cartRevision);
        setState({ phase: "ready", cart });
        if (chooseStudioRings.current) {
          chooseStudioRings.current = false;
          const purchase = readStudioCheckout();
          const requested = new URLSearchParams(window.location.search).getAll("ring");
          const editReturn = preserveOnRefresh && !purchase
            ? readLargeCartEditSelection({ scope: "guest", cartId: cart.id }, cart.items) : undefined;
          const restored = purchase && !purchase.error
            ? purchase.draftIds.filter((id) => cart.items.some(({ draftId }) => draftId === id))
            : editReturn?.selected ?? readCartSelection(cart.items);
          setSelected(restored);
          if (preserveOnRefresh && !purchase && (editReturn?.incomplete ?? restored.length !== requested.length)) {
            setFeedback({ text: "Some rings from your previous selection aren’t available in this guest cart. Review the selection before checkout." });
          }
        } else if (prior?.id === cart.id) setSelected((previous) => retainCartSelection(previous, cart.items));
        else setSelected([]);
        if (savedDraftId && cart.items.some(({ draftId }) => draftId === savedDraftId)) {
          toast.success("A copy of the shared design was added to your cart.", { id: `cart-import:${savedDraftId}` });
        }
      }
    } catch (error) {
      if (active.current !== controller || controller.signal.aborted) return;
      const next = cartError(error);
      const keep = prior && next.phase === "error" && next.recovery === "retry" &&
        !(error instanceof GuestCartRequestError && (error.status === 401 || error.status === 403));
      if (keep) setRefreshFailed(true);
      else {
        setSelected([]);
        setState(next);
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setRefreshing(false);
      }
    }
  }, [closeSize, preserveOnRefresh]);

  useEffect(() => {
    void load("ensure");
    const onStudioCart = () => { if (!active.current) void load("current"); };
    window.addEventListener(studioCartSettled, onStudioCart);
    const channel = getGuestSessionChannel();
    function onSessionChange(event: MessageEvent<unknown>) {
      if (event.data === guestSessionChanged) void load("current", undefined, true);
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
    if (action.kind === "remove") return removeRings([action.item.draftId]);
    if (active.current || editorRequest.current || state.phase !== "ready" || refreshFailed) return false;
    if (action.kind === "abandon" && (state.cart.id !== action.cartId || !state.cart.items.length)) return false;
    const controller = new AbortController();
    active.current = controller;
    setFeedback(null);
    setPending(action.kind);
    let confirmed = false;
    try {
      const actor = cartMutationScope("guest", guestCartSession(state.cart)?.owner);
      if (action.kind === "abandon") await abandonGuestCart(action.cartId, controller.signal);
      else if (action.kind === "duplicate") {
        const copy = await duplicateGuestCartItem(state.cart.id, action.item, controller.signal);
        confirmCartIds(actor, { add: [copy.draftId] });
      }
      else await changeGuestCartItem(action.item, controller.signal, action.size);
      confirmed = true;
      if (action.kind !== "duplicate") confirmCartIds(actor, { remove: action.kind === "abandon" ? state.cart.items.map(({ draftId }) => draftId) : [] });
      const revision = watchStudioCart();
      const cart = await loadGuestCart(controller.signal);
      if (active.current !== controller) return false;
      if (action.kind === "abandon" && cart.id === action.cartId) {
        throw new Error("The closed guest cart was returned as active.");
      }
      setState({ phase: "ready", cart });
      rememberGuestCartRead(cart, revision);
      closeSize();
      setReview(null);
      setSelected((previous) => retainCartSelection(previous, cart.items));
      if (action.kind === "abandon") setFeedback({ text: changeSuccess.abandon, focus: true });
      else toast.success(changeSuccess[action.kind]);
      return true;
    } catch (error) {
      if (active.current !== controller || controller.signal.aborted) return false;
      notifyCartChanged();
      if (!confirmed && error instanceof GuestCartRequestError && ["invalid-selection", "rate-limit"].includes(error.code)) {
        setFeedback({ error: true, text: error.message });
      } else {
        const result = cartError(error);
        setState(confirmed && result.phase === "error"
          ? { ...result, message: "The change was confirmed. Refresh to see the updated cart.", meaningful: true }
          : result);
      }
      return false;
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(null);
      }
    }
  }

  async function removeRings(ids: readonly string[]) {
    if (!preserveOnRefresh || active.current || editorRequest.current || refreshFailed || feedback?.error ||
        state.phase !== "ready" || !ids.length) return false;
    const initial = state.cart;
    if (ids.some((id) => !initial.items.some((item) => item.draftId === id))) return false;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    closeSize();
    setPending(ids.length > 1 ? "bulkRemove" : "remove");
    setFeedback(null);
    setReview(null);
    let expiry: GuestCartRequestError | undefined;
    try {
      const actor = cartMutationScope("guest", guestCartSession(initial)?.owner);
      const result = await removeCartSelection({
        ids, initial: state.cart, signal, view: (cart) => cart, canRemove: () => true,
        read: loadGuestCart,
        remove: async (cart, id, request) => {
          const item = cart.items.find(({ draftId }) => draftId === id);
          if (!item) throw new Error(unavailable);
          await changeGuestCartItem(item, request);
          return loadGuestCart(request);
        },
        failure: (error) => {
          if (error instanceof GuestCartRequestError) {
            if (["guest-expired", "cart-expired"].includes(error.code)) { expiry = error; return "session"; }
            if (error.status === 401 || error.status === 403) return "session";
            if (error.code === "changed" && error.status === 409) return "changed";
          }
          return "stop";
        },
      });
      signal.throwIfAborted();
      setState({ phase: "ready", cart: result.cart });
      confirmCartIds(actor, { remove: ids.filter((id) => !result.cart.items.some(({ draftId }) => draftId === id)) });
      setSelected((previous) => retainCartSelection(previous, result.cart.items));
      setFeedback({ text: cartRemovalMessage(result.removed, result.failed) + (result.refreshRequired ? " Refresh your cart before trying again." : ""),
        error: result.refreshRequired, focus: true });
      return !result.failed && !result.refreshRequired;
    } catch (error) {
      if (signal.aborted) return false;
      notifyCartChanged();
      if (expiry) {
        setSelected([]);
        setState(cartError(expiry));
      } else if (error instanceof CartRemovalScopeChanged) void load("current", undefined, true);
      else setFeedback({ text: "Removal could not be confirmed. Refresh your cart before trying again.", error: true, focus: true });
      return false;
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(null);
      }
    }
  }

  async function openSize(draftId: string) {
    if (active.current || state.phase !== "ready" || refreshFailed) return;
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
    if (active.current || editorRequest.current || state.phase !== "ready" || !exactCheckoutDraftIds(selected).length ||
        retainCartSelection(selected, state.cart.items).length !== selected.length) return;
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
    if (active.current || editorRequest.current || state.phase !== "ready") return;
    setSelected((previous) => toggleCartSelection(previous, draftId, state.cart.items));
    setReview(null);
  }

  function selectAll(ids: readonly string[]) {
    if (preserveOnRefresh && !active.current && !editorRequest.current && state.phase === "ready") {
      setSelected((previous) => retainCartSelection([...previous, ...ids], state.cart.items));
    }
  }

  function clearSelection() {
    if (preserveOnRefresh && !active.current && !editorRequest.current) setSelected([]);
  }

  const previewPrice = useCallback((draftId: string, signal: AbortSignal) => state.phase === "ready"
    ? reviewGuestCart(state.cart, [draftId], signal, true) : Promise.resolve(undefined), [state]);

  return { state, pending, feedback, selected, review, sizeEditor, load, refreshing, refreshFailed, change, openSize, closeSize,
    saveSize, checkEstimates, toggleSelection, selectAll, clearSelection, removeRings, previewPrice };
}
