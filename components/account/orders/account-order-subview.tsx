import type { ReactNode, Ref } from "react";
import { AccountOrderClaim } from "@/components/account/account-order-claim";
import { canStartOrderClaim } from "@/lib/account-claim-submission";
import type { AccountRingHistory, OrderStatusSelection as Selection } from "@/lib/account-orders";
import { actionClass } from "./account-order-records";
import { RingFolio } from "./ring-folio";
import { detailSection as panelClass } from "./order-detail-layout";

export function AccountOrderSubview({ view, selection, select, back, heading, refresh, pendingRingId }: {
  view: { state: "ring"; result: AccountRingHistory };
  selection: Selection; select: (target: Selection) => void; back: ReactNode; heading: Ref<HTMLHeadingElement>;
  refresh: () => Promise<AccountRingHistory | undefined>;
  pendingRingId?: string;
}) {
  const claimVersion = selection.claim && canStartOrderClaim(view.result.order)
    ? view.result.versions.find(({ isCurrent }) => isCurrent) : undefined;
  return <>
      {!selection.claim && <RingFolio result={view.result}
        heading={heading} openRing={(ringId) => select({ ...selection, ringId })} refresh={refresh} pendingRingId={pendingRingId}
        backToOrder={() => select({ page: selection.page, status: selection.status, orderId: selection.orderId })} />}
      {selection.claim && (
        <div className={panelClass}>
          {back}
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl wrap-anywhere">
            Start a claim for ring {view.result.ring.itemNo}
          </h1>
          <p className="mt-1 text-sm text-ring-primary/75 wrap-anywhere">Order {view.result.order.orderNo} · {view.result.ring.templateName}</p>
          {claimVersion ? (
            <AccountOrderClaim key={claimVersion.id} orderId={view.result.order.id} ringItemId={view.result.ring.id}
              versionId={claimVersion.id} buttonClass={actionClass} />
          ) : <p className="mt-4 text-sm" role="status">This ring cannot start a claim from this order.</p>}
        </div>
      )}

  </>;
}
