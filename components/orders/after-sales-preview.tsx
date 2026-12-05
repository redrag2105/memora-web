"use client";

import { useState } from "react";
import { formatVND } from "@/lib/formatters";
import {
  claimIsReturn, claimPolishingCoverage, claimRefundAmount, claimReturnReceivedAt, claimServiceCredit, claimServiceDue,
  unworkedClaim, type AfterSalesClaim, type AfterSalesDecision, type AfterSalesEvent, type ClaimAction, type MaintenanceScope,
} from "@/lib/prototype/after-sales";
import { orderReference } from "@/lib/prototype/orders";
import type { PrototypeOrderRecord } from "@/lib/prototype/orders";

const action = "min-h-11 max-w-full cursor-pointer rounded-full border border-ring-primary/20 px-4 py-2 text-left text-sm font-medium hover:border-ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const field = "block min-h-11 w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2";

export function AfterSalesPreview({ record, claim, at, busy, send, save }: {
  record: PrototypeOrderRecord;
  claim: AfterSalesClaim;
  at: string;
  busy: boolean;
  send: (action: ClaimAction) => Promise<boolean>;
  save: (event: AfterSalesEvent) => Promise<boolean>;
}) {
  const [proposedDecision, setProposedDecision] = useState<AfterSalesDecision>("MAINTENANCE");
  if (process.env.NODE_ENV !== "development" || claim.closure) return null;
  const outcome = claim.decision?.outcome;
  const evidence = claim.evidenceRequests.at(-1);
  const quote = claim.quotes.at(-1);
  const quoteDeclined = quote?.reply?.accepted === false;
  const recovery = claim.warrantyRecovery;
  const offer = recovery?.offers.at(-1);
  const isReturn = claimIsReturn(claim);
  const hasReturnReceipt = !!claimReturnReceivedAt(claim);
  const canDecide = !outcome && (!evidence || !!evidence.reply);
  const qualifying = claim.issue.category === "DEFECT" || claim.issue.category === "MISMATCH";
  const plan = claimPolishingCoverage(record, claim, at);
  const maintenance = outcome === "MAINTENANCE" && !!claim.intake && !claim.work && !quoteDeclined;
  const canStart = !!claim.intake && !claim.work && !recovery && (outcome === "WARRANTY" ||
    maintenance && (quote ? claimServiceDue(claim) === 0 : !!plan.period));
  const refund = claim.refunds.at(-1);
  const refundAmount = claimRefundAmount(record, claim);
  const refundReady = isReturn ? !!claim.returnDisposition : quoteDeclined && !!refundAmount;
  const refundSettled = refund?.outcome === "succeeded";
  const canClose = isReturn ? refundSettled : unworkedClaim(claim) && !claim.intake && claimServiceCredit(claim) === 0;
  const due = claimServiceDue(claim);
  const hasAction = canDecide || (outcome && outcome !== "REJECTED" && !claim.intake) || maintenance ||
    canStart || (claim.work && !claim.qc && !recovery) || (hasReturnReceipt && !claim.returnDisposition) ||
    (outcome === "WARRANTY" && claim.intake && !claim.qc && !recovery) ||
    (recovery && (!offer || offer.reply?.accepted === false || (offer.reply?.accepted && !recovery.receipt))) ||
    (refundReady && !refundSettled) || canClose;
  if (!hasAction) return null;

  return (
    <details className="space-y-3 rounded-xl border border-ring-primary/12 p-3 text-sm">
      <summary className="cursor-pointer font-medium">Local atelier preview</summary>
      {canDecide && <>
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void send({ type: "request-evidence", requestId: orderReference("INFO-"), message: String(data.get("message") ?? "") });
        }}>
          <label className="block space-y-1">Information to request
            <textarea className={field} name="message" required maxLength={1000} rows={2} />
          </label>
          <button type="submit" disabled={busy} className={action}>Request more information</button>
        </form>
        <form className="space-y-2 border-t border-ring-primary/10 pt-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void send({ type: "resolve-claim", outcome: proposedDecision, reason: String(data.get("reason") ?? ""),
            serviceScope: proposedDecision === "MAINTENANCE" ? data.get("serviceScope") as MaintenanceScope : undefined });
        }}>
          <label className="block space-y-1">Decision
            <select name="outcome" value={proposedDecision} onChange={(event) => setProposedDecision(event.target.value as AfterSalesDecision)} className={field}>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="WARRANTY" disabled={!qualifying || !claim.warrantyInWindow}>Warranty</option>
              <option value="RETURN" disabled={!qualifying || !claim.directReturnInWindow}>Return</option>
              <option value="REJECTED">Decline claim</option>
            </select>
          </label>
          {proposedDecision === "MAINTENANCE" && <label className="block space-y-1">Maintenance scope
            <select name="serviceScope" className={field}>
              <option value="OTHER">Other maintenance</option>
              <option value="STANDARD_POLISHING">Standard polishing</option>
            </select>
          </label>}
          <label className="block space-y-1">Decision reason
            <textarea className={field} name="reason" required maxLength={1000} rows={2} />
          </label>
          <button type="submit" disabled={busy} className={action}>Record decision</button>
        </form>
      </>}
      {outcome && outcome !== "REJECTED" && !claim.intake && <button type="button" disabled={busy} className={action}
        onClick={() => send({ type: "record-intake", ringId: claim.ringId, reference: orderReference("INTAKE-") })}>
        Record sample store intake
      </button>}
      {maintenance && plan.pending && <div className="space-y-2">
        <p className="text-shop-muted">The purchased polishing plan needs an activation record.</p>
        <button type="button" disabled={busy} className={action}
          onClick={() => save({ type: "activate-polishing", ringId: claim.ringId, reference: orderReference("PLAN-") })}>
          Record sample plan activation
        </button>
      </div>}
      {maintenance && !plan.pending && !plan.period && <form className="space-y-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void send({ type: "issue-service-quote", quoteId: orderReference("SERVICE-QUOTE-"),
          amount: Number(data.get("amount")), scope: String(data.get("scope") ?? "") });
      }}>
        <label className="block space-y-1">Service scope
          <textarea className={field} name="scope" defaultValue={quote?.scope} maxLength={1000} rows={2} required />
        </label>
        <label className="block space-y-1">Service total (VND)
          <input className={field} type="number" name="amount" min={Math.max(1, claimServiceCredit(claim))} step={1}
            defaultValue={quote?.amount ?? 350_000} required />
        </label>
        <button type="submit" disabled={busy} className={action}>{quote ? "Issue revised service quote" : "Issue service quote"}</button>
      </form>}
      {maintenance && quote && !!due && <button type="button" disabled={busy} className={action}
        onClick={() => send({ type: "pay-service", quoteId: quote.id, amount: due, outcome: "failed", reference: orderReference("SERVICE-PAY-") })}>
        Simulate service payment failure
      </button>}
      {canStart && <button type="button" disabled={busy} className={action}
        onClick={() => send({ type: "start-service", reference: orderReference("SERVICE-WORK-") })}>Start sample service</button>}
      {claim.work && !claim.qc && !recovery && <button type="button" disabled={busy} className={action}
        onClick={() => send({ type: "pass-service-qc", workReference: claim.work!.reference, reference: orderReference("SERVICE-QC-") })}>
        Record sample service QC pass
      </button>}
      {outcome === "WARRANTY" && claim.intake && !claim.qc && !recovery && <form className="space-y-2" onSubmit={(event) => {
        event.preventDefault();
        void send({ type: "record-warranty-failure", workReference: claim.work?.reference, reference: orderReference("WARRANTY-HOLD-"),
          reason: String(new FormData(event.currentTarget).get("warrantyFailure") ?? "") });
      }}>
        <label className="block space-y-1">Why is warranty repair unavailable?
          <textarea className={field} name="warrantyFailure" required maxLength={1000} rows={2} />
        </label>
        <button type="submit" disabled={busy} className={action}>Record sample warranty recovery hold</button>
      </form>}
      {recovery && (!offer || offer.reply?.accepted === false) && <form className="space-y-2" onSubmit={(event) => {
        event.preventDefault();
        void send({ type: "offer-warranty-return", offerId: orderReference("WARRANTY-RETURN-"),
          note: String(new FormData(event.currentTarget).get("warrantyOffer") ?? "") });
      }}>
        <label className="block space-y-1">Warranty return proposal
          <textarea className={field} name="warrantyOffer" required maxLength={1000} rows={2} />
        </label>
        <button type="submit" disabled={busy} className={action}>Offer warranty return</button>
      </form>}
      {recovery && offer?.reply?.accepted && !recovery.approval && <button type="button" disabled={busy} className={action}
        onClick={() => send({ type: "approve-warranty-return", offerId: offer.id, reference: orderReference("WARRANTY-APPROVAL-") })}>
        Record sample warranty return approval
      </button>}
      {recovery?.approval && !recovery.receipt && <button type="button" disabled={busy} className={action}
        onClick={() => send({ type: "record-warranty-return-receipt", ringId: claim.ringId, reference: orderReference("RETURN-RECEIPT-") })}>
        Record sample warranty return receipt
      </button>}
      {hasReturnReceipt && !claim.returnDisposition && <button type="button" disabled={busy} className={action}
        onClick={() => send({ type: "record-return-disposition", reference: orderReference("RETURN-INSPECTION-") })}>
        Record sample return inspection and disposition
      </button>}
      {refundReady && !refundSettled && (refundAmount ? <div className="space-y-2">
        <p className="text-shop-muted">Refund for this claim · {formatVND(refundAmount)}</p>
        <div className="flex flex-wrap gap-2">
          {(["pending", "failed", "succeeded"] as const).map((status) => <button key={status} type="button"
            disabled={busy || (status === "pending" && refund?.outcome === "pending")} className={action}
            onClick={() => send({ type: "record-claim-refund", outcome: status, amount: refundAmount,
              reference: refund?.outcome === "pending" ? refund.reference : orderReference("CLAIM-REFUND-") })}>
            {status === "succeeded" ? "Record sample refund settlement" : status === "pending" ? "Record pending refund" : "Record failed refund"}
          </button>)}
        </div>
      </div> : <p className="text-shop-muted">Finance needs to verify the paid amount attributable to this ring.</p>)}
      {canClose && <button type="button" disabled={busy} className={action}
        onClick={() => send({ type: "close-claim", reference: orderReference("CLAIM-CLOSE-") })}>Close sample claim</button>}
    </details>
  );
}
