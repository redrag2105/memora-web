"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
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
  const [expanded, setExpanded] = useState(false);
  return <section id={id} aria-labelledby={`${id}-title`} className={styles.documents}>
    <h2 id={`${id}-title`} className={styles.sectionTitle}>Order <em>{activity ? "activity" : "records"}</em></h2>
    {activity}
    {production && <section className={styles.proof}>
      <button type="button" aria-expanded={expanded} aria-label="Production record" aria-controls={id + "-proof"} onClick={() => setExpanded(!expanded)}>
        <svg aria-hidden viewBox="0 0 56 56" fill="none" stroke="currentColor" strokeLinejoin="round">
          <circle cx="28" cy="28" r="27" /><circle cx="28" cy="28" r="23" strokeDasharray="1 2"/>
          <path d="M13 23l8-8h14l8 8-15 18zm0 0h30m-22-8 7 26 7-26m-12 8 5-8 5 8"/>
        </svg>
        <span><strong>Production record</strong>Design versions and approval date</span>
        <ChevronDown aria-hidden size={20} />
      </button>
      <div id={id + "-proof"} inert={!expanded}><div>{expanded && production}</div></div>
    </section>}
    {confirmations && <OrderDisclosure title="Confirmations" borderless>{confirmations}</OrderDisclosure>}
  </section>;
}
