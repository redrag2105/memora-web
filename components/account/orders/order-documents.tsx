"use client";

import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
    <div className={styles.invoiceEmblem} aria-hidden><FileText size={31} strokeWidth={1.3} /></div>
    <div className={styles.invoiceCopy}>
      <h3>Invoice</h3>
      {children}
    </div>
  </div>;
}

export function OrderDocuments({ id, invoice, activity, production, confirmations }: {
  id: string; invoice?: ReactNode; activity?: ReactNode; production?: ReactNode; confirmations?: ReactNode;
}) {
  const panels = [
    { key: "activity", label: "Activity", content: activity },
    { key: "production", label: "Production", content: production },
    { key: "confirmations", label: "Confirmations", content: confirmations },
  ].filter(({ content }) => Boolean(content));
  return <section id={id} aria-labelledby={`${id}-title`} className={styles.documents}>
    <h2 id={`${id}-title`} className={styles.sectionTitle}>{activity ? "Documents & activity" : "Documents"}</h2>
    <div className={styles.documentDesk}>
      {invoice}
      {panels.length === 1 ? <div className={styles.documentPanel}>
        <h3 className={styles.documentPanelTitle}>{panels[0].label}</h3>
        {panels[0].content}
      </div> : panels.length > 1 && <Tabs defaultValue={panels[0].key} activationMode="manual" className={styles.documentPanel}>
        <TabsList aria-label="Order records" className={styles.documentTabs}>
          {panels.map(({ key, label }) => <TabsTrigger key={key} value={key}>{label}</TabsTrigger>)}
        </TabsList>
        {panels.map(({ key, label, content }) => <TabsContent key={key} value={key} aria-label={label} className={styles.documentTabBody}>
          {content}
        </TabsContent>)}
      </Tabs>}
    </div>
  </section>;
}
