"use client";

import { accountSignInHref } from "@/lib/account-destination";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CustomerState } from "@/components/ui/customer-feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { customerUi } from "@/lib/ui/memora-tw";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { z } from "zod";
import { MemoryFirstPhoto } from "@/components/account/memory-first-photo";
import { MemoryGrantManagement } from "@/components/account/memory-grant-management";
import { MemoryPinReset } from "@/components/account/memory-pin-reset";
import { MemoryTemplatePicker } from "@/components/account/memory-template-picker";
import { MemoryPinSettings } from "@/components/account/memory-pin-settings";
import { MemorySavedNotes } from "@/components/account/memory-saved-notes";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { memoryCardSchema, memoryPageSchema, validateMemoryPage, type MemoryCard, type MemoryPage } from "@/lib/memory-cards";
import { isEligibleForSavedNotes } from "@/lib/memory-notes";
import { isCollectionAccessIssue, readCollectionIssue, type CollectionIssue } from "@/lib/customer-collection";
import { AccountCollectionState } from "./account-collection-state";
import { MemoryCardsLoading } from "./account-list-loading";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

type Selection = { page: number; cardId?: string };
type View =
  | { state: "loading" | "signed-out" }
  | { state: "list-issue"; issue: CollectionIssue }
  | { state: "error"; unavailable?: boolean }
  | { state: "list"; result: MemoryPage }
  | { state: "detail"; card: MemoryCard };

const actionClass = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit min-w-0" });
const panelClass = customerUi.panel;
const unavailable = "Memory cards are temporarily unavailable. Please try again.";
const statuses = { ACTIVE: "Active", PENDING: "Pending activation", DISABLED: "Disabled", DELETED: "Deleted", ERASED: "Erased" };
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

async function requestMemory(selection: Selection, signal: AbortSignal): Promise<View> {
  const query = selection.cardId
    ? new URLSearchParams({ card: selection.cardId })
    : new URLSearchParams({ page: String(selection.page) });
  const path = `/api/account/memory?${query}`;
  signal = AbortSignal.any([signal, AbortSignal.timeout(12_000)]);
  const request = () => fetch(path, { credentials: "same-origin", cache: "no-store", signal });
  let response = await request();
  if (response.status === 401) {
    const session = await accountClient.recoverSession().catch(() => undefined);
    if (session?.state === "signed-in") response = await request().catch(() => response);
  }
  const payload: unknown = await response.json().catch(() => undefined);
  if (!selection.cardId) {
    if (!response.ok) return { state: "list-issue", issue: readCollectionIssue(response.status, payload) };
    try {
      return { state: "list", result: validateMemoryPage(memoryPageSchema.parse(payload), selection.page) };
    } catch {
      return { state: "list-issue", issue: "invalid" };
    }
  }
  if (response.status === 401) return { state: "signed-out" };
  if (!response.ok) {
    return { state: "error", unavailable: response.status === 403 || response.status === 404 };
  }
  const { card } = z.object({ card: memoryCardSchema }).parse(payload);
  return card.id === selection.cardId ? { state: "detail", card } : { state: "error", unavailable: true };
}

function CardStatus({ card }: { card: MemoryCard }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="font-semibold">{statuses[card.status]}</span>
      {card.isLocked && <span className="text-red-800">PIN locked</span>}
    </div>
  );
}

function MemoryActivation({ card, onActivated, onRefresh }: {
  card: MemoryCard; onActivated: (card: MemoryCard) => void; onRefresh: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function retry() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setError(undefined);
    setPending(true);
    const fallback = "Activation could not be confirmed. Refresh the card to check its latest status.";
    try {
      const response = await fetch("/api/account/memory", {
        method: "POST", credentials: "same-origin", cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardId: card.id, ringItemId: card.ringItemId }),
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setError(z.object({ error: z.string() }).safeParse(payload).data?.error ?? fallback);
        return;
      }
      const result = z.object({ card: memoryCardSchema }).parse(payload).card;
      if (result.id !== card.id || result.ringItemId !== card.ringItemId || result.status !== "ACTIVE") throw new Error(fallback);
      onActivated(result);
    } catch {
      if (!controller.signal.aborted) setError(fallback);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  if (card.activationState === "WAITING_HANDOVER") {
    return <p className="mt-4 text-sm">Your Memory card will activate after you receive your ring.</p>;
  }
  if (card.activationState === "ACTIVATING") {
    return <div className="mt-4 grid gap-2 text-sm">
      <p role="status">Your Memory card is being activated.</p>
      <div><button type="button" className={actionClass} onClick={onRefresh}>Refresh card</button></div>
    </div>;
  }
  if (card.activationState !== "FAILED") return null;
  return (
    <div className="mt-4 grid gap-2 text-sm" aria-busy={pending}>
      <p>Your ring has been handed over. If your Memory card is still pending, you can retry activation here.</p>
      {pending && <p role="status">Checking activation…</p>}
      {error && <p className="wrap-anywhere text-red-800" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {error ? <button type="button" className={actionClass} onClick={onRefresh}>Refresh card</button>
          : <button type="button" className={`${actionClass} disabled:cursor-default disabled:opacity-60`} disabled={pending}
              onClick={() => void retry()}>Retry activation</button>}
      </div>
    </div>
  );
}

export function AccountMemoryCards({ initialSelection }: { initialSelection: Selection }) {
  const [selection, setSelection] = useState(initialSelection);
  const [view, setView] = useState<View>({ state: "loading" });
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [checkingDetail, setCheckingDetail] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [resetCardId, setResetCardId] = useState<string | null>(null);
  const [pinChangeCount, setPinChangeCount] = useState(0);
  const selectedCard = useRef(initialSelection.cardId);
  const activeRequest = useRef<AbortController | null>(null);
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const resultList = useRef<HTMLUListElement>(null);
  const moveFocus = useRef(false);

  const load = useCallback(async (target: Selection, background = false) => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setCheckingDetail(Boolean(background && target.cardId));
    try {
      const next = await requestMemory(target, controller.signal).catch((): View => target.cardId
        ? { state: "error" } : { state: "list-issue", issue: "network" });
      if (controller.signal.aborted) return;
      const retain = background && (next.state === "list-issue" ? !isCollectionAccessIssue(next.issue) :
        next.state === "error" && !next.unavailable);
      setRefreshFailed(retain);
      if (retain) return;
      if (target.cardId) selectedCard.current = next.state === "detail" ? next.card.id : undefined;
      setView(next);
      setResetCardId(next.state === "detail" && next.card.status === "ACTIVE" && next.card.hasPin ? next.card.id : null);
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setCheckingDetail(false);
      }
    }
  }, []);

  useEffect(() => {
    load(selection);
    return () => activeRequest.current?.abort();
  }, [load, selection]);

  useEffect(() => {
    function recheck() {
      if (activeRequest.current) return;
      if (view.state === "list") void load(selection, view.result.cards.length > 0);
      else if (view.state === "detail") void load(selection, true);
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.data !== accountSessionChanged) return;
      activeRequest.current?.abort();
      setView({ state: "loading" });
      setRefreshFailed(false);
      setRetrying(false);
      setResetCardId(null);
      selectedCard.current = undefined;
      setSelection({ page: 1 });
    }
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setView({ state: "loading" });
      setResetCardId(null);
      void load(selection);
    }
    const channel = getAccountSessionChannel();
    channel?.addEventListener("message", onMessage);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [load, selection, view]);

  const hasCards = view.state === "list" && view.result.cards.length > 0;
  useGSAP(() => {
    const list = resultList.current;
    if (!hasCards || !list || prefersReducedMotion() ||
      list.closest("[data-route-content]")?.getAnimations().some(({ playState }) => playState === "running")) return;
    gsap.from(list, { opacity: 0.82, y: 5, duration: 0.2, ease: "power2.out", clearProps: "opacity,transform" });
  }, { scope: resultList, dependencies: [hasCards], revertOnUpdate: true });

  useEffect(() => {
    if (view.state !== "loading" && moveFocus.current) {
      moveFocus.current = false;
      panelHeading.current?.focus();
    }
  }, [view]);

  function select(target: Selection) {
    activeRequest.current?.abort();
    moveFocus.current = true;
    setView({ state: "loading" });
    setRefreshFailed(false);
    setResetCardId(null);
    selectedCard.current = target.cardId;
    setSelection(target);
  }

  async function retry() {
    if (activeRequest.current) return;
    setRetrying(true);
    try { await load(selection, view.state === "list" || view.state === "detail"); }
    finally { setRetrying(false); }
  }

  const listReturn = selection.page === 1 ? "/account/memory" : `/account/memory?page=${selection.page}`;
  const lockDetailWrites = checkingDetail || refreshFailed;

  return (
    <section className={selection.cardId ? "mx-auto mt-4 max-w-4xl" : "mt-4"} aria-busy={view.state === "loading" || retrying}>
      {view.state === "loading" && <MemoryCardsLoading detail={Boolean(selection.cardId)} />}
      {view.state === "signed-out" && (
        <CustomerAccess titleRef={panelHeading} title="Open your Digital Memories"
          description="Sign in to view your Memory cards and manage who can access them."
          href={accountSignInHref(`/account/memory?${new URLSearchParams({
            page: String(selection.page), ...(selection.cardId && { card: selection.cardId }),
          })}`)} />
      )}
      {view.state === "list-issue" && <AccountCollectionState key={view.issue} titleRef={panelHeading}
        collection="Memory cards" issue={view.issue} returnTo={listReturn} retrying={retrying} onRetry={retry} />}
      {view.state === "error" && (
        <CustomerState titleRef={panelHeading} title={view.unavailable ? "This Memory card is unavailable." : "We couldn't load this Memory card."}
          description={view.unavailable ? undefined : unavailable} error>
          {!view.unavailable && <Button variant="customer-secondary" size="customer" pending={retrying}
            pendingLabel="Checking…" type="button" onClick={retry}>Try again</Button>}
          <Button variant="customer-tertiary" size="customer" type="button" onClick={() => select({ page: selection.page })}>Back to cards</Button>
        </CustomerState>
      )}
      {refreshFailed && <CustomerState title={selection.cardId ? "Could not refresh this Memory card" : "Could not refresh Memory cards"}
        description={selection.cardId ? "Showing the last details we could verify. Refresh this card to edit it." : "Showing the last cards we could verify."} error>
        <Button variant="customer-secondary" size="customer" pending={retrying} pendingLabel="Checking…"
          type="button" onClick={retry}>Try again</Button>
      </CustomerState>}
      {view.state === "list" && view.result.cards.length === 0 && (view.result.page === 1 ?
        <CustomerState appearance="story" artwork="memory" titleRef={panelHeading} title="Make room for memories."
          description="You don't have any Memory cards yet. Choose Digital Memory when personalizing a ring with Fingerprint or SoundWave. Your card activates after you receive the ring.">
          <Button asChild variant="editorial-ivory" size="customer">
            <StorefrontLink href="/collection">Explore personalized rings <ArrowRight aria-hidden data-editorial-arrow /></StorefrontLink>
          </Button>
          <Button asChild variant="customer-tertiary" size="customer"><StorefrontLink href="/order-status">View my orders</StorefrontLink></Button>
        </CustomerState> :
        <CustomerState appearance="compact" titleRef={panelHeading} title="This page has no Memory cards."
          description="Go back to the first page to see your latest cards.">
          <Button type="button" variant="customer-secondary" size="customer" onClick={() => select({ page: 1 })}>Go to first page</Button>
        </CustomerState>)}
      {view.state === "list" && view.result.cards.length > 0 && (
        <>
          <h2 ref={panelHeading} tabIndex={-1} className="mb-3 text-lg font-semibold">Your cards</h2>
          <ul ref={resultList} className="grid gap-3 sm:grid-cols-2">
              {view.result.cards.map((card) => (
                <li key={card.id} className={panelClass}>
                  <CardStatus card={card} />
                  <p className="mt-2 text-sm">Created {dateFormat.format(new Date(card.createdAt))}</p>
                  <p className="mt-1 wrap-anywhere text-xs text-ring-primary/75">Ring reference {card.ringItemId}</p>
                  <button
                    type="button"
                    className={`${actionClass} mt-4`}
                    onClick={() => select({ page: view.result.page, cardId: card.id })}
                    aria-label={`View Memory card for ring ${card.ringItemId}`}
                  >
                    View card <ArrowRight size={16} aria-hidden />
                  </button>
                </li>
              ))}
          </ul>
          {(view.result.totalPages > 1 || view.result.page > 1) && (
            <nav aria-label="Memory card pages" className="mt-5 flex flex-wrap items-center gap-3">
              {view.result.page > 1 && (
                <button type="button" className={actionClass} onClick={() => select({ page: view.result.page - 1 })}>Previous</button>
              )}
              <span className="text-sm">Page {view.result.page}</span>
              {view.result.page < view.result.totalPages && (
                <button type="button" className={actionClass} onClick={() => select({ page: view.result.page + 1 })}>Next</button>
              )}
            </nav>
          )}
        </>
      )}
      {view.state === "detail" && (
        <div className={panelClass}>
          <button type="button" className={actionClass} onClick={() => select({ page: selection.page })}>
            <ArrowLeft size={16} aria-hidden /> Back to cards
          </button>
          <h2 ref={panelHeading} tabIndex={-1} className="mt-4 text-lg font-semibold">Card details</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="font-medium">Status</dt><dd className="mt-1" aria-live="polite"><CardStatus card={view.card} /></dd></div>
            <div><dt className="font-medium">PIN protection</dt><dd className="mt-1">{view.card.hasPin ? "PIN set" : "No PIN set"}</dd></div>
            <div><dt className="font-medium">Created</dt><dd className="mt-1">{dateFormat.format(new Date(view.card.createdAt))}</dd></div>
            {view.card.activatedAt && <div><dt className="font-medium">Activated</dt><dd className="mt-1">{dateFormat.format(new Date(view.card.activatedAt))}</dd></div>}
            {view.card.isLocked && view.card.lockedUntil && <div><dt className="font-medium">Locked until (Vietnam time)</dt><dd className="mt-1">{timeFormat.format(new Date(view.card.lockedUntil))}</dd></div>}
            <div className="min-w-0"><dt className="font-medium">Ring reference</dt><dd className="mt-1 wrap-anywhere">{view.card.ringItemId}</dd></div>
          </dl>
          {checkingDetail && <p role="status" className="mt-3 text-sm text-customer-muted">Checking card access…</p>}
          <fieldset className="contents" disabled={lockDetailWrites}
            onSubmitCapture={(event) => { if (lockDetailWrites) event.preventDefault(); }}>
          {!view.card.isLocked && (view.card.status === "ACTIVE" || view.card.status === "PENDING") &&
            <MemoryTemplatePicker key={view.card.id} cardId={view.card.id} initial={view.card.template ?? null} />}
          {view.card.status === "PENDING" && (
            <MemoryActivation key={view.card.id} card={view.card} onRefresh={() => select({ ...selection })}
              onActivated={(card) => {
                if (selectedCard.current !== card.id) return;
                activeRequest.current?.abort();
                moveFocus.current = true;
                setResetCardId(card.hasPin ? card.id : null);
                setView((current) => current.state === "detail" && current.card.id === card.id ? { state: "detail", card } : current);
              }} />
          )}
          {view.card.status === "ACTIVE" && !view.card.isLocked && (
            <MemoryPinSettings
              key={`pin-${view.card.id}`}
              cardId={view.card.id}
              hasPin={view.card.hasPin}
              onRefresh={() => select({ ...selection })}
              onSaved={() => {
                if (selectedCard.current !== view.card.id) return;
                activeRequest.current?.abort();
                setPinChangeCount((count) => count + 1);
                setView((current) => current.state === "detail" && current.card.id === view.card.id
                  ? { state: "detail", card: { ...current.card, hasPin: true } }
                  : current);
              }}
            />
          )}
          {view.card.status === "ACTIVE" && (
            <MemoryGrantManagement key={`grants-${view.card.id}`} cardId={view.card.id} />
          )}
          {isEligibleForSavedNotes(view.card) && (
            <MemorySavedNotes key={`${view.card.id}-${view.card.hasPin}-${pinChangeCount}`} cardId={view.card.id} hasPin={view.card.hasPin}
              onRefresh={() => select({ ...selection })} />
          )}
          {view.card.status === "ACTIVE" && !view.card.hasPin && !view.card.isLocked &&
            <MemoryFirstPhoto key={`photo-${view.card.id}`} cardId={view.card.id} />}
          </fieldset>
        </div>
      )}
      {resetCardId && (
        <div className={`${panelClass} mt-4`} hidden={view.state !== "detail" || view.card.id !== resetCardId}>
          <fieldset className="contents" disabled={lockDetailWrites}>
            <MemoryPinReset key={resetCardId} cardId={resetCardId} onRefresh={() => select({ ...selection })}
              onSaved={() => { setView({ state: "loading" }); load(selection); }} />
          </fieldset>
        </div>
      )}
    </section>
  );
}
