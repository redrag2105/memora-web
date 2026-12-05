"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  changeGuestCartItem, duplicateGuestCartItem, GuestCartRequestError, loadGuestCart, reviewGuestCart,
} from "@/lib/catalog/guest-cart-client";
import type { GuestCart as Cart, GuestCartItem } from "@/lib/catalog/guest-cart";
import { formatVND } from "@/lib/formatters";
import {
  ensureGuestSession, getGuestSessionChannel, guestSessionChanged, restartGuestSession,
} from "@/lib/guest-session-client";

type State =
  | { phase: "loading" }
  | { phase: "ready"; cart: Cart }
  | { phase: "error"; message: string; expired: boolean };

const softButton = "rounded-full border border-ring-primary/25 bg-white px-4 py-2 text-sm font-semibold hover:bg-ring-background focus-visible:outline-2 focus-visible:outline-ring-primary disabled:opacity-60";
const unavailable = "The guest cart is temporarily unavailable.";
const checkIssueLabels = {
  PRICE_CHANGED: "The estimate has changed. Refresh this ring’s estimate.",
  REPRICING_FAILED: "An estimate is unavailable for this selection.",
  DRAFT_NOT_IN_CART: "This ring is no longer in the cart. Refresh the guest cart.",
};
const pendingLabels = {
  size: "Updating estimate…",
  remove: "Removing ring…",
  duplicate: "Duplicating ring…",
  review: "Checking estimates…",
};
type Action = keyof typeof pendingLabels;
type Change = { kind: "size"; size: number } | { kind: "duplicate" | "remove" };

function cartError(error: unknown): State {
  return {
    phase: "error",
    message: error instanceof GuestCartRequestError ? error.message : unavailable,
    expired: error instanceof GuestCartRequestError && error.code === "guest-expired",
  };
}

export function GuestCart() {
  const active = useRef<AbortController | null>(null);
  const [state, setState] = useState<State>({ phase: "loading" });
  const [pending, setPending] = useState<Action | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [review, setReview] = useState<Awaited<ReturnType<typeof reviewGuestCart>> | null>(null);

  const load = useCallback(async (session: "ensure" | "restart" | "current") => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setFeedback(null);
    setPending(null);
    setSelected([]);
    setReview(null);
    setState({ phase: "loading" });
    try {
      if (session === "ensure") await ensureGuestSession(controller.signal);
      if (session === "restart") await restartGuestSession(controller.signal);
      const cart = await loadGuestCart(controller.signal);
      if (active.current === controller) setState({ phase: "ready", cart });
    } catch (error) {
      if (active.current === controller && !controller.signal.aborted) setState(cartError(error));
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, []);

  useEffect(() => {
    void load("ensure");
    const channel = getGuestSessionChannel();
    function onSessionChange(event: MessageEvent<unknown>) {
      if (event.data === guestSessionChanged) void load("current");
    }
    channel?.addEventListener("message", onSessionChange);
    return () => {
      channel?.removeEventListener("message", onSessionChange);
      active.current?.abort();
      active.current = null;
    };
  }, [load]);

  async function change(item: GuestCartItem, action: Change) {
    if (active.current || state.phase !== "ready") return;
    const controller = new AbortController();
    active.current = controller;
    setFeedback(null);
    setPending(action.kind);
    let confirmed = false;
    try {
      if (action.kind === "duplicate") await duplicateGuestCartItem(item, controller.signal);
      else await changeGuestCartItem(item, controller.signal, action.kind === "size" ? action.size : undefined);
      confirmed = true;
      const cart = await loadGuestCart(controller.signal);
      if (active.current !== controller) return;
      setState({ phase: "ready", cart });
      setReview(null);
      setSelected((previous) => previous.filter((id) => cart.items.some(({ draftId }) => id === draftId)));
      const text = action.kind === "duplicate" ? "Ring copied to your cart." :
        action.kind === "remove" ? "Ring removed." : "Ring estimate updated.";
      setFeedback({ text });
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

  function saveSize(event: FormEvent<HTMLFormElement>, item: GuestCartItem) {
    event.preventDefault();
    const size = Number(new FormData(event.currentTarget).get("targetSize"));
    if (!Number.isFinite(size) || size <= 0) {
      setFeedback({ error: true, text: "Enter a valid target size." });
      return;
    }
    void change(item, { kind: "size", size });
  }

  async function checkEstimates() {
    if (active.current || state.phase !== "ready" || !selected.length) return;
    const controller = new AbortController();
    active.current = controller;
    setFeedback(null);
    setReview(null);
    setPending("review");
    try {
      const result = await reviewGuestCart(selected, controller.signal);
      if (active.current === controller) setReview(result);
    } catch (error) {
      if (active.current !== controller || controller.signal.aborted) return;
      if (error instanceof GuestCartRequestError && ["changed", "guest-expired"].includes(error.code)) {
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

  return (
    <section aria-label="Saved rings" aria-busy={state.phase === "loading" || pending !== null} className="mt-8">
      {state.phase === "loading" && <p role="status" className="text-sm">Loading guest cart…</p>}
      {state.phase === "error" && (
        <div className="rounded-2xl border border-ring-primary/15 bg-white/60 p-5">
          <p role="alert" className="text-sm text-red-800">{state.message}</p>
          {state.expired ? (
            <>
              <p className="mt-3 text-sm">A new guest session starts with an empty cart and consultation history.</p>
              <button type="button" className={`mt-4 ${softButton}`} onClick={() => void load("restart")}>
                Start a new guest session
              </button>
            </>
          ) : (
            <button type="button" className={`mt-4 ${softButton}`} onClick={() => void load("ensure")}>
              Refresh guest cart
            </button>
          )}
        </div>
      )}
      {state.phase === "ready" && (
        <>
          {pending && <p role="status" className="mb-4 text-sm">{pendingLabels[pending]}</p>}
          {feedback && <p role={feedback.error ? "alert" : "status"} className={`mb-4 text-sm ${feedback.error ? "text-red-800" : ""}`}>
            {feedback.text}
          </p>}
          {state.cart.items.length ? (
            <>
              <ul className="space-y-4">
                {state.cart.items.map((item) => {
                  const issue = review?.isValid === false
                    ? review.issues.find(({ draftId }) => draftId === item.draftId) : undefined;
                  const included = selected.includes(item.draftId);
                  return (
                  <li key={item.draftId} className="rounded-2xl border border-ring-primary/15 bg-white/60 p-5 sm:p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-2">
                      <h2 className="max-w-full wrap-anywhere font-serif text-3xl">{item.templateName}</h2>
                      <p className="shrink-0 font-semibold">{formatVND(item.estimatedPrice)}</p>
                    </div>
                    <p className="mt-2 wrap-anywhere text-sm text-ring-primary/75">{item.materialName} · Standard size {item.standardSize} · No personalization</p>
                    <label className="mt-3 inline-flex items-center gap-2 text-sm">
                      <input
                        type="checkbox" checked={included}
                        disabled={pending !== null || (!included && selected.length === 2)}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setSelected((previous) => {
                            if (!checked) return previous.filter((id) => id !== item.draftId);
                            return previous.length < 2 && !previous.includes(item.draftId) ? [...previous, item.draftId] : previous;
                          });
                          setReview(null);
                        }}
                      />
                      Include in estimate check
                    </label>
                    {issue && <p className="mt-3 text-sm text-red-800" role="status">{checkIssueLabels[issue.code]}</p>}
                    <form onSubmit={(event) => saveSize(event, item)} method="post" className="mt-4">
                      <fieldset disabled={pending !== null} className="flex min-w-0 flex-wrap items-end gap-3">
                        <label className="grid max-w-full gap-1 text-sm font-semibold">
                          Target size
                          <input
                            key={item.targetSize}
                            className="w-28 rounded-lg border border-ring-primary/20 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-ring-primary"
                            name="targetSize" type="number" step="any" inputMode="decimal"
                            defaultValue={item.targetSize} required
                          />
                        </label>
                        <button type="submit" className={softButton}>{issue?.code === "PRICE_CHANGED" ? "Refresh estimate" : "Save size"}</button>
                        <button type="button" className={softButton} onClick={() => void change(item, { kind: "duplicate" })}>
                          Duplicate
                        </button>
                        <button
                          type="button" className={softButton}
                          onClick={() => void change(item, { kind: "remove" })}
                        >
                          Remove
                        </button>
                      </fieldset>
                    </form>
                  </li>
                  );
                })}
              </ul>
              <dl className="mt-5 flex flex-wrap justify-between gap-3 border-t border-ring-primary/20 pt-4">
                <dt className="font-semibold">Estimated total</dt>
                <dd className="font-semibold">{formatVND(state.cart.totalEstimatedPrice)}</dd>
              </dl>
              <div className="mt-5">
                <p className="mb-3 text-sm">Select one or two rings to check their latest estimates.</p>
                <button type="button" className={softButton} disabled={!selected.length || pending !== null} onClick={checkEstimates}>
                  Check latest estimates
                </button>
                {review?.isValid && <p className="mt-3 text-sm" role="status">
                  Current estimate for the selected rings · {formatVND(review.totalEstimatedPrice)}
                </p>}
                {review?.isValid === false && review.issues.some(({ code }) => code === "DRAFT_NOT_IN_CART") && (
                  <button type="button" className={`ml-3 ${softButton}`} onClick={() => void load("current")}>Refresh guest cart</button>
                )}
              </div>
            </>
          ) : <p className="text-sm">Your guest cart is empty. Choose a ring in the catalog to add it.</p>}
        </>
      )}
    </section>
  );
}
