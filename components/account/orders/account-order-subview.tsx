import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { AccountOrderClaim } from "@/components/account/account-order-claim";
import { AccountRingDraft } from "@/components/account/account-ring-draft";
import { AccountDesignReview } from "@/components/account/account-design-review";
import { ResumePayOs } from "@/components/account/resume-pay-os";
import { AccountRingConstraints } from "@/components/account/account-ring-constraints";
import { AccountSourceProcessing } from "@/components/account/account-source-processing";
import { AccountSoundwaveSource } from "@/components/account/account-soundwave-source";
import { AccountSoundwaveCheck } from "@/components/account/account-soundwave-check";
import { AccountSoundwaveRecovery } from "@/components/account/account-soundwave-recovery";
import { canStartOrderClaim } from "@/lib/account-claim-submission";
import type { AccountOrderReceipt, AccountPaymentView, AccountRingHistory, OrderStatusSelection as Selection } from "@/lib/account-orders";
import { actionClass, primaryAction, Info, label, orderTime, personalizationLabels } from "./account-order-records";
import { detailSection as panelClass, orderMoney as money } from "./order-detail-layout";

function RingReplacementCertificates({ certificates }: {
  certificates: NonNullable<AccountRingHistory["replacementCertificates"]>;
}) {
  return (
    <section className="mt-6 border-t border-ring-primary/12 pt-4" aria-labelledby="ring-replacement-certificates">
      <h3 id="ring-replacement-certificates" className="font-semibold">Gemstone replacement certificates</h3>
      {certificates.state === "unavailable" ? (
        <p className="mt-2 text-sm text-ring-primary/75">Certificate references are temporarily unavailable.</p>
      ) : certificates.state !== "ready" || certificates.value.length === 0 ? (
        <p className="mt-2 text-sm text-ring-primary/75">No replacement certificates have been published for this ring.</p>
      ) : (
        <ul className="mt-2 divide-y divide-ring-primary/12">
          {certificates.value.map(({ previous, replacement }) => (
            <li key={JSON.stringify([previous, replacement])} className="py-3">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Info caption="Previous gemstone">
                  <span className="block">{previous.provider}</span>
                  <span className="block">Certificate {previous.certificateNo}</span>
                </Info>
                <Info caption="Replacement gemstone">
                  <span className="block">{replacement.provider}</span>
                  <span className="block">Certificate {replacement.certificateNo}</span>
                </Info>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}


export function AccountOrderSubview({ view, selection, select, back, heading }: {
  view: { state: "receipt"; result: AccountOrderReceipt } | { state: "payment"; result: AccountPaymentView } | { state: "ring"; result: AccountRingHistory };
  selection: Selection; select: (target: Selection) => void; back: ReactNode; heading: Ref<HTMLHeadingElement>;
}) {
  const claimVersion = view.state === "ring" && selection.claim && canStartOrderClaim(view.result.order)
    ? view.result.versions.find(({ isCurrent }) => isCurrent) : undefined;
  return <>
      {view.state === "receipt" && selection.orderId && selection.transactionId && (
        <div className={panelClass}>
          {back}
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl wrap-anywhere">Receipt {view.result.receiptNo}</h1>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Info caption="Order">{view.result.orderNo}</Info>
            <Info caption="Payment">{label(view.result.paymentStage)}</Info>
            <Info caption="Amount">{money(view.result.amount, view.result.currency)}</Info>
            <Info caption="Method">{label(view.result.paymentMethod)}</Info>
            <Info caption="Paid">{orderTime.format(new Date(view.result.completedAt))}</Info>
            <Info caption="Receipt issued">{orderTime.format(new Date(view.result.issuedAt))}</Info>
          </dl>
          <AccountDocumentDownload orderId={selection.orderId} transactionId={selection.transactionId} className={actionClass} />
        </div>
      )}
      {view.state === "payment" && (
        <div className={panelClass}>
          {back}
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl">Payment details</h1>
          <p className="mt-1 text-sm text-ring-primary/75 wrap-anywhere">Order {view.result.order.orderNo}</p>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Info caption="Payment stage">{label(view.result.payment.paymentStage)}</Info>
            <Info caption="Type">{label(view.result.payment.transactionType)}</Info>
            <Info caption="Status"><span aria-live="polite">{label(view.result.payment.status)}</span></Info>
            <Info caption="Amount">{money(view.result.payment.amount, view.result.payment.currency)}</Info>
            {view.result.payment.paymentMethod && <Info caption="Method">{label(view.result.payment.paymentMethod)}</Info>}
            <Info caption="Requested">{orderTime.format(new Date(view.result.payment.requestedAt))}</Info>
            {view.result.payment.completedAt && <Info caption="Completed">{orderTime.format(new Date(view.result.payment.completedAt))}</Info>}
            {view.result.payment.failedAt && <Info caption="Failed">{orderTime.format(new Date(view.result.payment.failedAt))}</Info>}
            {view.result.payment.receiptNo && <Info caption="Receipt">{view.result.payment.receiptNo}</Info>}
            {view.result.payment.receiptIssuedAt && <Info caption="Receipt issued">{orderTime.format(new Date(view.result.payment.receiptIssuedAt))}</Info>}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={actionClass} onClick={() => select({ ...selection })}>Refresh payment status</button>
            {view.result.canResumePayOs && <ResumePayOs key={view.result.payment.id} scope="account" orderId={view.result.order.id}
              paymentId={view.result.payment.id} amount={view.result.payment.amount} buttonClass={primaryAction} />}
            {view.result.payment.status === "SUCCEEDED" && view.result.payment.transactionType === "PAYMENT" && view.result.payment.amount > 0 && (
              <button type="button" className={actionClass}
                onClick={() => select({ ...selection, paymentId: undefined, transactionId: view.result.payment.id })}>
                View receipt
              </button>
            )}
          </div>
        </div>
      )}
      {view.state === "ring" && (
        <div className={panelClass}>
          {back}
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl wrap-anywhere">
            {selection.claim ? `Start a claim for ring ${view.result.ring.itemNo}` : `Ring ${view.result.ring.itemNo} version history`}
          </h1>
          <p className="mt-1 text-sm text-ring-primary/75 wrap-anywhere">Order {view.result.order.orderNo} · {view.result.ring.templateName}</p>
          {selection.claim && (claimVersion ? (
            <AccountOrderClaim key={claimVersion.id} orderId={view.result.order.id} ringItemId={view.result.ring.id}
              versionId={claimVersion.id} buttonClass={actionClass} />
          ) : <p className="mt-4 text-sm" role="status">This ring cannot start a claim from this order.</p>)}
          {!selection.claim && <ol className="mt-3 divide-y divide-ring-primary/12">
            {view.result.versions.map((version) => (
              <li key={version.id} className="py-3 text-sm">
                <h3 className="font-semibold">Version {version.versionNo}{version.isCurrent ? " · Current version" : ""}</h3>
                <p className="mt-1 text-ring-primary/75">
                  {version.status && <>{label(version.status)} · </>}Created {orderTime.format(new Date(version.createdAt))}
                </p>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Info caption="Ring">{version.templateName}</Info>
                  <Info caption="Material">{version.materialName}</Info>
                  <Info caption="Size">{version.targetSize}</Info>
                  <Info caption="Personalization">{version.personalizationPackage === "NONE"
                    ? "No personalization" : personalizationLabels[version.personalizationPackage]}</Info>
                  {version.gemstones?.map((stone) => <Info key={stone.slotNumber} caption={`Gemstone · Slot ${stone.slotNumber}`}>
                    {[stone.optionName, stone.certificateNumber && `Certificate ${stone.certificateNumber}`].filter(Boolean).join(" · ")}
                  </Info>)}
                </dl>
                {version.draft && version.personalizationPackage !== "NONE" && view.result.order.status === "DESIGN_IN_PROGRESS" && (
                  <AccountRingDraft key={version.draft.revision} order={view.result.order.id} ring={view.result.ring.id}
                    version={version.id} buttonClass={actionClass} onSaved={() => select({ ...selection })} />
                )}
                {version.isCurrent && version.personalizationPackage !== "NONE" && (
                  <AccountSourceProcessing orderId={view.result.order.id} ringId={view.result.ring.id} versionId={version.id}
                    key={version.id} buttonClass={actionClass} />
                )}
                {version.isCurrent && version.personalizationPackage === "FINGERPRINT" && (
                  <>
                    <AccountRingConstraints orderId={view.result.order.id} ringId={view.result.ring.id} versionId={version.id}
                      buttonClass={actionClass} />
                    <Link className={`${actionClass} mt-3`} prefetch={false} href={{
                      pathname: `/orders/${view.result.order.id}/personalize`,
                      query: { ring: view.result.ring.id, version: version.id },
                    }}>
                      Check Fingerprint placement
                    </Link>

                  </>
                )}
                {view.result.soundwaveSourceAvailable && version.isCurrent && version.personalizationPackage === "SOUNDWAVE" && (
                  <>
                    <AccountSoundwaveSource orderId={view.result.order.id} ringId={view.result.ring.id} versionId={version.id}
                      buttonClass={actionClass} />
                    {version.canCheckSoundwave && view.result.order.status === "DESIGN_IN_PROGRESS" && (
                      <AccountSoundwaveCheck orderId={view.result.order.id} ringId={view.result.ring.id}
                        versionId={version.id} buttonClass={actionClass} />
                    )}
                    {version.canRecoverSoundwave && view.result.order.status === "DESIGN_IN_PROGRESS" && (
                      <AccountSoundwaveRecovery orderId={view.result.order.id} ringId={view.result.ring.id}
                        versionId={version.id} buttonClass={actionClass} />
                    )}
                  </>
                )}
                {version.isCurrent && view.result.designEdit && (
                  <AccountDesignReview order={view.result.order.id} ring={view.result.ring.id} version={version}
                    design={view.result.designEdit} buttonClass={actionClass}
                    onRefresh={() => select({ ...selection })} />
                )}
              </li>
            ))}
          </ol>}
          {view.result.replacementCertificates && (
            <RingReplacementCertificates certificates={view.result.replacementCertificates} />
          )}
        </div>
      )}

  </>;
}
