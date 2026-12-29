"use client";

import type { ReactNode } from "react";
import { OrderDisclosure } from "./order-detail-layout";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import type { AccountOrderView } from "@/lib/account-orders";
import { orderDate, primaryAction } from "./account-order-records";
import styles from "./order-detail.module.css";

export function OrderInvoice({ orderId, invoice }: { orderId: string; invoice: AccountOrderView["invoice"] }) {
  if (invoice.state === "absent") return null;
  return <InvoiceDocument>
    {invoice.state === "ready" ? <>
      <p className={styles.invoiceReference}>{invoice.value.invoiceNo} · {orderDate.format(new Date(invoice.value.issuedAt))}</p>
      <AccountDocumentDownload orderId={orderId} className={primaryAction} />
    </> : <p className={styles.invoiceReference}>The invoice is temporarily unavailable.</p>}
  </InvoiceDocument>;
}

export function InvoiceDocument({ children }: { children: ReactNode }) {
  return <div className={styles.invoiceFeature}>
    <h3>Invoice</h3>
    {children}
  </div>;
}

export function OrderDocuments({ id, activity, production, confirmations }: {
  id: string; activity?: ReactNode; production?: ReactNode; confirmations?: ReactNode;
}) {
  return <section id={id} aria-labelledby={`${id}-title`} className={styles.documents}>
    <h2 id={`${id}-title`} className={styles.sectionTitle}>Order <em>{activity ? "activity" : "records"}</em></h2>
    {activity}
    {production && <OrderDisclosure title="Production record" borderless>{production}</OrderDisclosure>}
    {confirmations && <OrderDisclosure title="Confirmations" borderless>{confirmations}</OrderDisclosure>}
  </section>;
}
