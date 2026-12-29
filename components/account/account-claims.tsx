"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { OrderSelect } from "./orders/order-fields";
import { CustomerAccess } from "@/components/ui/customer-access";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomerNotice, CustomerState, CustomerStatus } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { ClaimCancellationOutcome } from "@/components/account/account-claim-cancellation";
import { ClaimDetail, ClaimTime, claimStatuses, claimTypes } from "./account-claim-detail";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import {
  accountClaimsPageSchema, accountClaimViewSchema,
  claimStatus, claimWorkspacePath,
  type AccountClaimsPage, type AccountClaimView, type ClaimAudience, type ClaimStatus,
} from "@/lib/account-claims";
import { guestOrderAccessChanged, openGuestOrderChannel } from "@/lib/guest-orders";
import { guestClaimsHref } from "@/lib/orders/order-return";
import { OrderWriteBoundary } from "./orders/order-write-scope";
import { ClaimsLoading } from "./account-list-loading";

type Selection = { page: number; claimId?: string; status?: ClaimStatus };
type View =
  | { state: "loading" | "signed-out" }
  | { state: "error"; message: string; transient?: boolean }
  | { state: "list"; result: AccountClaimsPage }
  | { state: "detail"; result: AccountClaimView };

const listAction = buttonVariants({ variant: "customer-secondary", size: "customer" });
const listLink = cn(buttonVariants({ variant: "customer-tertiary", size: "customer" }), "w-fit px-2");
const unavailable = "Claims are temporarily unavailable. Please try again.";
async function requestClaims(selection: Selection, audience: ClaimAudience, signal: AbortSignal): Promise<View> {
  const query = new URLSearchParams({ page: String(selection.page) });
  if (selection.claimId) query.set("claim", selection.claimId);
  if (selection.status) query.set("status", selection.status);
  const request = () => fetch(`${claimWorkspacePath(audience)}?${query}`, {
    credentials: "same-origin", cache: "no-store", redirect: "error", signal,
  });
  let response = await request();
  if (audience === "account" && response.status === 401) {
    const session = await accountClient.recoverSession();
    signal.throwIfAborted();
    if (session.state === "signed-out") return { state: "signed-out" };
    response = await request();
  }
  if (response.status === 401) return { state: "signed-out" };
  if (response.status === 403) return { state: "error", message: "This account cannot view claims." };
  if (response.status === 404) return { state: "error", message: "This claim is unavailable." };
  if (!response.ok) return { state: "error", message: unavailable, transient: response.status >= 500 };

  const payload: unknown = await response.json();
  if (selection.claimId) {
    const result = accountClaimViewSchema.parse(payload);
    if (result.detail.summary.claimId !== selection.claimId) throw new Error(unavailable);
    return { state: "detail", result };
  }
  const result = accountClaimsPageSchema.parse(payload);
  if (result.page !== selection.page) throw new Error(unavailable);
  return { state: "list", result };
}


export function AccountClaims({ audience = "account", initialSelection = { page: 1 }, guestEnabled }: {
  audience?: ClaimAudience; initialSelection?: Selection; guestEnabled?: boolean;
}) {
  const [selection, setSelection] = useState(initialSelection);
  const [view, setView] = useState<View>({ state: "loading" });
  const [stale, setStale] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const cancellationInProgress = useRef(false);
  const [cancellationNotice, setCancellationNotice] = useState<(ClaimCancellationOutcome & { claimNo: string })>();
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const onCancelAttempt = useCallback((active: boolean) => {
    cancellationInProgress.current = active;
  }, []);

  const load = useCallback((target: Selection, keepDetail = false) => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    function accept(next: View) {
      if (controller.signal.aborted) return false;
      const retain = keepDetail && next.state === "error" && next.transient === true;
      setStale(retain);
      setView((previous) => retain && previous.state === "detail" ? previous : next);
      return next.state === "detail" && next.result.quotes.state === "ready";
    }
    return requestClaims(target, audience, controller.signal).then(accept, () => accept({ state: "error", message: unavailable, transient: true }));
  }, [audience]);

  useEffect(() => {
    load(selection);
    return () => activeRequest.current?.abort();
  }, [load, selection]);

  useEffect(() => {
    function recheck() {
      if (!cancellationInProgress.current) load(selection, Boolean(selection.claimId));
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.data !== (audience === "guest" ? guestOrderAccessChanged : accountSessionChanged)) return;
      activeRequest.current?.abort();
      setCancellationNotice(undefined);
      setView({ state: "loading" });
      setSelection((current) => audience === "guest" ? { ...current } : { page: 1 });
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setView({ state: "loading" });
        load(selection);
      }
    }
    const channel = audience === "guest" ? openGuestOrderChannel() : getAccountSessionChannel();
    channel?.addEventListener("message", onMessage);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      channel?.removeEventListener("message", onMessage);
      if (audience === "guest") channel?.close();
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [audience, load, selection]);

  useEffect(() => {
    if (view.state !== "loading" && moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus();
    }
  }, [view]);

  function select(target: Selection, focusHeading = true) {
    activeRequest.current?.abort();
    moveFocus.current = focusHeading;
    setCancellationNotice(undefined);
    setView({ state: "loading" });
    setSelection(target);
  }

  const back = () => select({ page: selection.page, status: selection.status });
  const retry = () => select({ ...selection });
  const returnQuery = new URLSearchParams({ page: String(selection.page) });
  if (selection.claimId) returnQuery.set("claim", selection.claimId);
  if (selection.status) returnQuery.set("status", selection.status);
  return (
    <section className={selection.claimId ? "mx-auto mt-4 max-w-4xl" : "mt-4"} aria-busy={view.state === "loading"}>
      {cancellationNotice && (view.state === "list" || view.state === "detail") && (
        "receipt" in cancellationNotice ? (
          <CustomerNotice className="mb-4">
            Claim {cancellationNotice.claimNo} was cancelled on <ClaimTime value={cancellationNotice.receipt.cancelledAt} />.
          </CustomerNotice>
        ) : <CustomerNotice tone="error" className="mb-4">{cancellationNotice.error}</CustomerNotice>
      )}
      {!selection.claimId && view.state === "list" && (view.result.claims.length > 0 || selection.status) && (
        <div className="mb-6 max-w-xs">
          <OrderSelect label="Claim status" value={selection.status ?? "all"}
            options={[["all", "All statuses"], ...claimStatus.options.map(status => [status, claimStatuses[status]] as const)]}
            onChange={value => select({ page: 1, status: claimStatus.safeParse(value).data }, false)} />
        </div>
      )}
      {view.state === "loading" && <ClaimsLoading detail={Boolean(selection.claimId)} back={
        <button type="button" className={listLink} onClick={back}><ArrowLeft size={16} aria-hidden /> Back to claims</button>
      } />}
      {view.state === "signed-out" && (
        audience === "guest" ? <CustomerState appearance="story" artwork="claims" titleRef={heading} title="View your guest claims"
          description="Verify the email you used at checkout to access claims for that order.">
          <Link href={`/orders?${new URLSearchParams({ view: "guest", return: guestClaimsHref(selection) })}`}
            className={listAction}>Verify email in Guest Orders</Link>
        </CustomerState> : <CustomerAccess artwork="claims" titleRef={heading} title={selection.claimId ? "Open your claim" : "Track your claims"}
          description="Sign in to see claim updates or respond to a request from Memora."
          href={accountSignInHref(`/account/claims?${returnQuery}`)}>
          {guestEnabled && !selection.claimId && <Link href="/account/claims?view=guest">View guest claims</Link>}
        </CustomerAccess>
      )}
      {view.state === "error" && (
        <CustomerState appearance="story" artwork="claims" titleRef={heading} title="Could not load claims" description={view.message} error>
          <button type="button" className={listAction} onClick={retry}>Try again</button>
          {selection.claimId && <button type="button" className={listLink} onClick={back}>Back to claims</button>}
        </CustomerState>
      )}
      {view.state === "list" && (
        <>
          {view.result.claims.length ? (
            <>
              <h2 ref={heading} tabIndex={-1} className={cn(customerUi.sectionTitle, "mb-3")}>Your claims</h2>
              <ul className="divide-y divide-customer-border/25 border-y border-customer-border/25">
                {view.result.claims.map((claim) => (
                  <li key={claim.claimId} className="grid min-w-0 gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-semibold wrap-anywhere">{claim.claimNo}</h3>
                      <p className="text-sm text-customer-muted">{claimTypes[claim.claimType]}</p>
                      <CustomerStatus tone={claim.status === "NEED_MORE_INFO" ? "warning" : claim.status === "READY_FOR_RETURN" ? "success" : "neutral"}>
                        {claimStatuses[claim.status]}
                      </CustomerStatus>
                      <p className="text-sm text-customer-muted tabular-nums">Submitted <ClaimTime value={claim.submittedAt} /></p>
                    </div>
                    <button type="button" className={listLink} aria-label={`View claim ${claim.claimNo}`}
                      onClick={() => select({ page: view.result.page, claimId: claim.claimId, status: selection.status })}>
                      View claim
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : view.result.page === 1 && !selection.status && audience === "account" ?
            <CustomerState appearance="story" artwork="claims" titleRef={heading} title="No claims yet"
              description="Open an order to see the service options available for your ring.">
              <Button asChild variant="customer-secondary" size="customer"><Link href="/orders">View my orders</Link></Button>
            </CustomerState> :
            <CustomerState appearance="story" artwork="claims" titleRef={heading} title={view.result.page > 1 ? "There are no claims on this page."
              : selection.status ? "No matching claims" : "You have no claims yet."}>
              {selection.status ? <button type="button" onClick={() => select({ page: 1 })}>Clear filters</button>
                : <Link href={audience === "guest" ? "/orders?view=guest" : "/orders"}>View my orders</Link>}
            </CustomerState>}
          {(view.result.totalPages > 1 || view.result.page > 1) && (
            <nav aria-label="Claim pages" className={cn(customerUi.actionArea, "mt-5")}>
              {view.result.page > 1 && (
                <button type="button" className={listAction} onClick={() => select({ page: view.result.page - 1, status: selection.status })}>Previous</button>
              )}
              <span className="text-sm tabular-nums">Page {view.result.page}</span>
              {view.result.page < view.result.totalPages && (
                <button type="button" className={listAction} onClick={() => select({ page: view.result.page + 1, status: selection.status })}>Next</button>
              )}
            </nav>
          )}
        </>
      )}
      {view.state === "detail" && (
        <>
          <button type="button" className={`${listLink} mb-4`} onClick={back}>
            <ArrowLeft size={16} aria-hidden /> Back to claims
          </button>
          <h2 ref={heading} tabIndex={-1} className="mb-4 text-xl font-semibold wrap-anywhere">{view.result.detail.summary.claimNo}</h2>
          {stale && <CustomerNotice className="mb-4">Claim details could not be refreshed.
            <button type="button" className={listLink} onClick={() => void load(selection, true)}>Refresh claim</button>
          </CustomerNotice>}
          <OrderWriteBoundary stale={stale}><ClaimDetail result={view.result} page={selection.page} listStatus={selection.status} retry={() => load(selection, true)} audience={audience}
            onCancelAttempt={onCancelAttempt} onCancelOutcome={(outcome) => {
              select({ page: 1, status: selection.status });
              setCancellationNotice({ ...outcome, claimNo: view.result.detail.summary.claimNo });
            }} /></OrderWriteBoundary>
        </>
      )}
    </section>
  );
}
