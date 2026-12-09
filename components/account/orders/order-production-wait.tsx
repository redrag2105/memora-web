import type { OrderProductionWait } from "@/lib/account-orders";
import { OrderSection } from "./order-detail-layout";

const messages: Record<OrderProductionWait["reasonCode"], string> = {
  PRODUCTION_SCHEDULING: "Your payment was received. We’re scheduling your ring for production.",
  AWAITING_MATERIALS: "Your payment was received. We’re waiting for materials and will check availability again automatically.",
  SYSTEM_RETRY: "Your payment was received. We’ll retry scheduling production automatically.",
  STORE_REVIEW: "Your payment was received. Our team is reviewing the order before production. No action is needed from you.",
};

export function OrderProductionWaitNotice({ wait }: { wait: OrderProductionWait }) {
  return <OrderSection id="order-production-wait" title="Preparing for production">
    <p role="status" className="text-sm leading-relaxed">{messages[wait.reasonCode]}</p>
  </OrderSection>;
}
