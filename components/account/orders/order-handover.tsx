import { AccountPickupStatus } from "@/components/account/account-pickup-status";
import { OrderDeliveryAddress } from "@/components/account/order-delivery-address";
import { OrderDeliveryAppointment } from "@/components/account/order-delivery-appointment";
import { OrderDeliveryQr } from "@/components/account/order-delivery-qr";
import { OrderDeliveryRecipient } from "@/components/account/order-delivery-recipient";
import { OrderSection, detailSection } from "./order-detail-layout";

export function orderHasHandover(order: { status: string; fulfillmentMode?: string | null }, pickupAvailable?: boolean) {
  if (order.fulfillmentMode === "DELIVERY") return ["READY_FOR_HANDOVER", "READY_FOR_FULFILLMENT", "OUT_FOR_DELIVERY", "IN_TRANSIT", "WAITING_FOR_RESCHEDULE"].includes(order.status);
  return order.fulfillmentMode === "PICKUP" && Boolean(pickupAvailable) &&
    ["READY_FOR_HANDOVER", "READY_FOR_PICKUP", "READY_FOR_FULFILLMENT", "COMPLETED"].includes(order.status);
}

export function OrderHandover({ order, scope, pickupAvailable, buttonClass, onGuestAccessExpired, onOrderUpdated }: {
  order: { id: string; status: string; fulfillmentMode?: string | null };
  scope: "account" | "guest"; pickupAvailable?: boolean; buttonClass: string; onGuestAccessExpired?: () => void; onOrderUpdated?: () => void;
}) {
  const ready = order.status === "READY_FOR_PICKUP" || order.status === "READY_FOR_HANDOVER";
  const departed = ["OUT_FOR_DELIVERY", "IN_TRANSIT"].includes(order.status);
  const delivery = order.fulfillmentMode === "DELIVERY";
  const props = { orderId: order.id, buttonClass, panelClass: detailSection };
  return <OrderSection id="order-handover" title={delivery ? "Home delivery" : "Store pickup"}>
    {!delivery && pickupAvailable && <AccountPickupStatus {...props} pickupReady={ready} onGuestAccessExpired={onGuestAccessExpired} />}
    {delivery && <>
      {departed ? <OrderDeliveryQr key={order.id} {...props} scope={scope} onGuestAccessExpired={onGuestAccessExpired} /> : <>
        <OrderDeliveryAppointment {...props} {...{ scope, onGuestAccessExpired, onOrderUpdated }} />
        <OrderDeliveryRecipient {...props} scope={scope} />
        <OrderDeliveryAddress {...props} scope={scope} />
      </>}
    </>}
  </OrderSection>;
}
