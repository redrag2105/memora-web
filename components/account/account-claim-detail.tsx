import { useEffect, useRef, useState } from "react";
import { AccountClaimCancellation, type ClaimCancellationOutcome } from "@/components/account/account-claim-cancellation";
import { AccountClaimEvidence } from "@/components/account/account-claim-evidence";
import { AccountClaimHandback } from "@/components/account/account-claim-handback";
import { AccountClaimQuoteAcceptance } from "@/components/account/account-claim-quote-acceptance";
import { ClaimPayment } from "@/components/account/claim-payment";
import { ClaimQuoteDecline } from "@/components/account/claim-quote-decline";
import { Skeleton } from "@/components/ui/skeleton";
import {
  accountClaimEligibilitySchema, canDeclineServiceQuote, canPayServiceQuote, canReadSettledServicePayment, claimWorkspacePath,
  type AccountClaimView, type ClaimAudience, type ClaimStatus,
} from "@/lib/account-claims";
import { retailCarePlanCode, retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { secondaryAction } from "./orders/order-actions";
import { accountClient } from "@/lib/account-client";

const panelClass = "min-w-0 rounded-2xl border border-ring-primary/12 bg-white/75 p-4 sm:p-6";
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const dayFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
const planStatuses = {
  PENDING: "Pending activation", ACTIVE: "Active", SUSPENDED: "Suspended", CANCELLED: "Cancelled", EXPIRED: "Expired",
};
const serviceMoney = new Intl.NumberFormat("en-GB", { style: "currency", currency: "VND" });
export const claimTypes = { WARRANTY: "Warranty", MAINTENANCE: "Maintenance", RETURN: "Return" };
export const claimStatuses = {
  DRAFT: "Draft", SUBMITTED: "Submitted", TRIAGE_PENDING: "Awaiting review", INSPECTION_REQUIRED: "Inspection required",
  DECISION_PENDING: "Decision pending", NEED_MORE_INFO: "More information needed", RESOLUTION_IN_PROGRESS: "Resolution in progress",
  READY_FOR_RETURN: "Ready for return", CLOSED: "Closed", REJECTED: "Rejected", CANCELLED: "Cancelled",
};
const quoteStatuses = {
  ISSUED: "Issued", ACCEPTED: "Accepted", EXPIRED: "Expired", REJECTED: "Rejected", DECLINED: "Declined",
  SUPERSEDED: "Superseded", CANCELLED: "Cancelled", INVALIDATED: "Invalidated",
};

export function ClaimTime({ value }: { value: string }) {
  return <time dateTime={value}>{dateFormat.format(new Date(value))}</time>;
}

function ClaimDay({ value }: { value: string }) {
  return <time dateTime={value}>{dayFormat.format(new Date(value))}</time>;
}

export function ClaimDetail({ result, retry, page, listStatus, onCancelAttempt, onCancelOutcome, audience }: {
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
        {detail.estimatedCompletionDate && (
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg bg-ring-primary/5 p-3 text-sm">
            <span className="font-medium">Estimated completion</span>
            <ClaimDay value={detail.estimatedCompletionDate} />
          </div>
        )}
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
        claimId={detail.summary.claimId} page={page} listStatus={listStatus} className={panelClass} buttonClass={secondaryAction} audience={audience} />}
      <AccountClaimCancellation key={`cancellation-${detail.summary.claimId}`} summary={detail.summary} cancellation={result.cancellation}
        page={page} listStatus={listStatus} className={panelClass} buttonClass={secondaryAction}
        onAttempt={onCancelAttempt} onOutcome={onCancelOutcome} audience={audience} />
      <ClaimEligibility key={`eligibility-${detail.summary.claimId}`} claimId={detail.summary.claimId} page={page} status={listStatus} audience={audience} />
      <AccountClaimEvidence key={`evidence-${detail.summary.claimId}`} detail={detail} page={page} listStatus={listStatus} refresh={retry} className={panelClass} audience={audience} />
      <section className={panelClass} aria-labelledby="service-quotes-heading">
        <h3 id="service-quotes-heading" className="text-lg font-semibold">Service quotes</h3>
        {quotes.state === "unavailable" ? (
          <>
            <p className="mt-2 text-sm" role="status">Service quotes are temporarily unavailable.</p>
            <button type="button" className={`${secondaryAction} mt-3`} onClick={retry}>Try quotes again</button>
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
                {quote.balance && quote.status !== "DECLINED" && (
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
                {quote.status === "DECLINED" && !!quote.balance?.pendingRefundAmount && (
                  <p className="mt-3 rounded-lg bg-ring-primary/5 p-3">
                    Service fee refund pending · {serviceMoney.format(quote.balance.pendingRefundAmount)}
                  </p>
                )}
                {canDeclineServiceQuote(quote, quotes.items) &&
                  detail.summary.claimType === "MAINTENANCE" && detail.summary.status === "RESOLUTION_IN_PROGRESS" && (
                    <ClaimQuoteDecline claimId={detail.summary.claimId} quoteId={quote.id} audience={audience}
                      buttonClass={secondaryAction} refresh={retry} />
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
                      page={page} listStatus={listStatus} onSettled={() => void retry()} />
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

function ClaimPlanCoverage({ plan }: { plan: NonNullable<Eligibility["plan"]> }) {
  const { coverage, currentPeriod } = plan;
  const serviceList = (services: string[]) => services.map((code) => {
    const label = code.toLowerCase().replaceAll("_", " ");
    return label.charAt(0).toUpperCase() + label.slice(1);
  }).join(", ");
  return (
    <div className="mt-3 rounded-lg border border-ring-primary/12 p-3">
      <p className="font-semibold capitalize">{plan.planCode === retailCarePlanCode ? retailCarePlanLabel : "Lifetime polishing"}</p>
      <p className="mt-1 text-sm">
        {plan.status && `${planStatuses[plan.status]} · `}
        {plan.usableAtSubmission ? "Usable at submission" : "Unavailable at submission"}
      </p>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        {plan.endsAt && <div><dt className="font-medium">Plan expires</dt><dd><ClaimDay value={plan.endsAt} /></dd></div>}
        {currentPeriod && (
          <div><dt className="font-medium">Benefit period for this claim</dt>
            <dd><ClaimDay value={currentPeriod.startsAt} /> – <ClaimDay value={currentPeriod.endsAt} /></dd>
            <dd>{currentPeriod.used} of {currentPeriod.limit} visits used or reserved</dd>
          </div>
        )}
        {coverage?.availableVisits !== undefined && (
          <div><dt className="font-medium">Visits remaining</dt><dd>{coverage.availableVisits}</dd></div>
        )}
        {!!coverage?.coveredServices.length && (
          <div><dt className="font-medium">Covered services</dt><dd>{serviceList(coverage.coveredServices)}</dd></div>
        )}
        {!!coverage?.excludedServices.length && (
          <div><dt className="font-medium">Excluded services</dt><dd>{serviceList(coverage.excludedServices)}</dd></div>
        )}
      </dl>
    </div>
  );
}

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
      if (audience === "account" && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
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
        <>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-medium">Warranty window</dt>
              <dd>{availability(view.result.warranty.coveredAtSubmission)} · Ends <ClaimTime value={view.result.warranty.until} /></dd></div>
            <div><dt className="font-medium">Direct return window</dt>
              <dd>{availability(view.result.directReturn.openAtSubmission)} · Ends <ClaimTime value={view.result.directReturn.until} /></dd></div>
          </dl>
          {view.result.plan ? <ClaimPlanCoverage plan={view.result.plan} /> : <p className="mt-3 text-sm">No purchased maintenance plan.</p>}
        </>
      ) : view.state === "loading" ? (
        <div className="mt-3" role="status">
          <span className="sr-only">Loading coverage</span>
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-10 w-full max-w-52" />
            <Skeleton className="h-10 w-full max-w-52" />
          </div>
          <Skeleton className="mt-3 h-20 w-full rounded-lg" />
        </div>
      ) : (
        <button type="button" className={`${secondaryAction} mt-3`} onClick={() => void load()}>
          {view.state === "error" ? "Try coverage again" : "View coverage"}
        </button>
      )}
    </section>
  );
}
