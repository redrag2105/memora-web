"use client";

import Link from "next/link";
import { CustomerAccess } from "@/components/ui/customer-access";
import { buttonVariants } from "@/components/ui/button";
import { CustomerLoading, CustomerNotice, CustomerState, CustomerStatus } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AccountClaimCancellation, type ClaimCancellationOutcome } from "@/components/account/account-claim-cancellation";
import { AccountClaimEvidence } from "@/components/account/account-claim-evidence";
import { AccountClaimHandback } from "@/components/account/account-claim-handback";
import { AccountClaimQuoteAcceptance } from "@/components/account/account-claim-quote-acceptance";
import { ClaimPayment } from "@/components/account/claim-payment";
import { ClaimQuoteDecline } from "@/components/account/claim-quote-decline";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import {
  accountClaimEligibilitySchema, accountClaimsPageSchema, accountClaimViewSchema, canDeclineUnpaidServiceQuote, canPayServiceQuote,
  canReadSettledServicePayment,
  claimStatus, claimWorkspacePath,
  type AccountClaimsPage, type AccountClaimView, type ClaimAudience, type ClaimStatus,
} from "@/lib/account-claims";
import { guestOrderAccessChanged, openGuestOrderChannel } from "@/lib/guest-orders";

type Selection = { page: number; claimId?: string; status?: ClaimStatus };
type View =
  | { state: "loading" | "signed-out" }
  | { state: "error"; message: string }
  | { state: "list"; result: AccountClaimsPage }
  | { state: "detail"; result: AccountClaimView };

const actionClass = "inline-flex w-fit min-w-0 cursor-pointer items-center gap-2 rounded-full border border-ring-primary/20 bg-white px-4 py-2.5 text-sm font-semibold hover:border-ring-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary";
const panelClass = "min-w-0 rounded-2xl border border-ring-primary/12 bg-white/75 p-4 sm:p-6";
const listAction = buttonVariants({ variant: "customer-secondary", size: "customer" });
const listLink = cn(buttonVariants({ variant: "customer-tertiary", size: "customer" }), "w-fit px-2");
const unavailable = "Claims are temporarily unavailable. Please try again.";
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const serviceMoney = new Intl.NumberFormat("en-GB", { style: "currency", currency: "VND" });
const claimTypes = { WARRANTY: "Warranty", MAINTENANCE: "Maintenance", RETURN: "Return" };
const claimStatuses = {
  DRAFT: "Draft", SUBMITTED: "Submitted", TRIAGE_PENDING: "Awaiting review", INSPECTION_REQUIRED: "Inspection required",
  DECISION_PENDING: "Decision pending", NEED_MORE_INFO: "More information needed", RESOLUTION_IN_PROGRESS: "Resolution in progress",
  READY_FOR_RETURN: "Ready for return", CLOSED: "Closed", REJECTED: "Rejected", CANCELLED: "Cancelled",
};
const quoteStatuses = {
  ISSUED: "Issued", ACCEPTED: "Accepted", EXPIRED: "Expired", REJECTED: "Rejected", DECLINED: "Declined",
  SUPERSEDED: "Superseded", CANCELLED: "Cancelled", INVALIDATED: "Invalidated",
};

function ClaimTime({ value }: { value: string }) {
  return <time dateTime={value}>{dateFormat.format(new Date(value))}</time>;
}

async function requestClaims(selection: Selection, audience: ClaimAudience, signal: AbortSignal): Promise<View> {
  const query = new URLSearchParams({ page: String(selection.page) });
  if (selection.claimId) query.set("claim", selection.claimId);
  if (selection.status) query.set("status", selection.status);
  const request = () => fetch(`${claimWorkspacePath(audience)}?${query}`, {
    credentials: "same-origin", cache: "no-store", redirect: "error", signal,
  });
  let response = await request();
  if (audience === "account" && response.status === 401) {
    const session = await accountClient.session();
    signal.throwIfAborted();
    if (session.state === "signed-out") return { state: "signed-out" };
    response = await request();
  }
  if (response.status === 401) return { state: "signed-out" };
  if (response.status === 403) return { state: "error", message: "This account cannot view claims." };
  if (response.status === 404) return { state: "error", message: "This claim is unavailable." };
  if (!response.ok) return { state: "error", message: unavailable };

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

function ClaimDetail({ result, retry, page, listStatus, onCancelAttempt, onCancelOutcome, audience }: {
  result: AccountClaimView; retry: () => Promise<boolean>; page: number; listStatus?: ClaimStatus;
  onCancelAttempt: (active: boolean) => void;
  onCancelOutcome: (outcome: ClaimCancellationOutcome) => void;
  audience: ClaimAudience;
}) {
  const { detail, quotes } = result;
  return (
    <div className="grid gap-4">
      <section className={panelClass} aria-labelledby="claim-status-heading">
        <h3 id="claim-status-heading" className="text-lg font-semibold">Claim status</h3>
        <p className="mt-2 font-semibold">{claimTypes[detail.summary.claimType]} · {claimStatuses[detail.summary.status]}</p>
        <p className="mt-2 text-sm">Submitted <ClaimTime value={detail.summary.submittedAt} /></p>
        <p className="mt-1 text-sm">Original handover <ClaimTime value={detail.handedOverAt} /></p>
        {detail.summary.status === "NEED_MORE_INFO" && (
          <div className="mt-3 rounded-lg border border-ring-primary/15 p-3 text-sm">
            <p className="font-semibold">What we need from you</p>
            {detail.requiredInfo && <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{detail.requiredInfo}</p>}
            <p className="mt-1">Add a note or photos in the evidence section below.</p>
          </div>
        )}
        {detail.summary.status === "INSPECTION_REQUIRED" && (
          <p className="mt-3 text-sm">Bring the ring and any applicable stone certificates to the Store for inspection.</p>
        )}
        {detail.timeline.length > 0 && (
          <ol aria-label="Claim status history" className="mt-3 divide-y divide-ring-primary/12">
            {detail.timeline.map(({ status, occurredAt }, index) => (
              <li key={`${status}:${occurredAt}:${index}`} className="flex flex-wrap gap-x-4 gap-y-1 py-2 text-sm">
                <span className="font-medium">{claimStatuses[status]}</span>
                <ClaimTime value={occurredAt} />
              </li>
            ))}
          </ol>
        )}
      </section>
      {detail.summary.status === "READY_FOR_RETURN" && <AccountClaimHandback key={`handback-${detail.summary.claimId}`}
        claimId={detail.summary.claimId} page={page} listStatus={listStatus} className={panelClass} buttonClass={actionClass} audience={audience} />}
      <AccountClaimCancellation key={`cancellation-${detail.summary.claimId}`} summary={detail.summary} cancellation={result.cancellation}
        page={page} listStatus={listStatus} className={panelClass} buttonClass={actionClass}
        onAttempt={onCancelAttempt} onOutcome={onCancelOutcome} audience={audience} />
      <ClaimEligibility key={`eligibility-${detail.summary.claimId}`} claimId={detail.summary.claimId} page={page} status={listStatus} audience={audience} />
      <AccountClaimEvidence key={`evidence-${detail.summary.claimId}`} detail={detail} page={page} listStatus={listStatus} refresh={retry} className={panelClass} audience={audience} />
      <section className={panelClass} aria-labelledby="service-quotes-heading">
        <h3 id="service-quotes-heading" className="text-lg font-semibold">Service quotes</h3>
        {quotes.state === "unavailable" ? (
          <>
            <p className="mt-2 text-sm" role="status">Service quotes are temporarily unavailable.</p>
            <button type="button" className={`${actionClass} mt-3`} onClick={retry}>Try quotes again</button>
          </>
        ) : quotes.items.length === 0 ? <p className="mt-2 text-sm">No service quotes have been issued.</p> : (
          <ul className="mt-3 divide-y divide-ring-primary/12">
            {quotes.items.map((quote) => (
              <li key={quote.id} className="py-3 text-sm">
                <p className="font-semibold wrap-anywhere">{quote.quoteNo} · {quoteStatuses[quote.status]}</p>
                <p className="mt-1">Version {quote.versionNo} · {new Intl.NumberFormat("en-GB", {
                  style: "currency", currency: quote.currency,
                }).format(quote.totalAmount)}</p>
                <p className="mt-1">Issued <ClaimTime value={quote.issuedAt} /></p>
                {quote.validUntil && <p className="mt-1">Valid until <ClaimTime value={quote.validUntil} /></p>}
                {quote.acceptedAt && <p className="mt-1">Accepted <ClaimTime value={quote.acceptedAt} /></p>}
                {quote.balance && (
                  <dl className="mt-3 grid gap-x-4 gap-y-2 rounded-lg border border-ring-primary/12 p-3 sm:grid-cols-2">
                    <div className="min-w-0">
                      <dt>{quote.status === "ISSUED" ? "Balance if accepted" : "Remaining balance"}</dt>
                      <dd className="font-semibold wrap-anywhere">{serviceMoney.format(quote.balance.amountDue)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt>Payments received</dt>
                      <dd className="font-semibold wrap-anywhere">{serviceMoney.format(quote.balance.paidAmount)}</dd>
                    </div>
                    {quote.balance.carriedOverAmount > 0 && <div className="min-w-0">
                      <dt>Credit from earlier quotes</dt>
                      <dd className="font-semibold wrap-anywhere">{serviceMoney.format(quote.balance.carriedOverAmount)}</dd>
                    </div>}
                    {quote.balance.pendingRefundAmount > 0 && <div className="min-w-0">
                      <dt>Refund pending</dt>
                      <dd className="font-semibold wrap-anywhere">{serviceMoney.format(quote.balance.pendingRefundAmount)}</dd>
                    </div>}
                  </dl>
                )}
                {canDeclineUnpaidServiceQuote(quote, quotes.items) &&
                  detail.summary.claimType === "MAINTENANCE" && detail.summary.status === "RESOLUTION_IN_PROGRESS" && (
                    <ClaimQuoteDecline claimId={detail.summary.claimId} quoteId={quote.id} audience={audience}
                      buttonClass={actionClass} refresh={retry} />
                  )}
                {quotes.review?.terms.quoteId === quote.id && (
                  <>
                    {!quote.validUntil && <p className="mt-1">No expiration date is specified.</p>}
                    <AccountClaimQuoteAcceptance key={quotes.review.snapshot} review={quotes.review} total={quote.totalAmount}
                      claimId={detail.summary.claimId} page={page} listStatus={listStatus} refresh={retry} audience={audience} />
                  </>
                )}
                  {detail.summary.claimType === "MAINTENANCE" &&
                    ((detail.summary.status === "RESOLUTION_IN_PROGRESS" && canPayServiceQuote(quote, quotes.items)) ||
                      canReadSettledServicePayment(quote, quotes.items)) && (
                    <ClaimPayment key={detail.summary.claimId + ":" + quote.id} claimId={detail.summary.claimId} quoteId={quote.id} audience={audience}
                      page={page} listStatus={listStatus} buttonClass={actionClass} />
                  )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

type Eligibility = ReturnType<typeof accountClaimEligibilitySchema.parse>["eligibility"];

function ClaimEligibility({ claimId, page, status, audience }: { claimId: string; page: number; status?: ClaimStatus; audience: ClaimAudience }) {
  const [view, setView] = useState<{ state: "idle" | "loading" | "error" } | { state: "ready"; result: Eligibility }>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);

  async function load() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setView({ state: "loading" });
    const query = new URLSearchParams({ page: String(page), claim: claimId, eligibility: "summary" });
    if (status) query.set("status", status);
    const request = () => fetch(`${claimWorkspacePath(audience)}?${query}`, { credentials: "same-origin", cache: "no-store", redirect: "error", signal });
    try {
      let response = await request();
      if (audience === "account" && response.status === 401 && (await accountClient.session()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      if (!response.ok) throw new Error("Eligibility unavailable");
      const data = accountClaimEligibilitySchema.parse(await response.json());
      signal.throwIfAborted();
      if (data.claimId !== claimId) throw new Error("Eligibility was returned for another claim");
      setView({ state: "ready", result: data.eligibility });
    } catch {
      if (!signal.aborted) setView({ state: "error" });
    } finally {
      activeRequest.current = null;
    }
  }

  const availability = (open: boolean) => open ? "Open at submission" : "Closed at submission";
  return (
    <section className={panelClass} aria-labelledby="claim-eligibility-heading">
      <h3 id="claim-eligibility-heading" className="text-lg font-semibold">Coverage at submission</h3>
      {view.state === "error" && <p className="mt-2 text-sm" role="status">Coverage could not be loaded.</p>}
      {view.state === "ready" ? (
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="font-medium">Warranty window</dt>
            <dd>{availability(view.result.warranty.coveredAtSubmission)} · Ends <ClaimTime value={view.result.warranty.until} /></dd></div>
          <div><dt className="font-medium">Direct return window</dt>
            <dd>{availability(view.result.directReturn.openAtSubmission)} · Ends <ClaimTime value={view.result.directReturn.until} /></dd></div>
          <div><dt className="font-medium">Maintenance plan</dt>
            <dd>{view.result.plan ? (view.result.plan.usableAtSubmission ? "Usable at submission" : "Unavailable at submission") : "No purchased plan"}</dd></div>
        </dl>
      ) : (
        <button type="button" className={`${actionClass} mt-3 disabled:cursor-default disabled:opacity-60`}
          disabled={view.state === "loading"} onClick={() => void load()}>
          {view.state === "loading" ? "Loading coverage…" : "View coverage"}
        </button>
      )}
    </section>
  );
}

export function AccountClaims({ audience = "account", initialSelection = { page: 1 } }: {
  audience?: ClaimAudience; initialSelection?: Selection;
}) {
  const [selection, setSelection] = useState(initialSelection);
  const [view, setView] = useState<View>({ state: "loading" });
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
      setView((previous) => keepDetail && previous.state === "detail" && next.state === "error" && next.message === unavailable
        ? previous : next);
      return next.state === "detail" && next.result.quotes.state === "ready";
    }
    return requestClaims(target, audience, controller.signal).then(accept, () => accept({ state: "error", message: unavailable }));
  }, [audience]);

  useEffect(() => {
    load(selection);
    return () => activeRequest.current?.abort();
  }, [load, selection]);

  useEffect(() => {
    function recheck() {
      if (!cancellationInProgress.current) load(selection);
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.data !== (audience === "guest" ? guestOrderAccessChanged : accountSessionChanged)) return;
      activeRequest.current?.abort();
      setCancellationNotice(undefined);
      setView({ state: "loading" });
      setSelection({ page: 1 });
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
    <section className="mt-6" aria-busy={view.state === "loading"}>
      {cancellationNotice && view.state !== "signed-out" && (
        "receipt" in cancellationNotice ? (
          <CustomerNotice className="mb-4">
            Claim {cancellationNotice.claimNo} was cancelled on <ClaimTime value={cancellationNotice.receipt.cancelledAt} />.
          </CustomerNotice>
        ) : <CustomerNotice tone="error" className="mb-4">{cancellationNotice.error}</CustomerNotice>
      )}
      {!selection.claimId && view.state !== "signed-out" && (
        <label className={cn(customerUi.label, "mb-6 max-w-xs")}>
          Claim status
          <select className={customerUi.control}
            value={selection.status ?? ""} onChange={(event) => select({ page: 1, status: claimStatus.safeParse(event.target.value).data }, false)}>
            <option value="">All statuses</option>
            {claimStatus.options.map((status) => <option key={status} value={status}>{claimStatuses[status]}</option>)}
          </select>
        </label>
      )}
      {view.state === "loading" && <CustomerLoading>Loading claims…</CustomerLoading>}
      {view.state === "signed-out" && (
        audience === "guest" ? <CustomerState titleRef={heading} title="View your guest claims"
          description="Verify the email you used at checkout to access claims for that order.">
          <Link href="/order-status?view=guest" className={listAction}>Verify email in Guest Orders</Link>
        </CustomerState> : <CustomerAccess titleRef={heading} title={selection.claimId ? "Open your claim" : "Track your claims"}
          description="Sign in to see claim updates or respond to a request from Memora."
          href={accountSignInHref(`/account/claims?${returnQuery}`)} />
      )}
      {view.state === "error" && (
        <CustomerState titleRef={heading} title="Could not load claims" description={view.message} error>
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
                      View claim <ArrowRight size={16} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : <CustomerState titleRef={heading} title={view.result.page > 1 ? "There are no claims on this page."
            : selection.status ? "No claims match the selected status." : "You have no claims yet."} />}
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
          <button type="button" className={`${actionClass} mb-4`} onClick={back}>
            <ArrowLeft size={16} aria-hidden /> Back to claims
          </button>
          <h2 ref={heading} tabIndex={-1} className="mb-4 text-xl font-semibold wrap-anywhere">{view.result.detail.summary.claimNo}</h2>
          <ClaimDetail result={view.result} page={selection.page} listStatus={selection.status} retry={() => load(selection, true)} audience={audience}
            onCancelAttempt={onCancelAttempt} onCancelOutcome={(outcome) => {
              select({ page: 1, status: selection.status });
              setCancellationNotice({ ...outcome, claimNo: view.result.detail.summary.claimNo });
            }} />
        </>
      )}
    </section>
  );
}
