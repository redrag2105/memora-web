"use client";

import { hasFingerprint } from "@/lib/orders/mainflow";
import { useEffect, useId, useState, type ReactNode } from "react";
import { FileText, PencilLine } from "lucide-react";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { accountOrderStatusHref, orderDesignPhase, type AccountOrderView, type AccountRingHistory } from "@/lib/account-orders";
import { accountSignInHref } from "@/lib/account-destination";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import type { GuestOrderView } from "@/lib/guest-orders";
import { currentRingVersion } from "@/lib/orders/ring-review-context";
import { OrderDocumentDialog } from "./order-document-frame";
import { actionClass, label, secondaryAction } from "./account-order-records";
import { OrderRingThumbnail } from "./order-journal-row";
import { RingConfiguration, RingFact, RingVersionHistory } from "./ring-specification";
import styles from "./order-folio.module.css";

type Ring = AccountOrderView["rings"][number];
type ReadResult = { state: "signed-out" | "unavailable" } | { state: "ready"; history: AccountRingHistory };
export type ReadRingDetails = (orderId: string, ringId: string, signal: AbortSignal) => Promise<ReadResult>;

function RingSpecificationsLayout({ itemNo, orderNo, name, preview, materialName, children }: {
  itemNo: number; orderNo: string; name: string; preview?: DesignPreviewDescriptor; materialName?: string; children: ReactNode;
}) {
  return <div className={styles.dialogRingLayout}>
    {preview && <figure className={styles.dialogRingArt}>
      <div className="contents" aria-hidden="true">
        <OrderRingThumbnail design={preview} materialName={materialName} exhibition className={styles.dialogRingPortrait} />
      </div>
      <figcaption>Catalog preview</figcaption>
    </figure>}
    <div className={styles.dialogRingContent}>
      <p className={styles.dialogRingReference}><b>Ring {String(itemNo).padStart(2, "0")}</b><span>{orderNo}</span></p>
      <p className={styles.documentTitle}>Ring <em>specifications</em></p>
      <h3>{name}</h3>
      {children}
    </div>
  </div>;
}

export function GuestRingSpecifications({ ring, orderNo }: { orderNo: string; ring: GuestOrderView["rings"][number] }) {
  const [open, setOpen] = useState(false);
  const { itemNo, templateName, materialName, targetSize, preview } = ring;
  return <>
    <button type="button" className={secondaryAction} aria-haspopup="dialog" aria-label={`View specifications for ${templateName}, ring ${itemNo}`}
      onClick={() => setOpen(true)}><FileText aria-hidden size={15} /> View specifications</button>
    {open && <OrderDocumentDialog title="Ring specifications" className={styles.ringDetailsDialog} close={() => setOpen(false)}>
      <RingSpecificationsLayout itemNo={itemNo} orderNo={orderNo} name={templateName} preview={preview} materialName={materialName}>
        {materialName || targetSize !== undefined ? <dl className={styles.dialogRingSpecs}>
          {materialName && <RingFact icon="metal" caption="Material">{materialName}</RingFact>}
          {targetSize !== undefined && <RingFact icon="size" caption="Ring size">{targetSize}</RingFact>}
        </dl> : <CustomerNotice>Additional specifications are unavailable for this ring.</CustomerNotice>}
      </RingSpecificationsLayout>
    </OrderDocumentDialog>}
  </>;
}

function StudioEntry() {
  const [showNote, setShowNote] = useState(false);
  const id = useId();
  return <div className={styles.studioEntry}>
    <button type="button" className={secondaryAction} aria-expanded={showNote} aria-controls={id} onClick={() => setShowNote(!showNote)}>
      <PencilLine aria-hidden size={16} /> Engraving Studio
    </button>
    <p id={id} hidden={!showNote} className="text-sm text-customer-muted">This shortcut will be available with the updated Studio.</p>
  </div>;
}

function RingDetails({ ring, history }: { ring: Ring; history: AccountRingHistory }) {
  const version = currentRingVersion(history, history.order.id, ring.id);
  const edit = history.designEdit;
  const canWorkInStudio = version && hasFingerprint(version.personalizationPackage) && history.order.status === orderDesignPhase &&
    !version.customerConfirmedAt && !edit?.locked && !edit?.confirmedAt &&
    (version.status === "DRAFT" || version.status === "READY_FOR_REVIEW" || version.status === "CHANGES_REQUESTED" ||
      (!version.status && Boolean(version.draft || edit?.openDraftVersionId)));
  const preview = version?.preview;
  const hasHistory = history.versions.length > 1 || !version || history.replacementCertificates?.state === "unavailable" ||
    (history.replacementCertificates?.state === "ready" && history.replacementCertificates.value.length > 0);
  const specifications = version ? <>
    <p className={styles.dialogRingVersion}>Current design · Version {version.versionNo}
      {hasFingerprint(version.personalizationPackage) && version.status && version.status !== "REVIEW_NOT_REQUIRED" && ` · ${label(version.status)}`}
    </p>
    <RingConfiguration illustrated version={version} className={styles.dialogRingSpecs}
      memoryEnabled={version.draft?.memoryEnabled ?? history.memorySelected ?? ring.memoryEnabled} />
    {canWorkInStudio && <StudioEntry />}
  </> : <CustomerNotice>The current design is unavailable. You can still check its recorded versions.</CustomerNotice>;

  return <RingSpecificationsLayout itemNo={ring.itemNo} orderNo={history.order.orderNo} name={version?.templateName ?? ring.templateName} preview={preview} materialName={version?.materialName}>
    {hasHistory ? <Tabs defaultValue="specifications" activationMode="manual">
      <TabsList className={styles.dialogRingTabs} aria-label="Ring details">
        <TabsTrigger value="specifications">Specifications</TabsTrigger>
        <TabsTrigger value="history">Version history</TabsTrigger>
      </TabsList>
      <TabsContent value="specifications">{specifications}</TabsContent>
      <TabsContent value="history"><RingVersionHistory result={history} compact /></TabsContent>
    </Tabs> : specifications}
  </RingSpecificationsLayout>;
}

export function OrderRingDetailsDialog({ orderId, ring, read, close }: {
  orderId: string; ring: Ring; read: ReadRingDetails; close: () => void;
}) {
  const [view, setView] = useState<ReadResult | { state: "loading" }>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const ringId = ring.id;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void read(orderId, ringId, signal).then((next) => {
      if (!signal.aborted) setView(next);
    }).catch(() => {
      if (!signal.aborted) setView({ state: "unavailable" });
    });
    return () => controller.abort();
  }, [attempt, orderId, read, ringId]);

  return <OrderDocumentDialog title="Ring specifications" className={styles.ringDetailsDialog} close={close}>
    {view.state === "loading" && <div className={styles.dialogRingLayout} role="status" aria-label="Loading ring specifications">
      <Skeleton className={styles.dialogRingArt} aria-hidden />
      <div className={styles.dialogRingContent}>
        <h3>{ring.templateName}</h3>
        <div className={styles.dialogRingLoading} aria-hidden>
          <Skeleton className="h-5 w-2/3" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" />
        </div>
      </div>
    </div>}
    {view.state === "signed-out" && <div className="grid justify-items-start gap-3">
      <CustomerNotice>Sign in again to view this ring.</CustomerNotice>
      <StorefrontLink className={secondaryAction} href={accountSignInHref(accountOrderStatusHref({ orderId, page: 1 }))}>Sign in</StorefrontLink>
    </div>}
    {view.state === "unavailable" && <div className="grid justify-items-start gap-3">
      <CustomerNotice tone="error">We couldn’t load the specifications for this ring.</CustomerNotice>
      <button type="button" className={actionClass} onClick={() => { setView({ state: "loading" }); setAttempt(attempt + 1); }}>Try again</button>
    </div>}
    {view.state === "ready" && <RingDetails ring={ring} history={view.history} />}
  </OrderDocumentDialog>;
}
