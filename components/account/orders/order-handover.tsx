import folio from "./order-folio.module.css";
import { useState } from "react";
import { AccountPickupStatus } from "@/components/account/account-pickup-status";
import { OrderDeliveryAddress } from "@/components/account/order-delivery-address";
import { OrderDeliveryAppointment } from "@/components/account/order-delivery-appointment";
import { OrderDeliveryQr } from "@/components/account/order-delivery-qr";
import { OrderDeliveryRecipient } from "@/components/account/order-delivery-recipient";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { CalendarDays, UserRound, MapPin, QrCode, Store } from "lucide-react";
import styles from "./order-actions.module.css";

export function orderHasHandover(order: { status: string; fulfillmentMode?: string | null }, pickupAvailable?: boolean) {
  if (order.fulfillmentMode === "DELIVERY") return ["AWAITING_P3", "READY_FOR_HANDOVER", "READY_FOR_FULFILLMENT", "OUT_FOR_DELIVERY", "IN_TRANSIT", "WAITING_FOR_RESCHEDULE"].includes(order.status);
  return order.fulfillmentMode === "PICKUP" && Boolean(pickupAvailable) &&
    ["READY_FOR_HANDOVER", "READY_FOR_PICKUP", "READY_FOR_FULFILLMENT", "COMPLETED"].includes(order.status);
}

export function OrderHandover({ order, scope, pickupAvailable, buttonClass, onHold, onGuestAccessExpired, onOrderUpdated }: {
  onHold: (hold?: { orderId: string; date: string; payBy: string }) => void;
  order: { id: string; orderNo: string; status: string; fulfillmentMode?: string | null };
  scope: "account" | "guest"; pickupAvailable?: boolean; buttonClass: string; onGuestAccessExpired?: () => void; onOrderUpdated?: () => void;
}) {
  const [savingAddress, setSavingAddress] = useState(false);
  const [savingRecipient, setSavingRecipient] = useState(false);
  const ready = order.status === "READY_FOR_PICKUP" || order.status === "READY_FOR_HANDOVER";
  const departed = ["OUT_FOR_DELIVERY", "IN_TRANSIT"].includes(order.status);
  const delivery = order.fulfillmentMode === "DELIVERY";
  const props = { orderId: order.id, buttonClass, panelClass: styles.panel };
  if (!delivery) return pickupAvailable && <OperationalDialog overlayClassName={folio.documentOverlay} atelierMotion contentClassName={styles.salon}
    title={<>Store <em>pickup</em></>} description="Your handover at Memora"
    trigger={<button type="button"><Store size={18} aria-hidden />Pickup details</button>}>
    <AccountPickupStatus {...props} pickupReady={ready} onGuestAccessExpired={onGuestAccessExpired} />
  </OperationalDialog>;
  if (departed) return <OperationalDialog overlayClassName={folio.documentOverlay} atelierMotion contentClassName={styles.handover}
    title={<>Handover <em>code</em></>} description={order.orderNo}
    trigger={<button type="button"><QrCode size={18} aria-hidden />Show handover QR</button>}>
    <OrderDeliveryQr key={order.id} {...props} scope={scope} openOnMount panelClass={styles.code} onGuestAccessExpired={onGuestAccessExpired} />
  </OperationalDialog>;
  return <OrderDeliveryAppointment {...props} orderNo={order.orderNo} panelClass={styles.appointment} {...{ scope, onHold, onGuestAccessExpired, onOrderUpdated }}
    renderDetails={(schedule, savingSchedule, view) => (
      <OperationalDialog overlayClassName={folio.documentOverlay} atelierMotion contentClassName={styles.delivery} pending={savingAddress || savingRecipient || savingSchedule}
        title={<>Home <em>delivery</em></>} description={order.orderNo}
        trigger={<button type="button"><MapPin size={18} aria-hidden />Delivery details</button>}>
        <h2>Delivery <em>details</em></h2>
        <div className={styles.line}><CalendarDays aria-hidden /><section className={styles.panel}>{schedule}</section></div>
        <div className={styles.line}><MapPin aria-hidden /><OrderDeliveryAddress description={view?.addressLabel} onSaving={setSavingAddress} {...props} scope={scope} /></div>
        <div className={styles.line}><UserRound aria-hidden /><OrderDeliveryRecipient recipientLabel={view?.recipientLabel} onSaving={setSavingRecipient} {...props} scope={scope} /></div>
        {view?.date && view.booking && <p className={styles.cutoff}>Schedule changes close at 16:00 on the day before delivery, Vietnam time.</p>}
      </OperationalDialog>
    )} />;
}
