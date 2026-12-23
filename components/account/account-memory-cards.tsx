"use client";

import { useStorefrontChromeScreen } from "@/components/ui/storefront-chrome-state";

import { accountSignInHref } from "@/lib/account-destination";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CustomerState } from "@/components/ui/customer-feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { customerUi } from "@/lib/ui/memora-tw";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import { z } from "zod";
import { MemoryFirstPhoto } from "@/components/account/memory-first-photo";
import { MemoryGrantManagement } from "@/components/account/memory-grant-management";
import { MemoryPinReset } from "@/components/account/memory-pin-reset";
import { MemoryPinSettings } from "@/components/account/memory-pin-settings";
import { MemorySavedNotes } from "@/components/account/memory-saved-notes";
import { MemoryTemplatePicker } from "@/components/account/memory-template-picker";
import { MemoryPosterEditor, type MemoryPosterEditorHandle } from "@/components/account/memory-poster-editor";
import { KeepsakeProgress } from "@/components/account/keepsake-atelier";
import keepsakeStyles from "@/components/account/memory-editor.module.css";
import { MemoryShowcase } from "@/components/account/memory-showcase";
import { memoryKitThumbnail, memoryLayout } from "@/lib/memory-kit";
import type { PosterDraft } from "@/lib/memory-poster-draft";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { memoryCardSchema, memoryEditAccess, memoryPageSchema, validateMemoryPage, type MemoryCard, type MemoryEditAccess, type MemoryPage, type MemoryShelf } from "@/lib/memory-cards";
import { isEligibleForSavedNotes } from "@/lib/memory-notes";
import { isCollectionAccessIssue, readCollectionIssue, type CollectionIssue } from "@/lib/customer-collection";
import { AccountCollectionState } from "./account-collection-state";
import { MemoryCardsLoading } from "./account-list-loading";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { useDirtyNavigation } from "@/components/ui/use-dirty-navigation";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Selection = { page: number; tab: MemoryShelf; cardId?: string; orderId?: string; edit?: boolean; settings?: boolean };
type View =
  | { state: "loading" | "signed-out" }
  | { state: "list-issue"; issue: CollectionIssue }
  | { state: "error"; unavailable?: boolean }
  | { state: "list"; result: MemoryPage }
  | { state: "detail"; card: MemoryCard; editAccess: MemoryEditAccess; orderId?: string };

const actionClass = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit min-w-0" });
const panelClass = customerUi.panel;
const unavailable = "Memory cards are temporarily unavailable. Please try again.";
const statuses = { ACTIVE: "Active", PENDING: "Pending activation", DISABLED: "Disabled", DELETED: "Deleted", ERASED: "Erased" };
const shelves = { active: "Activated", pending: "Pending activation", archive: "Archive" };

function memoryHref({ page, tab, cardId, orderId, edit, settings }: Selection) {
  const params = new URLSearchParams();
  if (tab !== "active") params.set("tab", tab);
  if (page > 1) params.set("page", String(page));
  if (cardId) {
    params.set("card", cardId);
    if (orderId) params.set("order", orderId);
    if (edit || settings) params.set("mode", edit ? "edit" : "settings");
  }
  return params.size ? `/account/memory?${params}` : "/account/memory";
}
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

async function requestMemory(selection: Selection, signal: AbortSignal): Promise<View> {
  const query = selection.cardId
    ? new URLSearchParams({ card: selection.cardId, ...(selection.orderId && { order: selection.orderId }) })
    : new URLSearchParams({ page: String(selection.page), tab: selection.tab });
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
  const { card, editAccess, orderId } = z.object({ card: memoryCardSchema, editAccess: memoryEditAccess, orderId: z.uuid().optional() }).parse(payload);
  return card.id === selection.cardId ? { state: "detail", card, editAccess, orderId: orderId ?? selection.orderId } : { state: "error", unavailable: true };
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
  const [posterDirty, setPosterDirty] = useState(false);
  const [posterBusy, setPosterBusy] = useState(false);
  const [transferredDraft, setTransferredDraft] = useState<PosterDraft>();
  const [leavePoster, setLeavePoster] = useState<{ proceed: () => void | Promise<unknown> }>();
  const leaveAfterSave = useRef<{ proceed: () => void | Promise<unknown> }>(undefined);
  const hasUnsavedPoster = posterDirty || Boolean(transferredDraft &&
    (Object.keys(transferredDraft.text).length || Object.keys(transferredDraft.photos).length));
  useDirtyNavigation({ dirty: hasUnsavedPoster, unload: hasUnsavedPoster, storefront: true, onLeave: setLeavePoster });
  const editor = useRef<MemoryPosterEditorHandle>(null);
  const clearTransfer = useCallback(() => setTransferredDraft(undefined), []);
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
    const scheduled = window.setTimeout(() => void load(selection), 0);
    return () => { window.clearTimeout(scheduled); activeRequest.current?.abort(); };
  }, [load, selection]);

  useEffect(() => {
    function resetSessionView() {
      activeRequest.current?.abort();
      setView({ state: "loading" });
      setRefreshFailed(false);
      setRetrying(false);
      setResetCardId(null);
      selectedCard.current = undefined;
      setTransferredDraft(undefined);
      setSelection({ page: 1, tab: "active" });
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.data === accountSessionChanged) resetSessionView();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setView({ state: "loading" });
      setResetCardId(null);
      void load(selection);
    }
    const channel = getAccountSessionChannel();
    channel?.addEventListener("message", onMessage);
    window.addEventListener(accountSessionChanged, resetSessionView);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener(accountSessionChanged, resetSessionView);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [load, selection]);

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
    setTransferredDraft(undefined);
    selectedCard.current = target.cardId;
    setSelection(target);
  }

  async function retry() {
    if (activeRequest.current) return;
    setRetrying(true);
    try { await load(selection, view.state === "list" || view.state === "detail"); }
    finally { setRetrying(false); }
  }

  const listReturn = memoryHref({ page: selection.page, tab: selection.tab });
  const lockDetailWrites = checkingDetail || refreshFailed;
  const canEditPoster = view.state === "detail" && view.editAccess === "ready";
  const selectedLayout = view.state === "detail" && canEditPoster && memoryLayout(view.card.template);
  const orderId = view.state === "detail" ? view.orderId : selection.orderId;
  const orderHref = orderId ? `/order-status?${new URLSearchParams({ order: orderId })}` : undefined;
  const editorOnly = Boolean(selection.edit && canEditPoster);
  const showcase = view.state === "detail" && view.card.status === "ACTIVE" && !selection.edit && !selection.settings;
  useStorefrontChromeScreen(editorOnly ? "memory-editor" : showcase ? "memory-showcase"
    : view.state === "list" ? "memory-list" : undefined);
  const [envelopePreview, setEnvelopePreview] = useState<{ cardId: string; id: string }>();
  const templates = view.state === "detail" && canEditPoster && !selection.settings && !showcase ? (onContinue?: () => void) => (
    <MemoryTemplatePicker key={`template-${view.card.id}`} cardId={view.card.id} orderId={orderId} current={view.card.template ?? null}
      onContinue={onContinue}
      getDraft={() => editor.current?.getDraft() ?? transferredDraft} locked={lockDetailWrites || posterBusy} onSaved={(template, draft) => {
        if (selectedCard.current !== view.card.id) return;
        activeRequest.current?.abort();
        setTransferredDraft(memoryLayout(template) ? draft : undefined);
        setView((current) => current.state === "detail" && current.card.id === view.card.id
          ? { ...current, card: { ...current.card, template } } : current);
      }} />
  ) : null;

  return (
    <section className="mt-4" aria-busy={view.state === "loading" || retrying}>
      {!selection.cardId && <nav aria-label="Memory cards by status" className="mb-5 flex flex-wrap gap-x-5 border-b border-customer-border/35">
        {(Object.entries(shelves) as [MemoryShelf, string][]).map(([tab, label]) => <StorefrontLink key={tab} href={memoryHref({ page: 1, tab })}
          aria-current={tab === selection.tab ? "page" : undefined}
          className="inline-flex min-h-11 cursor-pointer items-center border-b-2 border-transparent px-1 text-sm text-customer-muted transition-colors hover:text-customer-ink aria-[current=page]:border-ring-primary aria-[current=page]:font-semibold aria-[current=page]:text-customer-ink">
          {label}
        </StorefrontLink>)}
      </nav>}
      {view.state === "loading" && <MemoryCardsLoading detail={Boolean(selection.cardId)}
        showcase={!selection.edit && !selection.settings && selection.tab === "active"} back={
        selection.orderId && orderHref ? <StorefrontLink href={orderHref} className={actionClass}><ArrowLeft size={16} aria-hidden /> Back to order</StorefrontLink>
          : <StorefrontLink className={actionClass} href={listReturn}>
            <ArrowLeft size={16} aria-hidden /> My Memories
          </StorefrontLink>
      } />}
      {view.state === "signed-out" && (
        <CustomerAccess titleRef={panelHeading} title="Open your Digital Memories"
          description="Sign in to view your Memory cards and manage who can access them."
          href={accountSignInHref(memoryHref(selection))} />
      )}
      {view.state === "list-issue" && <AccountCollectionState key={view.issue} titleRef={panelHeading}
        collection="Memory cards" issue={view.issue} returnTo={listReturn} retrying={retrying} onRetry={retry} />}
      {view.state === "error" && (
        <CustomerState titleRef={panelHeading} title={view.unavailable ? "This Memory card is unavailable." : "We couldn't load this Memory card."}
          description={view.unavailable ? undefined : unavailable} error>
          {!view.unavailable && <Button variant="customer-secondary" size="customer" pending={retrying}
            pendingLabel="Checking…" type="button" onClick={retry}>Try again</Button>}
          <Button asChild variant="customer-tertiary" size="customer"><StorefrontLink href={listReturn}>Back to cards</StorefrontLink></Button>
        </CustomerState>
      )}
      {refreshFailed && <CustomerState title={selection.cardId ? "Could not refresh this Memory card" : "Could not refresh Memory cards"}
        description={selection.cardId ? "Showing the last details we could verify. Refresh this card to edit it." : "Showing the last cards we could verify."} error>
        <Button variant="customer-secondary" size="customer" pending={retrying} pendingLabel="Checking…"
          type="button" onClick={retry}>Try again</Button>
      </CustomerState>}
      {view.state === "list" && view.result.cards.length === 0 && (view.result.page === 1 ?
        <CustomerState appearance="story" artwork="memory" titleRef={panelHeading}
          title={selection.tab === "active" ? "No activated Memories yet" : selection.tab === "pending" ? "No Memories awaiting activation" : "No archived Memories"}
          description={selection.tab === "active" ? "Your Memory card activates after you receive the ring. You can find cards you’re still working on under Pending activation." : undefined}>
          {selection.tab === "active" && <Button asChild variant="editorial-ivory" size="customer">
            <StorefrontLink href={memoryHref({ tab: "pending", page: 1 })}>View pending Memories</StorefrontLink>
          </Button>}
          <Button asChild variant="customer-tertiary" size="customer"><StorefrontLink href="/order-status">View my orders</StorefrontLink></Button>
        </CustomerState> :
        <CustomerState appearance="compact" titleRef={panelHeading} title="This page has no Memory cards."
          description="Go back to the first page to see your latest cards.">
          <Button asChild variant="customer-secondary" size="customer"><StorefrontLink href={memoryHref({ page: 1, tab: selection.tab })}>Go to first page</StorefrontLink></Button>
        </CustomerState>)}
      {view.state === "list" && view.result.cards.length > 0 && (
        <>
          <h2 ref={panelHeading} tabIndex={-1} className="sr-only">{shelves[selection.tab]}</h2>
          <ul ref={resultList} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {view.result.cards.map((card) => {
              const layout = memoryLayout(card.template);
              const date = dateFormat.format(new Date(card.activatedAt ?? card.createdAt));
              return <li key={card.id} className="min-w-0">
                <StorefrontLink href={memoryHref({ tab: selection.tab, page: view.result.page, cardId: card.id })}
                  className="group grid h-full cursor-pointer grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-4 rounded-xl border border-customer-border/45 bg-customer-surface p-3 text-customer-ink transition-colors hover:border-ring-accent/60 hover:bg-ring-background-warm focus-visible:outline-2 focus-visible:outline-ring-primary"
                  aria-label={`Open ${card.template?.name ?? "Digital Memory"}, ${date}`}>
                  <div className="grid aspect-3/4 place-items-center overflow-hidden rounded-sm bg-ring-background-warm">
                    {layout ? <Image src={memoryKitThumbnail(layout)} alt="" width={76} height={102} unoptimized className="size-full object-cover" />
                      : <span aria-hidden className="font-serif text-3xl text-[#80613d]">M</span>}
                  </div>
                  <div className="grid min-w-0 gap-1.5">
                    <span className="font-serif text-xl leading-tight wrap-anywhere">{card.template?.name ?? "Digital Memory"}</span>
                    <span className="text-sm text-customer-muted">{date}</span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      {card.status === "ACTIVE" ? "View Memory" : "View card"}
                    </span>
                  </div>
                </StorefrontLink>
              </li>;
            })}
          </ul>
          {(view.result.totalPages > 1 || view.result.page > 1) && (
            <nav aria-label="Memory card pages" className="mt-5 flex flex-wrap items-center gap-3">
              {view.result.page > 1 && (
                <StorefrontLink className={actionClass} href={memoryHref({ tab: selection.tab, page: view.result.page - 1 })}>Previous</StorefrontLink>
              )}
              <span className="text-sm">Page {view.result.page}</span>
              {view.result.page < view.result.totalPages && (
                <StorefrontLink className={actionClass} href={memoryHref({ tab: selection.tab, page: view.result.page + 1 })}>Next</StorefrontLink>
              )}
            </nav>
          )}
        </>
      )}
      {view.state === "detail" && showcase && <MemoryShowcase key={view.card.id} card={view.card} orderId={orderId}
        backHref={selection.orderId && orderHref ? orderHref : listReturn} backLabel={selection.orderId && orderHref ? "Back to order" : "My Memories"}
        editHref={canEditPoster ? memoryHref({ ...selection, orderId, edit: true, settings: false }) : undefined}
        settingsHref={memoryHref({ ...selection, orderId, settings: true })} />}
      {view.state === "detail" && !showcase && <>
        <h1 className="sr-only">{editorOnly ? "Design your Memory" : selection.settings ? "Memory card settings" : "Your Memory card"}</h1>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {!selection.settings && selection.orderId && orderHref ? <StorefrontLink href={orderHref} className={actionClass}>
            <ArrowLeft size={16} aria-hidden /> Back to order
          </StorefrontLink> : <StorefrontLink className={actionClass} href={selection.settings ? memoryHref({ ...selection, settings: false }) : listReturn}>
            <ArrowLeft size={16} aria-hidden /> {selection.settings ? "Back to poster" : "Back to cards"}
          </StorefrontLink>}
          {checkingDetail && <p role="status" className="text-sm text-customer-muted">Checking card access…</p>}
        </div>
        {selectedLayout && !selection.settings && <MemoryPosterEditor key={`poster-${view.card.id}-${view.card.template?.id}-${selectedLayout.version}-${pinChangeCount}`}
          cardId={view.card.id} orderId={orderId} orderHref={orderHref} layout={selectedLayout} templateName={view.card.template?.name ?? "Your template"}
          posterHref={view.card.status === "ACTIVE" && !selection.orderId ? memoryHref({ ...selection, edit: false }) : undefined}
          templates={templates ?? null} startEditing={editorOnly} locked={lockDetailWrites} onDirtyChange={setPosterDirty}
          initialEnvelope={envelopePreview?.cardId === view.card.id ? envelopePreview.id : undefined}
          onEnvelopeChange={(id) => setEnvelopePreview({ cardId: view.card.id, id })}
          onAuthoritativeTemplate={(template) => setView((current) => current.state === "detail" && current.card.id === view.card.id
            ? { ...current, card: { ...current.card, template } } : current)}
          onPosterSaved={() => {
            const destination = leaveAfterSave.current;
            leaveAfterSave.current = undefined;
            if (destination) void destination.proceed();
          }}
          editorRef={editor} transferredDraft={transferredDraft} onDraftRestored={clearTransfer} onBusyChange={setPosterBusy} />}
        {canEditPoster && !selectedLayout && !selection.settings && <section className={keepsakeStyles.section}>
          <KeepsakeProgress step={0} furthest={0} onStep={() => undefined} />
          <div className={keepsakeStyles.keepsakeHeading}>
            <h2>Begin your keepsake.</h2><p>Choose the letter that feels like your story.</p>
          </div>
          {templates?.()}
        </section>}
        {!editorOnly && <div className={`${panelClass} mt-6`}>
          <h2 ref={panelHeading} tabIndex={-1} className="font-serif text-2xl">Card details</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="font-medium">Status</dt><dd className="mt-1" aria-live="polite"><CardStatus card={view.card} /></dd></div>
            <div><dt className="font-medium">PIN protection</dt><dd className="mt-1">{view.card.hasPin ? "PIN set" : "No PIN set"}</dd></div>
            <div><dt className="font-medium">Created</dt><dd className="mt-1">{dateFormat.format(new Date(view.card.createdAt))}</dd></div>
            {view.card.activatedAt && <div><dt className="font-medium">Activated</dt><dd className="mt-1">{dateFormat.format(new Date(view.card.activatedAt))}</dd></div>}
            {view.card.isLocked && view.card.lockedUntil && <div><dt className="font-medium">Locked until (Vietnam time)</dt><dd className="mt-1">{timeFormat.format(new Date(view.card.lockedUntil))}</dd></div>}
            <div className="min-w-0"><dt className="font-medium">Ring reference</dt><dd className="mt-1 wrap-anywhere">{view.card.ringItemId}</dd></div>
          </dl>
          <fieldset className="contents" disabled={lockDetailWrites}
            onSubmitCapture={(event) => { if (lockDetailWrites) event.preventDefault(); }}>
          {view.card.status === "PENDING" && !view.card.isLocked && !canEditPoster && <div className="mt-5 border-t border-current/15 pt-4">
            <h3 className="font-serif text-2xl">Your poster</h3>
            <p className="mt-1 text-sm text-customer-muted">{view.editAccess === "awaiting-payment" ? "You can design this Memory after your initial payment is confirmed."
              : view.editAccess === "unavailable" ? "We couldn’t check whether this card is ready to edit."
                : view.editAccess === "restricted" ? "This Memory is unavailable for editing in its current order."
                  : "Open this ring from My Orders to check its initial payment and edit its poster."}</p>
            {view.editAccess === "unavailable"
              ? <Button type="button" className="mt-3" variant="customer-secondary" size="customer" pending={retrying} pendingLabel="Checking…" onClick={retry}>Check again</Button>
              : <Button asChild className="mt-3" variant="customer-secondary" size="customer"><StorefrontLink href={orderHref ?? "/order-status"}>
                {orderId ? "View order" : "Open My Orders"}
              </StorefrontLink></Button>}
          </div>}
          {view.card.status === "PENDING" && (
            <MemoryActivation key={view.card.id} card={view.card} onRefresh={() => select({ ...selection })}
              onActivated={(card) => {
                if (selectedCard.current !== card.id) return;
                activeRequest.current?.abort();
                moveFocus.current = true;
                setResetCardId(card.hasPin ? card.id : null);
                setView((current) => current.state === "detail" && current.card.id === card.id
                  ? { ...current, card, editAccess: card.isLocked ? "restricted" : "ready" } : current);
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
                  ? { ...current, card: { ...current.card, hasPin: true } }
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
          {view.card.status === "ACTIVE" && !view.card.hasPin && !view.card.isLocked && !selectedLayout &&
            <MemoryFirstPhoto key={`photo-${view.card.id}`} cardId={view.card.id} />}
          </fieldset>
        </div>}
      </>}
      <AlertDialog open={Boolean(leavePoster)} onOpenChange={(open) => { if (!open) setLeavePoster(undefined); }}>
        <AlertDialogContent appearance="customer" className="max-w-[calc(100%-2rem)]">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-2xl">Leave your poster?</AlertDialogTitle>
            <AlertDialogDescription>Save your latest edits or keep the previously saved poster.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction variant="customer-destructive" onClick={() => void leavePoster?.proceed()}>Discard and leave</AlertDialogAction>
            <AlertDialogAction onClick={() => {
              leaveAfterSave.current = leavePoster;
              editor.current?.save();
            }}>Save and leave</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {resetCardId && !showcase && (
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
