"use client";

import { exactCheckoutDraftIds, readCartSelection } from "@/lib/catalog/studio-retail";
import { loadGuestCart } from "@/lib/catalog/guest-cart-client";
import { canResumeGuestCheckout, clearGuestCheckout } from "@/lib/catalog/guest-checkout-return";
import { readStudioCheckout, studioCartSettled, waitForStudioCart } from "@/components/shop/designer/studio-cart-add";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { accountClient, AccountRequestError, accountSessionChanged, getAccountSessionChannel, recoverCheckoutAccountSession, withAccountSessionLock, withCurrentAccountSession } from "@/lib/account-client";
import { canSelectAccountRing, retainCartSelection, toggleCartSelection } from "@/lib/catalog/cart-selection";
import { readLargeCartEditSelection } from "@/lib/catalog/cart-edit-selection";
import { CartRemovalScopeChanged, cartRemovalMessage, removeCartSelection } from "@/lib/catalog/cart-removal";
import {
  accountCartDuplicateInput, accountCartDuplicateResult, accountCartRemoveInput, accountCartRemoveResult,
  accountCartReviewInput, accountCartReviewResult,
  accountCartViewSchema, cartClaimResultSchema, guestClaimPreviewSchema,
  type AccountCartReview, type AccountCartView, type GuestClaimPreview,
} from "@/lib/catalog/account-cart";
import { getGuestSessionChannel, guestSessionChanged } from "@/lib/guest-session-client";
import { guestOrderSyncRequired } from "@/lib/guest-order-sync";
import { guestCartClaimConflict } from "@/lib/catalog/cart-claim-conflict";
import { cartMutationScope, confirmAccountCart, confirmCartIds, notifyCartChanged, peekCartRead, readStudioCart,
  rememberAccountCartRead, watchStudioCart } from "@/lib/catalog/studio-picker-cart";
import { customerToast as toast } from "@/lib/ui/customer-toast";
import { useCartSnapshot } from "@/components/ui/use-cart-badge";
import { guestCartClaimCompleted, guestCartReloadRequested, isCompletedGuestClaim, rememberCompletedGuestClaim, withGuestCartLock } from "@/lib/catalog/guest-cart-concurrency";

const failureSchema = z.object({ error: z.string().min(1).max(250), code: z.string().optional() });
const unavailable = "The account cart is temporarily unavailable.";
const claimUncertain = "The move could not be confirmed. Refresh the carts to see where your rings were saved.";
const reviewUnavailable = "The latest estimates could not be checked. Try again.";
const copyUncertain = "The copy could not be confirmed. Refresh your cart before trying again.";
const removeUncertain = "Removal could not be confirmed. Refresh your cart before trying again.";
const accountCartPath = "/api/account/cart";
const guestClaimPath = "/api/guest/cart/claim";
type Ready = { phase: "ready"; account: AccountCartView; guest: GuestClaimPreview | null; guestError?: string };
type State = Ready | { phase: "loading" } | { phase: "signed-out" } | { phase: "error"; message: string; access?: boolean; needsGuestSync?: boolean };
type EstimateSelection = z.infer<typeof accountCartReviewInput>;
type DuplicateSelection = z.infer<typeof accountCartDuplicateInput>;
type RemoveSelection = z.infer<typeof accountCartRemoveInput>;
type Change = "copy" | "remove";

class CartRequestError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

async function cartRequest<T>(
  path: string, signal: AbortSignal, schema: z.ZodType<T>, message: string,
  command?: { claim: string } | EstimateSelection | DuplicateSelection | RemoveSelection,
) {
  const claim = command && "claim" in command;
  const method = !command ? "GET" : "removeKey" in command ? "DELETE" : "POST";
  signal.throwIfAborted();
  const response = await fetch(path, {
    signal, method, credentials: "same-origin", cache: "no-store", redirect: "error",
    headers: claim ? { "X-Cart-Claim-Review": command.claim } : command ? { "Content-Type": "application/json" } : undefined,
    body: command && !claim ? JSON.stringify(command) : undefined,
  }).catch(() => { throw new Error(message); });
  signal.throwIfAborted();
  const body: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const failure = failureSchema.safeParse(body);
    throw new CartRequestError(failure.success ? failure.data.error : message, response.status, failure.data?.code);
  }
  const value = schema.safeParse(body);
  if (!value.success) throw new Error(message);
  return value.data;
}

async function claimReviewedGuestCart(claimKey: string, revision: string, signal: AbortSignal, owner?: string) {
  const claim = `${claimKey}.${revision}`;
  return withGuestCartLock(signal, async () => {
    if (isCompletedGuestClaim(revision)) throw new CartRequestError("Your guest cart was already moved. Your account cart is up to date.", 409, "CART_ALREADY_CLAIMED");
    const actor = cartMutationScope("account", owner);
    await cartRequest(guestClaimPath, signal, z.null(), claimUncertain, { claim });
    const result = await cartRequest("/api/account/cart/claim", signal, cartClaimResultSchema, claimUncertain, { claim });
    confirmAccountCart(actor, result);
    rememberCompletedGuestClaim(revision, result.guest.revision);
    return { ...result, guest: { items: result.guest.items } };
  });
}

async function restoreGuestCheckout(account: AccountCartView, signal: AbortSignal, confirmed: boolean, owner: string) {
  const query = new URLSearchParams(window.location.search);
  const raw = query.getAll("ring");
  const ids = exactCheckoutDraftIds(raw);
  const missing = ids.filter((id) => !account.cart.items.some(({ draftId }) => draftId === id));
  const { claimKey } = account;
  if (query.get("resume") !== "guest" || query.has("purchase") || !ids.length ||
      ids.length !== raw.length || !missing.length || !claimKey ||
      (!confirmed && !canResumeGuestCheckout(ids))) return account;

  return withAccountSessionLock(async () => {
    const preview = await cartRequest(guestClaimPath, signal, guestClaimPreviewSchema, claimUncertain);
    if (!preview.revision) return account;
    const guest = await loadGuestCart(signal);
    if (!missing.every((id) => guest.items.some(({ draftId }) => draftId === id))) return account;
    try {
      const result = await claimReviewedGuestCart(claimKey, preview.revision, signal, owner);
      if (ids.every((id) => result.cart.items.some(({ draftId }) => draftId === id))) clearGuestCheckout();
      return result;
    } catch (error) {
      if (error instanceof CartRequestError && ["changed", "CART_CLAIM_IN_PROGRESS", "CART_ALREADY_CLAIMED"].includes(error.code ?? "")) {
        return cartRequest(accountCartPath, signal, accountCartViewSchema, unavailable);
      }
      throw error;
    }
  });
}

export function useAccountCart(checkoutOnly = false) {
  const sharedCart = useCartSnapshot();
  const current = useRef<AbortController | null>(null);
  const [initial] = useState(() => checkoutOnly ? undefined : peekCartRead());
  const [state, setState] = useState<State>(initial?.scope === "account" ? { phase: "ready", account: initial.cart, guest: null }
    : initial?.scope === "guest" ? { phase: "signed-out" } : { phase: "loading" });
  const [claiming, setClaiming] = useState(false);
  const [changing, setChanging] = useState<Change | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean; focus?: boolean; needsGuestSync?: boolean } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [review, setReview] = useState<AccountCartReview | null>(null);
  const [reviewError, setReviewError] = useState<{ message: string; refreshCart: boolean; needsGuestSync?: boolean } | null>(null);
  const chooseStudioRings = useRef(true);
  const owner = useRef(initial?.scope === "account" ? initial.owner : undefined);
  const lastReady = useRef<Ready | undefined>(undefined);
  const [refreshing, setRefreshing] = useState(initial?.scope === "account");
  useEffect(() => { lastReady.current = state.phase === "ready" ? state : undefined; }, [state]);
  useEffect(() => {
    const value = sharedCart.value;
    if (checkoutOnly || sharedCart.status !== "ready" || !value || value.scope !== "account" ||
      value.owner !== owner.current || current.current || state.phase !== "ready" || state.account === value.cart) return;
    setState({ ...state, account: value.cart });
    setSelected((previous) => retainCartSelection(previous, value.cart.cart.items.filter(canSelectAccountRing)));
    setReview(null);
  }, [checkoutOnly, sharedCart, state, refreshing, claiming, changing]);

  const refresh = useCallback(async (savedDraftId?: string, confirmGuestCheckout = false, resetSession = false) => {
    if (!checkoutOnly && current.current && !resetSession) return;
    let retain = !checkoutOnly && !resetSession && Boolean(lastReady.current);
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    if (resetSession) {
      owner.current = undefined;
      lastReady.current = undefined;
      if (!checkoutOnly) chooseStudioRings.current = false;
    }
    if (!retain) {
      setSelected([]);
      setState({ phase: "loading" });
    }
    setRefreshing(retain);
    setClaiming(false);
    setChanging(null);
    setFeedback(null);
    setReviewing(false);
    setReview(null);
    setReviewError(null);
    try {
      const session = checkoutOnly ? await withCurrentAccountSession(async (currentSession) => currentSession) : await accountClient.session();
      signal.throwIfAborted();
      if (session.state === "signed-out") {
        owner.current = undefined;
        setSelected([]);
        setState({ phase: "signed-out" });
        return;
      }
      if (owner.current !== session.account.id) {
        retain = false;
        owner.current = session.account.id;
        if (!checkoutOnly) {
          setSelected([]);
          setState({ phase: "loading" });
        }
      }
      await waitForStudioCart();
      const cartRevision = watchStudioCart();
      const loadCart = () => cartRequest(accountCartPath, signal, accountCartViewSchema, unavailable);
      const shared = await readStudioCart(Boolean(savedDraftId || confirmGuestCheckout || retain)).catch(() => undefined);
      signal.throwIfAborted();
      const loaded = shared?.scope === "account" && shared.owner === session.account.id ? shared.cart : await loadCart().catch(async (error: unknown) => {
        if (!(error instanceof CartRequestError) || error.status !== 401) throw error;
        const recovered = checkoutOnly ? await recoverCheckoutAccountSession() : await accountClient.recoverSession();
        signal.throwIfAborted();
        if (recovered.state !== "signed-in" || recovered.account.id !== session.account.id) throw error;
        return loadCart();
      });
      const account = checkoutOnly ? await restoreGuestCheckout(loaded, signal, confirmGuestCheckout, session.account.id) : loaded;
      if (!signal.aborted) rememberAccountCartRead(session.account.id, account, cartRevision);
      const next: Ready = { phase: "ready", account, guest: null };
      if (!checkoutOnly && account.claimKey) {
        try {
          const guest = await cartRequest(guestClaimPath, signal, guestClaimPreviewSchema, "The guest cart could not be checked.");
          next.guest = isCompletedGuestClaim(guest.revision) ? { items: guest.items } : guest;
        } catch (error) {
          next.guestError = error instanceof Error ? error.message : "The guest cart could not be checked.";
        }
      }
      if (!signal.aborted) {
        setState(next);
        const eligible = account.cart.items.filter((item) => item.reviewKey);
        if (checkoutOnly || chooseStudioRings.current && !resetSession) {
          chooseStudioRings.current = false;
          const purchase = readStudioCheckout();
          const requested = new URLSearchParams(window.location.search).getAll("ring");
          const selectable = checkoutOnly ? eligible : account.cart.items.filter(canSelectAccountRing);
          const editReturn = !checkoutOnly && !purchase
            ? readLargeCartEditSelection({ scope: "account", cartId: account.cart.id }, selectable) : undefined;
          const restored = purchase && !purchase.error
            ? purchase.draftIds.filter((id) => eligible.some(({ draftId }) => draftId === id))
            : editReturn?.selected ?? readCartSelection(selectable);
          setSelected(restored);
          if (!checkoutOnly && !purchase && (editReturn?.incomplete ?? restored.length !== requested.length)) {
            setFeedback({ message: "Some rings from your previous selection aren’t available in this account cart. Review the selection before checkout." });
          }
        } else {
          const sameCart = lastReady.current?.account.cart.id === account.cart.id;
          setSelected((previous) => sameCart ? retainCartSelection(previous, account.cart.items.filter(canSelectAccountRing)) : []);
        }
        if (savedDraftId && account.cart.items.some(({ draftId }) => draftId === savedDraftId)) {
          toast.success("A copy of the shared design was added to your cart.", { id: `cart-import:${savedDraftId}` });
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      const access = (error instanceof CartRequestError || error instanceof AccountRequestError) &&
        (error.status === 401 || error.status === 403);
      if (retain && !access) setFeedback({ error: true, message: "Couldn't refresh your cart. Try again." });
      else {
        setSelected([]);
        setState({ phase: "error", message: error instanceof Error ? error.message : unavailable, access,
          needsGuestSync: error instanceof CartRequestError && error.code === guestOrderSyncRequired });
      }
    } finally {
      if (current.current === controller) {
        current.current = null;
        setRefreshing(false);
      }
    }
  }, [checkoutOnly]);

  useEffect(() => {
    const account = getAccountSessionChannel();
    const guest = getGuestSessionChannel();
    const resetAccount = () => { void refresh(undefined, false, true); };
    const onAccount = ({ data }: MessageEvent<unknown>) => { if (data === accountSessionChanged) resetAccount(); };
    const onGuest = ({ data }: MessageEvent<unknown>) => {
      if (data === guestSessionChanged) void refresh(undefined, false, true);
      if (data === guestCartClaimCompleted) reloadAccountCart();
    };
    function reloadAccountCart() {
      if (current.current) return;
      void accountClient.session().then((session) => {
        if (session.state === "signed-in" && !current.current) return refresh();
      }).catch(() => undefined);
    }
    void refresh();
    const onStudioCart = () => { if (!current.current) void refresh(); };
    window.addEventListener(studioCartSettled, onStudioCart);
    window.addEventListener(guestCartReloadRequested, reloadAccountCart);
    window.addEventListener(accountSessionChanged, resetAccount);
    account?.addEventListener("message", onAccount);
    guest?.addEventListener("message", onGuest);
    return () => {
      current.current?.abort();
      current.current = null;
      window.removeEventListener(studioCartSettled, onStudioCart);
      window.removeEventListener(guestCartReloadRequested, reloadAccountCart);
      window.removeEventListener(accountSessionChanged, resetAccount);
      account?.removeEventListener("message", onAccount);
      guest?.removeEventListener("message", onGuest);
    };
  }, [refresh]);

  async function claim() {
    if (state.phase !== "ready" || current.current || !state.account.claimKey || !state.guest?.revision || feedback?.error) return false;
    const claim = `${state.account.claimKey}.${state.guest.revision}`;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setClaiming(true);
    setFeedback(null);
    setReview(null);
    setReviewError(null);
    try {
      const [claimKey, revision] = claim.split(".");
      const result = await withAccountSessionLock(() => claimReviewedGuestCart(claimKey, revision, signal, owner.current));
      if (signal.aborted) return false;
      setState({ ...state, account: result, guest: result.guest });
      setSelected((previous) => retainCartSelection(previous, result.cart.items.filter(canSelectAccountRing)));
      const moved = result.moved ? `${result.moved} ${result.moved === 1 ? "ring was" : "rings were"} moved to your account cart.` : "No rings could be moved.";
      const repriced = result.repriced ? ` Updated estimates for ${result.repriced} ${result.repriced === 1 ? "ring" : "rings"}.` : "";
      const remaining = result.guest.items.length ? " The remaining rings are still in this guest cart." : "";
      if (result.moved) toast.success(moved + repriced + remaining);
      else toast.info(moved + remaining);
      return true;
    } catch (error) {
      if (signal.aborted) return false;
      notifyCartChanged();
      if (error instanceof CartRequestError && (error.code === "changed" || guestCartClaimConflict(error.code ?? ""))) {
        current.current = null;
        await refresh();
        if (error.code !== "changed") setFeedback({ message: error.message });
      } else setFeedback({ error: true, message: error instanceof Error ? error.message : claimUncertain,
        needsGuestSync: error instanceof CartRequestError && error.code === guestOrderSyncRequired });
      return false;
    } finally {
      if (current.current === controller) {
        current.current = null;
        setClaiming(false);
      }
    }
  }

  async function changeRing(action: Change, draftId: string) {
    if (action === "remove") return removeRings([draftId]);
    if (state.phase !== "ready" || current.current || feedback?.error) return;
    const item = state.account.cart.items.find((candidate) => candidate.draftId === draftId);
    const copyKey = item?.duplicateKey;
    if (!item || !copyKey) return;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setChanging("copy");
    setFeedback(null);
    setReview(null);
    setReviewError(null);
    try {
      const actor = cartMutationScope("account", owner.current);
      const { account, copiedDraftId, repriced } = await withAccountSessionLock(async () => {
        const result = await cartRequest(`${accountCartPath}/duplicate`, signal, accountCartDuplicateResult, copyUncertain,
          { draftId, duplicateKey: copyKey, requestId: crypto.randomUUID() });
        const copied = result.cart.items.find((candidate) => candidate.draftId === result.copiedDraftId);
        if (!copied || copied.draftId === draftId) throw new Error(copyUncertain);
        return { account: result, copiedDraftId: copied.draftId, repriced: copied.estimatedPrice !== item.estimatedPrice };
      });
      if (signal.aborted) return;
      confirmCartIds(actor, { add: [copiedDraftId] });
      setState({ ...state, account });
      setSelected((previous) => retainCartSelection(previous, account.cart.items.filter(canSelectAccountRing)));
      if (repriced) setFeedback({ message: "Ring copied to your cart with an updated estimate." });
      else toast.success("Ring copied to your cart.", { id: `cart-copy:${copiedDraftId}` });
    } catch (error) {
      if (!signal.aborted) {
        notifyCartChanged();
        setFeedback({ error: true, message: error instanceof Error ? error.message : copyUncertain });
      }
    } finally {
      if (current.current === controller) {
        current.current = null;
        setChanging(null);
      }
    }
  }

  async function removeRings(ids: readonly string[]) {
    if (checkoutOnly || state.phase !== "ready" || current.current || feedback?.error ||
        !ids.length || ids.some((id) => !state.account.cart.items.some((item) => item.draftId === id && item.removeKey))) return false;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setChanging("remove");
    setFeedback(null);
    setReview(null);
    setReviewError(null);
    try {
      const session = await accountClient.session();
      if (session.state !== "signed-in" || session.account.id !== owner.current) throw new CartRemovalScopeChanged();
      const actor = cartMutationScope("account", session.account.id);
      const result = await withAccountSessionLock(() => removeCartSelection({
        ids, initial: state.account, signal, view: ({ cart }) => cart,
        canRemove: ({ cart }, id) => cart.items.some((item) => item.draftId === id && item.removeKey),
        read: (request) => cartRequest(accountCartPath, request, accountCartViewSchema, unavailable),
        remove: async ({ cart }, draftId, request) => {
          const removeKey = cart.items.find((item) => item.draftId === draftId)?.removeKey;
          if (!removeKey) throw new Error(removeUncertain);
          const receipt = await cartRequest(`${accountCartPath}/items`, request, accountCartRemoveResult, removeUncertain, { draftId, removeKey });
          if (receipt.draftId !== draftId) throw new Error(removeUncertain);
          return receipt;
        },
        failure: (error) => error instanceof CartRequestError && [401, 403].includes(error.status) ? "session"
          : error instanceof CartRequestError && error.status === 409 ? "changed" : "stop",
      }));
      signal.throwIfAborted();
      setState({ ...state, account: result.cart });
      confirmCartIds(actor, { remove: ids.filter((id) => !result.cart.cart.items.some(({ draftId }) => draftId === id)) });
      setSelected((previous) => retainCartSelection(previous, result.cart.cart.items.filter(canSelectAccountRing)));
      setFeedback({ message: cartRemovalMessage(result.removed, result.failed) + (result.refreshRequired ? ` ${removeUncertain}` : ""),
        error: result.refreshRequired, focus: true });
      return !result.failed && !result.refreshRequired;
    } catch (error) {
      if (signal.aborted) return false;
      notifyCartChanged();
      if (error instanceof CartRemovalScopeChanged) void refresh(undefined, false, true);
      else setFeedback({ error: true, focus: true, message: removeUncertain });
      return false;
    } finally {
      if (current.current === controller) {
        current.current = null;
        setChanging(null);
      }
    }
  }

  function toggleSelection(draftId: string) {
    if (current.current || state.phase !== "ready" || reviewError?.refreshCart) return;
    const eligible = state.account.cart.items.filter(checkoutOnly ? (item) => Boolean(item.reviewKey) : canSelectAccountRing);
    setSelected((previous) => toggleCartSelection(previous, draftId, eligible));
    setReview(null);
    setReviewError(null);
  }

  function selectAll(ids: readonly string[]) {
    if (!checkoutOnly && !current.current && state.phase === "ready") {
      setSelected((previous) => retainCartSelection([...previous, ...ids], state.account.cart.items.filter(canSelectAccountRing)));
    }
  }

  function clearSelection() {
    if (!checkoutOnly && !current.current) setSelected([]);
  }

  async function checkEstimates() {
    if (current.current || state.phase !== "ready" || !exactCheckoutDraftIds(selected).length || reviewError?.refreshCart || feedback?.error) return;
    const selection = state.account.cart.items.flatMap(({ draftId, reviewKey }) =>
      reviewKey && selected.includes(draftId) ? [{ draftId, reviewKey }] : []);
    if (selection.length !== selected.length) return;

    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setReviewing(true);
    setReview(null);
    setReviewError(null);
    try {
      const result = await cartRequest(accountCartPath, signal, accountCartReviewResult, reviewUnavailable, { selected: selection });
      if (!signal.aborted) setReview(result);
    } catch (error) {
      if (!signal.aborted) setReviewError({
        message: error instanceof Error ? error.message : reviewUnavailable,
        refreshCart: error instanceof CartRequestError && [401, 409].includes(error.status),
        needsGuestSync: error instanceof CartRequestError && error.code === guestOrderSyncRequired,
      });
    } finally {
      if (current.current === controller) {
        current.current = null;
        setReviewing(false);
      }
    }
  }

  const previewPrice = useCallback((draftId: string, signal: AbortSignal) => {
    const item = state.phase === "ready" ? state.account.cart.items.find((entry) => entry.draftId === draftId) : undefined;
    if (!item?.reviewKey) return Promise.resolve(undefined);
    return cartRequest(accountCartPath, signal, accountCartReviewResult, reviewUnavailable,
      { selected: [{ draftId, reviewKey: item.reviewKey }], preview: true });
  }, [state]);

  return { state, refresh, refreshing, claim, claiming, changeRing, changing, feedback, selected, review, reviewing, reviewError,
    toggleSelection, selectAll, clearSelection, removeRings, checkEstimates, previewPrice };
}
