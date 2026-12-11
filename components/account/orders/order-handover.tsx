import { AccountPickupStatus } from "@/components/account/account-pickup-status";
import { OrderDeliveryAddress } from "@/components/account/order-delivery-address";
import { OrderDeliveryAppointment } from "@/components/account/order-delivery-appointment";
import { OrderDeliveryQr } from "@/components/account/order-delivery-qr";
import { OrderDeliveryRecipient } from "@/components/account/order-delivery-recipient";
import { OrderRedeliveryPayment } from "@/components/account/order-redelivery-payment";
import { OrderSection, detailSection } from "./order-detail-layout";

export function orderHasHandover(order: { status: string; fulfillmentMode?: string | null }, pickupAvailable?: boolean) {
  return ["READY_FOR_HANDOVER", "COMPLETED"].includes(order.status) &&
    (order.fulfillmentMode === "DELIVERY" || (order.fulfillmentMode === "PICKUP" && Boolean(pickupAvailable)));
}

export function OrderHandover({ order, scope, pickupAvailable, buttonClass, onGuestAccessExpired, onOrderUpdated }: {
  order: { id: string; status: string; fulfillmentMode?: string | null };
  scope: "account" | "guest"; pickupAvailable?: boolean; buttonClass: string; onGuestAccessExpired?: () => void; onOrderUpdated?: () => void;
}) {
  const ready = order.status === "READY_FOR_HANDOVER";
  const delivery = order.fulfillmentMode === "DELIVERY" && (ready || order.status === "COMPLETED");
  const props = { orderId: order.id, buttonClass, panelClass: detailSection };
  return <OrderSection id="order-handover" title={delivery ? "Home delivery" : "Store pickup"}>
    {pickupAvailable && <AccountPickupStatus {...props} pickupReady={ready} onGuestAccessExpired={onGuestAccessExpired} />}
    {delivery && (ready ? <>
      <OrderDeliveryAppointment {...props} {...{ scope, onGuestAccessExpired, onOrderUpdated }} />
      <OrderDeliveryQr key={order.id} {...props} scope={scope} onGuestAccessExpired={onGuestAccessExpired} />
      <OrderRedeliveryPayment {...props} scope={scope} onSettled={onOrderUpdated} />
      <OrderDeliveryRecipient {...props} scope={scope} />
      <OrderDeliveryAddress {...props} scope={scope} />
    </> : <p className="text-sm text-customer-muted">Your order has been delivered.</p>)}
  </OrderSection>;
}
