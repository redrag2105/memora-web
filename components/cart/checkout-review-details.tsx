import { Check, MapPin, Phone, QrCode } from "lucide-react";
import type { PickupStore } from "@/lib/catalog/checkout-phone";
import styles from "./checkout.module.css";

export function PickupStoreDetails({ store }: { store: PickupStore }) {
  return <div className="grid gap-1 text-sm">
    {store.address && <p className="flex items-start gap-2 wrap-anywhere"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{store.address}</p>}
    {store.phone && <a href={`tel:${store.phone.replace(/[^+\d]/g, "")}`} className="flex min-h-11 w-fit items-center gap-2 font-medium underline underline-offset-4">
      <Phone className="size-4 shrink-0" aria-hidden /><span className="sr-only">Call the store at </span>{store.phone}
    </a>}
    {!store.address && !store.phone && <p className="text-customer-muted">Store contact details are currently unavailable.</p>}
  </div>;
}

export function CheckoutReviewDetails({ name, phone, email, phoneVerified, emailVerified, deliveryAddress, store, editingDisabled, onEdit }: {
  name: string; phone: string; email: string; phoneVerified: boolean; emailVerified: boolean; deliveryAddress?: string;
  store: PickupStore; editingDisabled: boolean; onEdit: (section: "contact" | "receiving") => void;
}) {
  return <div className={styles.reviewDetails}>
    <section className={styles.reviewSection}>
      <div className={styles.reviewHeading}>
        <h2 className={styles.sectionTitle}>Contact details</h2>
        {!editingDisabled && <button type="button" className={styles.editAction} onClick={() => onEdit("contact")}>Edit contact</button>}
      </div>
      <dl className={styles.reviewContact}>
        <div><dt>Name</dt><dd>{name}</dd></div>
        <div><dt>Phone</dt><dd>{phone}{phoneVerified && <span className={styles.verified}><Check size={13} aria-hidden />Verified for preview</span>}</dd></div>
        {email && <div><dt>Email</dt><dd>{email}{emailVerified && <span className={styles.verified}><Check size={13} aria-hidden />Verified</span>}</dd></div>}
      </dl>
    </section>
    <section className={styles.reviewSection}>
      <div className={styles.reviewHeading}>
        <h2 className={styles.sectionTitle}>Receiving method</h2>
        {!editingDisabled && <button type="button" className={styles.editAction} onClick={() => onEdit("receiving")}>Edit receiving</button>}
      </div>
      <p className="mb-1 font-semibold">{deliveryAddress ? "Home delivery" : "Store pickup"}</p>
      {deliveryAddress ? <p className="wrap-anywhere text-customer-muted">{deliveryAddress}</p> : <>
        <PickupStoreDetails store={store} />
        <p className="mt-2 text-sm text-customer-muted">Book pickup in Order Detail after your ring is ready.</p>
      </>}
    </section>
    <section className={styles.reviewSection}>
      <h2 className={styles.sectionTitle}>Payment method</h2>
      <div className={styles.paymentMethod}>
        <QrCode size={20} aria-hidden />
        <div><p className="font-semibold">Bank transfer</p><p className="text-sm text-customer-muted">QR payment via PayOS</p></div>
      </div>
    </section>
  </div>;
}
