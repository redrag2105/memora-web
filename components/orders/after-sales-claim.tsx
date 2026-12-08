"use client";

import { useState } from "react";
import { formatVND } from "@/lib/formatters";
import {
  canOpenRingClaim, claimCategories, claimHandbackReadyAt, claimPolishingCoverage, claimResolutions, claimServiceCredit,
  claimServiceDue, claimStatus, type AfterSalesClaim, type AfterSalesEvent, type ClaimAction,
} from "@/lib/prototype/after-sales";
import { orderReference, type PrototypeOrderRecord } from "@/lib/prototype/orders";
import { canUseReceivingQr, type PlainFulfillment } from "@/lib/prototype/plain-order";
import { ClaimPhotoInput, ClaimPhotoLinks, saveWithClaimImages } from "./claim-evidence";
import { ReceivingDatePanel, useReceivingClock } from "./receiving-date-panel";
import { AfterSalesPreview } from "./after-sales-preview";

const button = "inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center rounded-full border border-ring-primary/20 px-4 py-2 text-center text-sm font-medium hover:border-ring-accent disabled:cursor-not-allowed disabled:opacity-45";
const field = "block w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2";
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

export function AfterSalesClaimView({ record, claim, busy, save, onFollowUp }: {
  record: PrototypeOrderRecord;
  claim: AfterSalesClaim;
  busy: boolean;
  save: (event: AfterSalesEvent) => Promise<boolean>;
  onFollowUp: (opener: HTMLButtonElement) => void;
}) {
  const [resending, setResending] = useState(false);
  const [fileError, setFileError] = useState("");
  const [declining, setDeclining] = useState("");
  const [editingMethod, setEditingMethod] = useState(false);
  const [fulfillment, setFulfillment] = useState<PlainFulfillment>(claim.fulfillment ?? { method: "PICKUP" });
  const ring = record.items.find(({ id }) => id === claim.ringId);
  const ringNumber = record.items.findIndex(({ id }) => id === claim.ringId) + 1;
  const outcome = claim.decision?.outcome;
  const quote = claim.quotes.at(-1);
  const credit = claimServiceCredit(claim);
  const due = claimServiceDue(claim);
  const readyAt = claimHandbackReadyAt(claim);
  const at = useReceivingClock(claim.receiving?.appointment, readyAt, readyAt);
  const plan = claimPolishingCoverage(record, claim, at);
  const evidence = claim.evidenceRequests.at(-1);
  const appointment = claim.receiving?.appointment;
  const mayHandBack = !claim.closure && !!appointment && canUseReceivingQr(claim.receiving ?? {}, readyAt, at);
  const refund = claim.refunds.at(-1);
  const recovery = claim.warrantyRecovery;
  const offer = recovery?.offers.at(-1);
  const lastPayment = claim.payments.findLast((entry) => entry.quoteId === quote?.id);
  const pending = busy || resending;
  const send = (action: ClaimAction) => save({ ...action, claimId: claim.id });
  const publicId = claim.id.slice(-9);

  return (
    <details open={claim.closure ? undefined : true} className="min-w-0 space-y-4 rounded-2xl border border-ring-primary/12 p-4 text-sm wrap-anywhere sm:p-5">
      <summary className="cursor-pointer">
        <span className="font-medium">Ring {ringNumber} · {ring?.name}</span>
        <span role="status" className="ml-2 rounded-full bg-ring-background px-2.5 py-1 text-xs font-medium">{claimStatus(claim)}</span>
      </summary>
      <div className="space-y-2">
        <p className="text-xs text-shop-muted">Case {publicId} · {date.format(new Date(claim.submittedAt))}</p>
        {claim.previousClaimId && <p className="text-xs text-shop-muted">Follow-up to case {claim.previousClaimId.slice(-9)}</p>}
        <p className="font-medium">{claimCategories[claim.issue.category]}</p>
        <p className="whitespace-pre-wrap">{claim.issue.description}</p>
        {claim.issue.discoveredDate && <p className="text-shop-muted">Noticed {date.format(new Date(`${claim.issue.discoveredDate}T00:00:00+07:00`))}</p>}
        {claim.issue.requestedResolution && <p className="text-shop-muted">Requested outcome · {claimResolutions[claim.issue.requestedResolution]}</p>}
        <ClaimPhotoLinks evidence={claim.issue.evidence} />
      </div>
      {claim.evidenceRequests.map((entry) => <div className="space-y-2 rounded-xl bg-ring-background p-3" key={entry.id}>
        <p className="font-medium">Atelier request</p>
        <p className="whitespace-pre-wrap">{entry.message}</p>
        {entry.reply && <>
          <p className="mt-2 font-medium">Your response</p>
          <p className="whitespace-pre-wrap">{entry.reply.note}</p>
          <ClaimPhotoLinks evidence={entry.reply.evidence} />
        </>}
      </div>)}
      {evidence && !evidence.reply && !claim.closure && <form aria-label="Provide requested information" className="space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const data = new FormData(event.currentTarget);
          setFileError("");
          setResending(true);
          try {
            await saveWithClaimImages(data, (files) => send({ type: "reply-evidence", requestId: evidence.id,
              note: String(data.get("note") ?? ""), evidence: files }));
          } catch (problem) {
            setFileError(problem instanceof Error ? problem.message : "Your photos couldn’t be saved.");
          } finally {
            setResending(false);
          }
        }}>
        <label className="block space-y-1">Your response
          <textarea className={field} name="note" maxLength={1500} required rows={3} />
        </label>
        <ClaimPhotoInput />
        {fileError && <p role="alert" className="text-red-800">{fileError}</p>}
        <button className={button} type="submit" disabled={pending}>Send information</button>
      </form>}
      {claim.decision && <div className="space-y-1 rounded-xl bg-ring-background p-3">
        <p className="font-medium">{claim.decision.outcome === "REJECTED" ? "Claim declined" : `${claimResolutions[claim.decision.outcome]} approved`}</p>
        <p className="whitespace-pre-wrap">{claim.decision.reason}</p>
        {claim.decision.serviceScope === "STANDARD_POLISHING" && <p className="text-shop-muted">Service scope · Standard polishing</p>}
        {!quote && !claim.closure && (plan.pending || plan.period || claim.work?.polishingPeriod) && <p className="text-shop-muted">
          {plan.pending ? "The atelier is checking your polishing plan." : "This visit is covered by Lifetime Polishing."}
        </p>}
        {!claim.intake && !claim.closure && outcome !== "REJECTED" && <p className="text-shop-muted">
          Bring this ring and your case reference to the store for intake.
        </p>}
      </div>}
      {recovery && <div className="space-y-2 rounded-xl bg-ring-background p-3">
        <p className="font-medium">Warranty recovery</p>
        <p className="whitespace-pre-wrap">{recovery.failure.reason}</p>
        {offer && <>
          <p className="whitespace-pre-wrap">{offer.note}</p>
          {offer.reply && <p className="font-medium">{offer.reply.accepted ? "Return offer accepted" : "Return offer declined"}</p>}
          {!offer.reply && !claim.closure && <div className="flex flex-wrap gap-2">
            <button className={button} type="button" disabled={pending}
              onClick={() => send({ type: "answer-warranty-return", offerId: offer.id, accepted: true })}>Accept warranty return</button>
            <button className={button} type="button" disabled={pending}
              onClick={() => send({ type: "answer-warranty-return", offerId: offer.id, accepted: false })}>Decline warranty return</button>
          </div>}
        </>}
        {recovery.approval && <p className="text-shop-muted">The return is approved. The atelier will verify receipt and issue the refund.</p>}
      </div>}
      {quote && <div className="space-y-3 border-t border-ring-primary/10 pt-3">
        <h3 className="font-medium">Service quote · Version {quote.version}</h3>
        <p className="whitespace-pre-wrap">{quote.scope}</p>
        <dl className="space-y-2">
          <div className="flex flex-wrap justify-between gap-x-3"><dt>Quoted service total</dt><dd>{formatVND(quote.amount)}</dd></div>
          {credit > 0 && <div className="flex flex-wrap justify-between gap-x-3"><dt>Service payments recorded</dt><dd>{formatVND(credit)}</dd></div>}
          {due !== undefined && <div className="flex flex-wrap justify-between gap-x-3"><dt>Service balance</dt><dd>{formatVND(due)}</dd></div>}
        </dl>
        {quote.reply && <p className="font-medium">{quote.reply.accepted ? "Quote accepted" : "Quote declined"}</p>}
        {!quote.reply && !claim.closure && (
          declining === quote.id ? <div className="space-y-2">
            <p>Decline this quote and return the ring without the quoted service?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} disabled={pending}
                onClick={() => send({ type: "answer-service-quote", quoteId: quote.id, accepted: false })}>Confirm decline</button>
              <button type="button" className={button} onClick={() => setDeclining("")}>Back to quote</button>
            </div>
          </div> : <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={pending}
              onClick={() => send({ type: "answer-service-quote", quoteId: quote.id, accepted: true })}>Accept service quote</button>
            <button type="button" className={button} disabled={pending} onClick={() => setDeclining(quote.id)}>Decline quote</button>
          </div>
        )}
        {!claim.closure && !!due && <>
          {lastPayment?.outcome === "failed" && <p role="status" className="text-red-800">Service payment failed. You can try again.</p>}
          <button type="button" className={button} disabled={pending}
            onClick={() => send({ type: "pay-service", quoteId: quote.id, amount: due, outcome: "succeeded", reference: orderReference("SERVICE-PAY-") })}>
            {lastPayment?.outcome === "failed" ? "Retry service payment" : "Simulate service payment"}
          </button>
        </>}
        {claim.quotes.length > 1 && <details>
          <summary className="cursor-pointer font-medium">Previous service quotes</summary>
          <ul className="space-y-2 pt-2">
            {claim.quotes.slice(0, -1).reverse().map((entry) => <li key={entry.id}>
              <p>Version {entry.version} · {formatVND(entry.amount)} · {entry.reply?.accepted ? "Accepted" : "Superseded"}</p>
              <p className="whitespace-pre-wrap text-shop-muted">{entry.scope}</p>
            </li>)}
          </ul>
        </details>}
        {!!claim.payments.length && <details>
          <summary className="cursor-pointer font-medium">Service payment history</summary>
          <ul className="space-y-2 pt-2">{claim.payments.map((entry) => <li key={entry.reference}>
            <p>{formatVND(entry.amount)} · {entry.outcome === "succeeded" ? "Recorded" : "Failed"} · Quote v{claim.quotes.find(({ id }) => id === entry.quoteId)?.version}</p>
            <p className="text-xs text-shop-muted">{entry.reference}</p>
          </li>)}</ul>
        </details>}
      </div>}
      {refund && <div className="space-y-1 border-t border-ring-primary/10 pt-3">
        <p className="font-medium">{refund.outcome === "succeeded" ? "Refund recorded" : refund.outcome === "failed" ? "Refund needs attention" : "Refund pending"} · {formatVND(refund.amount)}</p>
        <p className="text-xs text-shop-muted">{refund.reference}</p>
      </div>}
      {readyAt && !claim.closure && (!claim.fulfillment || editingMethod) && <form className="space-y-3" onSubmit={async (event) => {
        event.preventDefault();
        if (await send({ type: "choose-handback", fulfillment })) setEditingMethod(false);
      }}>
        <label className="block space-y-1">How would you like your ring returned?
          <select className={field} value={fulfillment.method} onChange={(event) => setFulfillment(event.target.value === "DELIVERY"
            ? { method: "DELIVERY", address: "" } : { method: "PICKUP" })}>
            <option value="PICKUP">Store pickup</option><option value="DELIVERY">Home delivery</option>
          </select>
        </label>
        {fulfillment.method === "DELIVERY" && <label className="block space-y-1">Delivery address
          <textarea className={field} maxLength={300} autoComplete="street-address" required value={fulfillment.address}
            onChange={(event) => setFulfillment({ method: "DELIVERY", address: event.target.value })} />
        </label>}
        <div className="flex flex-wrap gap-2">
          <button className={button} type="submit" disabled={pending}>Save handback method</button>
          {editingMethod && <button className={button} type="button" onClick={() => setEditingMethod(false)}>Keep method</button>}
        </div>
      </form>}
      {readyAt && !claim.closure && claim.fulfillment && !editingMethod && <>
        <p className="text-shop-muted">{claim.fulfillment.method === "DELIVERY" ? `Home delivery · ${claim.fulfillment.address}` : "Store pickup"}</p>
        {!appointment && <button className={button} type="button" onClick={() => {
          if (claim.fulfillment) setFulfillment(claim.fulfillment);
          setEditingMethod(true);
        }}>Change handback method</button>}
        <ReceivingDatePanel order={claim.receiving ?? {}} fulfillment={claim.fulfillment} readyAt={readyAt} settledAt={readyAt} at={at}
          onSave={(event) => send({ type: "claim-receiving", event })} />
        {process.env.NODE_ENV === "development" && mayHandBack && <button className={button} type="button" disabled={pending}
          onClick={() => send({ type: "claim-receiving", event: { type: "record-handover", appointmentId: appointment.id,
            credential: appointment.credential, ringItemIds: [claim.ringId], reference: orderReference("SERVICE-HANDOVER-") } })}>
          Record sample service handback
        </button>}
      </>}
      {claim.closure && <div className="space-y-2">
        <p className="text-shop-muted">Closed {date.format(new Date(claim.closure.at))} · {claim.closure.reference}</p>
        {canOpenRingClaim(record, claim.ringId) && <button className={button} type="button" onClick={(event) => onFollowUp(event.currentTarget)}>Start a follow-up claim</button>}
      </div>}
      <AfterSalesPreview record={record} claim={claim} at={at} busy={pending} send={send} save={save} />
    </details>
  );
}
