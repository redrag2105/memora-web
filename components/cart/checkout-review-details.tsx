import { Check, MapPin, Phone, QrCode } from "lucide-react";
import { PriceAmount } from "@/components/ui/price-amount";
import type { PickupStore } from "@/lib/catalog/checkout-phone";
import styles from "./checkout.module.css";

export function PickupStoreDetails({ store, omitUnavailable }: { store: PickupStore; omitUnavailable?: boolean }) {
  if (omitUnavailable && !store.address && !store.phone) return null;
  return <div className="grid gap-1 text-sm">
    {store.address && <p className="flex items-start gap-2 wrap-anywhere"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{store.address}</p>}
    {store.phone && <a href={`tel:${store.phone.replace(/[^+\d]/g, "")}`} className="flex min-h-11 w-fit items-center gap-2 font-medium underline underline-offset-4">
      <Phone className="size-4 shrink-0" aria-hidden /><span className="sr-only">Call the store at </span>{store.phone}
    </a>}
    {!store.address && !store.phone && <p className="text-customer-muted">Store contact details are currently unavailable.</p>}
  </div>;
}

export function CheckoutReviewDetails({ name, phone, email, phoneVerified, emailVerified, receiving, deliveryAddress, store, schedule,
  preview, previewDelivery, editingDisabled, onEdit }: {
  name: string; phone: string; email: string; phoneVerified: boolean; emailVerified: boolean; deliveryAddress?: string;
  receiving?: "PICKUP" | "DELIVERY"; schedule?: { amount: number; remaining: number | null };
  preview?: boolean; previewDelivery?: boolean;
  store: PickupStore; editingDisabled: boolean; onEdit: (section: "contact" | "receiving") => void;
}) {
  return <div className={styles.reviewDetails}>
    <section className={styles.reviewSection}>
      <div className={styles.reviewHeading}>
        <h2 className={styles.sectionTitle}>Contact details</h2>
        {!editingDisabled && <button type="button" className={styles.editAction} aria-label="Edit contact" onClick={() => onEdit("contact")}>Edit</button>}
      </div>
      <dl className={styles.reviewContact}>
        <div><dt className="sr-only">Full name</dt><dd className={styles.reviewName}>{name}</dd></div>
        {phone && <div><dt className="sr-only">Phone</dt><dd>{phone}{phoneVerified && <span className={styles.verified}><Check size={13} aria-hidden />Verified for preview</span>}</dd></div>}
        {email && <div><dt className="sr-only">Email</dt><dd>{email}{emailVerified && <span className={styles.verified}><Check size={13} aria-hidden />Verified</span>}</dd></div>}
      </dl>
    </section>
    <section className={styles.reviewSection}>
      <div className={styles.reviewHeading}>
        <h2 className={styles.sectionTitle}>Receiving method</h2>
        {!editingDisabled && <button type="button" className={styles.editAction} aria-label="Edit receiving" onClick={() => onEdit("receiving")}>Edit</button>}
      </div>
      {receiving === "DELIVERY" ? <>
        <p className={styles.reviewName}>Home delivery</p>
        <p className="mt-1 wrap-anywhere text-customer-muted">{deliveryAddress ?? "Select your delivery address again."}</p>
        {deliveryAddress && <p className="mt-2 text-sm text-customer-muted">Choose a delivery date after receiving your delivery invitation.</p>}
      </> : receiving === "PICKUP" ? <>
        <p className={styles.reviewName}>Store pickup</p>
        <PickupStoreDetails store={store} omitUnavailable />
        <p className="mt-2 text-sm text-customer-muted">Book pickup in Order Detail after your ring is ready.</p>
      </> : <p className="text-sm text-customer-muted">Select how you would like to receive your order.</p>}
    </section>
    <section className={styles.reviewPayment}>
      <h2 className={styles.sectionTitle}>Payment schedule</h2>
      {schedule ? <dl className={styles.schedule}>
        <div><dt>{preview ? "Simulated first deposit" : "Estimated first deposit"}</dt>
          <dd><PriceAmount className={styles.scheduleDeposit} amount={schedule.amount} variant="display" compactCurrency /></dd></div>
        <div><dt>Estimated remaining balance</dt>
          <dd><PriceAmount className={styles.scheduleBalance} amount={schedule.remaining} variant="deposit" fallback="Pending delivery fee" compactCurrency /></dd></div>
      </dl> : <p className="mt-3 text-sm text-customer-muted">{preview
        ? "A current preview estimate is required before the deposit can be simulated."
        : "Your payable deposit will be confirmed when the order is placed."}</p>}
      {previewDelivery && <p className="mt-2 text-sm text-customer-muted">The full delivery fee is part of the estimated balance after the deposit.</p>}
      <div className={styles.paymentMethod}>
        <QrCode size={20} aria-hidden />
        <div><p className="font-semibold">{preview ? "Simulated bank transfer" : "Bank transfer"}</p>
          {!preview && <p className="text-sm text-customer-muted">QR payment via PayOS</p>}
        </div>
      </div>
    </section>
  </div>;
}
