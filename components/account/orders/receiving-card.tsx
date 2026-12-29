import { useId } from "react";
import { ArrowUp, CalendarDays, Clock3, CreditCard, MapPin, PackageCheck, ShoppingBag, Truck } from "lucide-react";
import styles from "./order-detail.module.css";

const sceneIcons = {
  Delivered: PackageCheck,
  Collected: ShoppingBag,
  "Ready for pickup": MapPin,
  "Not ready yet": Clock3,
  "Awaiting dispatch": Clock3,
  "On the way": Truck,
  "Balance due": CreditCard,
  "Delivery pending": CalendarDays,
};
type Scene = keyof typeof sceneIcons;

// Handover can still require payment or scheduling. Only an explicit trip
// status means the parcel has left the store.
type ReceivingOrder = {
  status: string;
  fulfillmentMode?: string | null;
  fulfillmentModeChange?: { reason: string } | null;
};

export function ReceivingCard({ order, balanceDue, onReview }: {
  order: ReceivingOrder; balanceDue: boolean; onReview?: () => void;
}) {
  const pickup = order.fulfillmentMode === "PICKUP";
  if ((!pickup && order.fulfillmentMode !== "DELIVERY") || order.status === "CANCELLED") return null;
  const done = order.status === "COMPLETED";
  const ready = ["READY_FOR_HANDOVER", "READY_FOR_PICKUP", "READY_FOR_FULFILLMENT"].includes(order.status);
  const transit = !pickup && ["IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(order.status);
  const change = pickup && order.fulfillmentModeChange;
  const payBeforePickup = pickup && (ready || order.status === "AWAITING_P3") && balanceDue;
  const state = done ? (pickup ? "Collected" : "Delivered")
    : transit ? "On the way" : payBeforePickup ? "Balance due" : ready ? (pickup ? "Ready for pickup" : "Delivery pending")
    : pickup ? "Not ready yet" : "Awaiting dispatch";
  const Status = sceneIcons[state];
  const message = done ? (pickup ? "Your warranty started when you collected your order at Memora."
    : "Your warranty started on the day of delivery.")
    : order.status === "WAITING_FOR_RESCHEDULE" ? "Choose another delivery date. Your eligible retry is free."
    : transit ? "Check your rings before sharing your six-digit code or QR with the courier."
    : payBeforePickup ? "Pay now or scan the payment QR at Memora after inspecting your rings. No appointment needed."
    : pickup ? ready ? "Collect your order at Memora. No appointment needed."
      : "Wait for pickup confirmation before visiting Memora."
    : ready || order.status === "AWAITING_P3" ? "Choose a day and delivery window. Pay the balance before dispatch."
    : "Once your order passes the final checks, you can confirm a delivery date.";
  return <section className={styles.receivingCard} aria-labelledby="receiving-title">
    <div>
      <h2 id="receiving-title">{pickup ? <>Store <em>pickup</em></> : <>Home <em>delivery</em></>}</h2>
      <p className={styles.receivingState}><Status size={19} aria-hidden />{state}</p>
      <p>{message}</p>
      {change && <p>{change.reason === "DELIVERY_DECLINES_EXHAUSTED"
        ? "Your order will be held at Memora for pickup."
        : "After two unsuccessful deliveries, collect at Memora. The original delivery fee is retained."}</p>}
      {ready && !payBeforePickup && onReview && <button type="button" onClick={onReview}>Receiving details <ArrowUp size={16} aria-hidden /></button>}
    </div>
    <ReceivingIllustration scene={state} />
  </section>;
}

function ReceivingIllustration({ scene }: { scene: Scene }) {
  const store = scene === "Collected" || scene === "Ready for pickup" || scene === "Balance due" || scene === "Not ready yet";
  return <svg aria-hidden="true" data-scene={scene} viewBox="0 0 240 176" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" className={styles.engraving}>
    <path d={scene === "Delivered"
      ? "M12 141Q42 134 85 133M150 134Q201 136 230 130M39 149Q80 142 115 144T213 141M77 155Q127 150 179 152"
      : "M12 141Q54 130 131 134T230 130M39 147Q78 141 151 142T213 139M77 153Q127 148 179 150"} strokeWidth=".85"/>
    {scene === "Delivered" ? <GiftBox/> : store ? <Boutique scene={scene}/> : <DeliveryVan scene={scene}/>}
    {(scene === "Awaiting dispatch" || scene === "Not ready yet") && <g transform="translate(36 39)">
      <circle r="11"/><path d="M0-6V0L5 3M-4-14h8"/>
    </g>}
  </svg>;
}

function GiftBox() {
  return <g>
    <path d="M63 74v51l52 19 63-18V72M115 93v51M59 72V60l60-20 63 17v13l-67 23ZM59 60l56 20 67-23m-67 23v13"/>
    <path d="M59 60l56 20 67-23v13l-67 23-56-21Z" fill="currentColor" fillOpacity=".075"/>
    <path d="M85 133V81l-5-2V68l35-12 7 3-34 12v11l5 2v52" strokeWidth="1.1"/>
    <path d="M118 56C91 48 76 43 83 30 90 18 108 32 118 56ZM123 56C151 47 166 36 157 25 147 15 131 33 123 56Z"/>
    <path d="M85 29Q95 24 113 50M156 24Q146 20 128 49M121 58q19-6 27 6" strokeWidth=".85"/>
    <ellipse cx="120" cy="56" rx="4.5" ry="3" fill="currentColor"/>
    <g transform="translate(149 102) rotate(-12)">
      <path d="M0-20v8" strokeWidth=".9"/><circle r="12"/>
      <path d="m-6 0 4 4 8-9" strokeWidth="2"/>
    </g>
  </g>;
}

function Signature({ store = false }: { store?: boolean }) {
  const mark = useId();
  return <g stroke="none" fill="currentColor" transform={store ? "translate(120 0)" : "translate(94 0)"}>
    <mask id={mark} style={{ maskType: "alpha" }} maskUnits="userSpaceOnUse" x="-16" y="18" width="32" height="67">
      <image href="/brand/memora-symbol.webp" x="-15" y={store ? 21 : 61} width="30" height="18"/>
    </mask>
    <rect x="-16" y="18" width="32" height="67" mask={`url(#${mark})`}/>
    <text y={store ? 52 : 97} textAnchor="middle" fontSize="11" letterSpacing="2" fontFamily="serif">MEMORA</text>
  </g>;
}

function Boutique({ scene }: { scene: Scene }) {
  const ready = scene === "Ready for pickup";
  const bag = ready || scene === "Collected";
  return <g>
    <path d="M56 133V64h128v71M50 64l6-8h128l6 8ZM62 56V33h34v-5a6 6 0 0 1 6-6h2v-4h32v4h2a6 6 0 0 1 6 6v5h34v23"/>
    <path d="M50 64l6-8h128l6 8ZM68 33v-4h23m58 0h23v4" fill="currentColor" fillOpacity=".11" strokeWidth=".95"/>
    <Signature store/>
    <path d="M65 133V82a15 15 0 0 1 30 0v51M105 133V82a15 15 0 0 1 30 0v52M145 135V82a15 15 0 0 1 30 0v53M65 117h30m50 0h30"/>
    <path d="M74 116v-9h12v9m-8-9v-5h4v5m-11-16 10-10m-10 17 8-8m74 2 10-10m-10 17 8-8M154 116v-9h12v9m-8-9v-5h4v5" strokeWidth="1"/>
    {ready ? <path d="M105 133V82a15 15 0 0 1 30 0v51l-8-3V91l8-5h-30l8 5v39Z" fill="currentColor" fillOpacity=".17"/>
      : <path d="M104 86h32m-16 0v46m-4-23v6m8-6v6"/>}
    {bag ? <g transform="translate(203 118)">
      <path d="M-15 14l3-24h24l3 24ZM-7-8v-5a7 7 0 1 1 14 0v5"/>
      {ready ? <path d="M0 10Q-6 3-6 0a6 6 0 1 1 12 0q0 3-6 10ZM-1.8 0a1.8 1.8 0 1 1 3.6 0 1.8 1.8 0 1 1-3.6 0Z"/>
        : <path d="m-7 2 5 5L7-3" strokeWidth="2"/>}
    </g> : scene === "Balance due" && <g transform="translate(208 119) rotate(-10)">
      <rect x="-18" y="-12" width="36" height="24" rx="3"/>
      <path d="M-18-5h36M-12 5h7m4 0h3"/>
    </g>}
  </g>;
}

function DeliveryVan({ scene }: { scene: Scene }) {
  return <g>
    <path d="M44 115V56q0-5 5-5h97v63H95m-31 0H37v8h27m32 0h68m32 0h16v-9h-6V93l-26-31h-34m0 51h18m32 0h13M155 70h22l16 20h-38Zm0 28h8M44 105h102m57-7h-8v7h11"/>
    <path d="M44 105h102v8H95q-15-12-31 0H44Z" stroke="none" fill="currentColor" fillOpacity=".08"/>
    {[80,180].map(x => <g key={x}><circle cx={x} cy="120" r="14"/><circle cx={x} cy="120" r="8"/>
      <circle cx={x} cy="120" r="2" fill="currentColor"/></g>)}
    <Signature/>
    {scene === "On the way" && <>
      <path d="M13 85h21M3 97h31m-12 10h12"/>
      <path d="M179 33l23-10-7 21-6-8-10-3Zm10 3 13-13" fill="currentColor" fillOpacity=".17" strokeWidth="1.15"/>
    </>}
    {scene === "Delivery pending" && <g transform="translate(181 36)">
      <rect x="-13" y="-10" width="26" height="21" rx="3"/>
      <path d="M-13-3h26M-6-13v6m12-6v6M-7 2h2m4 0h2m4 0h2m-14 5h2m4 0h2" strokeWidth="1.35"/>
    </g>}
  </g>;
}
