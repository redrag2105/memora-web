"use client";

import { accountSignInHref } from "@/lib/account-destination";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CustomerLoading } from "@/components/ui/customer-feedback";
import { buttonVariants } from "@/components/ui/button";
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
import { memoryCardSchema, memoryPageSchema, type MemoryCard, type MemoryPage } from "@/lib/memory-cards";
import { isEligibleForSavedNotes } from "@/lib/memory-notes";

type Selection = { page: number; cardId?: string };
type View =
  | { state: "loading" | "signed-out" }
  | { state: "error"; message: string }
  | { state: "list"; result: MemoryPage }
  | { state: "detail"; card: MemoryCard };

const actionClass = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit min-w-0 rounded-full" });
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
  const request = () => fetch(path, { credentials: "same-origin", cache: "no-store", signal });
  let response = await request();
  if (response.status === 401) {
    const session = await accountClient.session();
    if (session.state === "signed-out") return { state: "signed-out" };
    response = await request();
  }
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(payload);
    return { state: "error", message: error.success ? error.data.error : unavailable };
  }
  if (selection.cardId) {
    const { card } = z.object({ card: memoryCardSchema }).parse(payload);
    return { state: "detail", card };
  }
  return { state: "list", result: memoryPageSchema.parse(payload) };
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
  const [resetCardId, setResetCardId] = useState<string | null>(null);
  const [pinChangeCount, setPinChangeCount] = useState(0);
  const selectedCard = useRef<string | undefined>(undefined);
  const activeRequest = useRef<AbortController | null>(null);
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  const load = useCallback((target: Selection) => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    requestMemory(target, controller.signal).then(
      (next) => {
        if (controller.signal.aborted) return;
        setView(next);
        setResetCardId(next.state === "detail" && next.card.status === "ACTIVE" && next.card.hasPin ? next.card.id : null);
      },
      () => {
        if (controller.signal.aborted) return;
        setView({ state: "error", message: unavailable });
        setResetCardId(null);
      },
    );
  }, []);

  useEffect(() => {
    load(selection);
    return () => activeRequest.current?.abort();
  }, [load, selection]);

  useEffect(() => {
    function recheck() {
      load(selection);
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.data !== accountSessionChanged) return;
      activeRequest.current?.abort();
      setView({ state: "loading" });
      setResetCardId(null);
      selectedCard.current = undefined;
      setSelection({ page: 1 });
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) recheck();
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
  }, [load, selection]);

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
    setResetCardId(null);
    selectedCard.current = target.cardId;
    setSelection(target);
  }

  return (
    <section className="mt-6" aria-busy={view.state === "loading"}>
      {view.state === "loading" && <CustomerLoading>Loading Memory cards…</CustomerLoading>}
      {view.state === "signed-out" && (
        <CustomerAccess titleRef={panelHeading} title="Open your Digital Memories"
          description="Sign in to view your Memory cards and manage who can access them."
          href={accountSignInHref(`/account/memory?${new URLSearchParams({
            page: String(selection.page), ...(selection.cardId && { card: selection.cardId }),
          })}`)} />
      )}
      {view.state === "error" && (
        <div className={panelClass}>
          <h2 ref={panelHeading} tabIndex={-1} className="text-lg font-semibold">Could not load Memory cards</h2>
          <p role="alert" className="mt-2 text-sm">{view.message}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={actionClass} onClick={() => select({ ...selection })}>Try again</button>
            {selection.cardId && <button type="button" className={actionClass} onClick={() => select({ page: selection.page })}>Back to cards</button>}
          </div>
        </div>
      )}
      {view.state === "list" && (
        <>
          <h2 ref={panelHeading} tabIndex={-1} className="mb-3 text-lg font-semibold">Your cards</h2>
          {view.result.cards.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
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
          ) : <p className={panelClass}>{view.result.page === 1 ? "You have no Memory cards yet." : "There are no cards on this page."}</p>}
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
        </div>
      )}
      {resetCardId && (
        <div className={`${panelClass} mt-4`} hidden={view.state !== "detail" || view.card.id !== resetCardId}>
          <MemoryPinReset key={resetCardId} cardId={resetCardId} onRefresh={() => select({ ...selection })}
            onSaved={() => { setView({ state: "loading" }); load(selection); }} />
        </div>
      )}
    </section>
  );
}
