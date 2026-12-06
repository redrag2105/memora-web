"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AccountClaimEvidence } from "@/components/account/account-claim-evidence";
import { AccountClaimQuoteAcceptance } from "@/components/account/account-claim-quote-acceptance";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import {
  accountClaimsPageSchema, accountClaimViewSchema, claimStatus, type AccountClaimsPage, type AccountClaimView, type ClaimStatus,
} from "@/lib/account-claims";

type Selection = { page: number; claimId?: string; status?: ClaimStatus };
type View =
  | { state: "loading" | "signed-out" }
  | { state: "error"; message: string }
  | { state: "list"; result: AccountClaimsPage }
  | { state: "detail"; result: AccountClaimView };

const actionClass = "inline-flex w-fit min-w-0 cursor-pointer items-center gap-2 rounded-full border border-ring-primary/20 bg-white px-4 py-2.5 text-sm font-semibold hover:border-ring-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary";
const panelClass = "min-w-0 rounded-2xl border border-ring-primary/12 bg-white/75 p-4 sm:p-6";
const unavailable = "Claims are temporarily unavailable. Please try again.";
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const claimTypes = { WARRANTY: "Warranty", MAINTENANCE: "Maintenance", RETURN: "Return" };
const claimStatuses = {
  DRAFT: "Draft", SUBMITTED: "Submitted", TRIAGE_PENDING: "Awaiting review", INSPECTION_REQUIRED: "Inspection required",
  DECISION_PENDING: "Decision pending", RESOLUTION_IN_PROGRESS: "Resolution in progress",
  READY_FOR_RETURN: "Ready for return", CLOSED: "Closed", REJECTED: "Rejected", CANCELLED: "Cancelled",
};
const quoteStatuses = {
  ISSUED: "Issued", ACCEPTED: "Accepted", EXPIRED: "Expired", REJECTED: "Rejected",
  SUPERSEDED: "Superseded", CANCELLED: "Cancelled", INVALIDATED: "Invalidated",
};

function ClaimTime({ value }: { value: string }) {
  return <time dateTime={value}>{dateFormat.format(new Date(value))}</time>;
}

async function requestClaims(selection: Selection, signal: AbortSignal): Promise<View> {
  const query = new URLSearchParams({ page: String(selection.page) });
  if (selection.claimId) query.set("claim", selection.claimId);
  if (selection.status) query.set("status", selection.status);
  const request = () => fetch(`/api/account/claims?${query}`, {
    credentials: "same-origin", cache: "no-store", redirect: "error", signal,
  });
  let response = await request();
  if (response.status === 401) {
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

function ClaimDetail({ result, retry, page, listStatus }: {
  result: AccountClaimView; retry: () => Promise<boolean>; page: number; listStatus?: ClaimStatus;
}) {
  const { detail, quotes } = result;
  return (
    <div className="grid gap-4">
      <section className={panelClass} aria-labelledby="claim-status-heading">
        <h3 id="claim-status-heading" className="text-lg font-semibold">Claim status</h3>
        <p className="mt-2 font-semibold">{claimTypes[detail.summary.claimType]} · {claimStatuses[detail.summary.status]}</p>
        <p className="mt-2 text-sm">Submitted <ClaimTime value={detail.summary.submittedAt} /></p>
        <p className="mt-1 text-sm">Original handover <ClaimTime value={detail.handedOverAt} /></p>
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
      <AccountClaimEvidence key={detail.summary.claimId} detail={detail} page={page} listStatus={listStatus} refresh={retry} className={panelClass} />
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
                {quotes.review?.terms.quoteId === quote.id && (
                  <>
                    {!quote.validUntil && <p className="mt-1">No expiration date is specified.</p>}
                    <AccountClaimQuoteAcceptance key={quotes.review.snapshot} review={quotes.review} total={quote.totalAmount}
                      claimId={detail.summary.claimId} page={page} listStatus={listStatus} refresh={retry} />
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function AccountClaims() {
  const [selection, setSelection] = useState<Selection>({ page: 1 });
  const [view, setView] = useState<View>({ state: "loading" });
  const activeRequest = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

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
    return requestClaims(target, controller.signal).then(accept, () => accept({ state: "error", message: unavailable }));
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
      setSelection({ page: 1 });
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setView({ state: "loading" });
        recheck();
      }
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
      heading.current?.focus();
    }
  }, [view]);

  function select(target: Selection, focusHeading = true) {
    activeRequest.current?.abort();
    moveFocus.current = focusHeading;
    setView({ state: "loading" });
    setSelection(target);
  }

  const back = () => select({ page: selection.page, status: selection.status });
  const retry = () => select({ ...selection });
  return (
    <section className="mt-6" aria-busy={view.state === "loading"}>
      {!selection.claimId && view.state !== "signed-out" && (
        <label className="mb-4 grid max-w-xs gap-1 text-sm font-semibold">
          Claim status
          <select className="min-w-0 rounded-lg border border-ring-primary/20 bg-white px-3 py-2 text-sm focus-visible:outline-2"
            value={selection.status ?? ""} onChange={(event) => select({ page: 1, status: claimStatus.safeParse(event.target.value).data }, false)}>
            <option value="">All statuses</option>
            {claimStatus.options.map((status) => <option key={status} value={status}>{claimStatuses[status]}</option>)}
          </select>
        </label>
      )}
      {view.state === "loading" && <p role="status">Loading claims…</p>}
      {view.state === "signed-out" && (
        <div className={panelClass}>
          <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">Sign in to view your claims</h2>
          <Link href="/account" className={`${actionClass} mt-4`}>Go to Account</Link>
        </div>
      )}
      {view.state === "error" && (
        <div className={panelClass}>
          <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">Could not load claims</h2>
          <p role="alert" className="mt-2 text-sm">{view.message}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={actionClass} onClick={retry}>Try again</button>
            {selection.claimId && <button type="button" className={actionClass} onClick={back}>Back to claims</button>}
          </div>
        </div>
      )}
      {view.state === "list" && (
        <>
          <h2 ref={heading} tabIndex={-1} className="mb-3 text-lg font-semibold">Your claims</h2>
          {view.result.claims.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {view.result.claims.map((claim) => (
                <li key={claim.claimId} className={panelClass}>
                  <h3 className="font-semibold wrap-anywhere">{claim.claimNo}</h3>
                  <p className="mt-2 text-sm">{claimTypes[claim.claimType]} · {claimStatuses[claim.status]}</p>
                  <p className="mt-1 text-sm">Submitted <ClaimTime value={claim.submittedAt} /></p>
                  <button type="button" className={`${actionClass} mt-4`} aria-label={`View claim ${claim.claimNo}`}
                    onClick={() => select({ page: view.result.page, claimId: claim.claimId, status: selection.status })}>
                    View claim <ArrowRight size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className={panelClass}>{view.result.page > 1 ? "There are no claims on this page."
            : selection.status ? "No claims match the selected status." : "You have no claims yet."}</p>}
          {(view.result.totalPages > 1 || view.result.page > 1) && (
            <nav aria-label="Claim pages" className="mt-5 flex flex-wrap items-center gap-3">
              {view.result.page > 1 && (
                <button type="button" className={actionClass} onClick={() => select({ page: view.result.page - 1, status: selection.status })}>Previous</button>
              )}
              <span className="text-sm">Page {view.result.page}</span>
              {view.result.page < view.result.totalPages && (
                <button type="button" className={actionClass} onClick={() => select({ page: view.result.page + 1, status: selection.status })}>Next</button>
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
          <ClaimDetail result={view.result} page={selection.page} listStatus={selection.status} retry={() => load(selection, true)} />
        </>
      )}
    </section>
  );
}
