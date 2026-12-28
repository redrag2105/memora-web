"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, type Ref } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { secondaryAction } from "./order-actions";
import { AccountRingDraft } from "@/components/account/account-ring-draft";
import { AccountDesignReview } from "@/components/account/account-design-review";
import { AccountRingConstraints } from "@/components/account/account-ring-constraints";
import { AccountSourceProcessing } from "@/components/account/account-source-processing";
import { AccountSoundwaveSource } from "@/components/account/account-soundwave-source";
import { AccountSoundwaveRecovery } from "@/components/account/account-soundwave-recovery";
import type { AccountRingHistory } from "@/lib/account-orders";
import { currentRingVersion } from "@/lib/orders/ring-review-context";
import { isMemoryOrderAfterDeposit, memoryPosterHref } from "@/lib/orders/memory-design-context";
import { studioEngravingReviewHref } from "@/lib/orders/order-return";
import { actionClass, primaryAction, label } from "./account-order-records";
import { RingConfiguration, RingVersionHistory } from "./ring-specification";
import { useDirtyOrderNavigation } from "./use-dirty-order-navigation";
import { useOrdersLocation } from "./order-gallery-navigation";
import { RingFolioWorkspaceLoading, ringFolioTabs as tabs } from "./order-gallery-loading";
import { OrderRingThumbnail } from "./order-journal-row";
import { cn } from "@/lib/utils";
import styles from "./order-folio.module.css";

type Tab = "design" | "personalization" | "history";

export function RingFolio({ result, backToOrder, heading, openRing, refresh, pendingRingId }: {
  result: AccountRingHistory; backToOrder: () => void; heading: Ref<HTMLHeadingElement>; openRing: (id: string) => void;
  refresh: () => Promise<AccountRingHistory | undefined>;
  pendingRingId?: string;
}) {
  const [tab, setTab] = useState<Tab>("design");
  const [dirtyDraftVersion, setDirtyDraftVersion] = useState<string>();
  const [leave, setLeave] = useState<{ run: () => void }>();
  const search = useOrdersLocation();
  const [writing, setWriting] = useState(false);
  const [editorReset, setEditorReset] = useState(0);
  const [recoveryDirty, setRecoveryDirty] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const { order, ring, designEdit } = result;
  const [editedRing, setEditedRing] = useState(ring.id);
  if (editedRing !== ring.id) {
    setEditedRing(ring.id);
    setDirtyDraftVersion(undefined);
    setRecoveryDirty(false);
    setLeave(undefined);
    setWriting(false);
    setEditorReset(0);
  }
  const current = currentRingVersion(result, order.id, ring.id);
  const currentId = current?.id;
  const personalized = current && current.personalizationPackage !== "NONE";
  const dirty = recoveryDirty || Boolean(currentId && current?.draft && dirtyDraftVersion === currentId);
  const siblings = result.siblings?.length === 2 && new Set(result.siblings.map(({ id }) => id)).size === 2 &&
    new Set(result.siblings.map(({ itemNo }) => itemNo)).size === 2 &&
    result.siblings.some(({ id, itemNo }) => id === ring.id && itemNo === ring.itemNo) ? result.siblings : undefined;

  const allowNavigation = useDirtyOrderNavigation(dirty, (run) => setLeave({ run }));
  useEffect(() => {
    const target = window.location.hash;
    if (!personalized || (target !== "#ring-personalization" && target !== "#engraving-review")) return;
    const task = window.setTimeout(() => {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      setTab("personalization");
    }, 0);
    return () => window.clearTimeout(task);
  }, [personalized]);
  useGSAP(() => {
    if (!panel.current || prefersReducedMotion()) return;
    gsap.from(panel.current, { opacity: 0.85, y: 5, duration: 0.22, ease: "power2.out", overwrite: "auto", clearProps: "opacity,transform" });
  }, { scope: panel, dependencies: [tab, currentId], revertOnUpdate: true });

  function go(run: () => void) {
    if (writing) return;
    if (dirty) setLeave({ run });
    else run();
  }

  const approved = personalized && current?.status === "MANAGER_APPROVED" && designEdit;
  const requested = personalized && designEdit?.canOpenRequestedRevision && !designEdit.locked;
  const fingerprint = current?.personalizationPackage === "FINGERPRINT";
  const soundwave = current?.canCheckSoundwave;
  const soundwaveStudio = soundwave && `/orders/${order.id}/personalize?${new URLSearchParams({ upload: ring.id, return: `/orders?${search}` })}`;
  const reviewHref = current && current.personalizationPackage !== "NONE" &&
    studioEngravingReviewHref(order.id, ring.id, current.id, current.personalizationPackage, `/orders?${search}`);
  const revisionAvailable = designEdit && !designEdit.locked &&
    (designEdit.canOpenCustomerEdit || designEdit.canOpenRequestedRevision || designEdit.canDiscardDraft);
  const designSubmitted = current?.status === "SUBMITTED" || current?.status === "IN_REVIEW";
  const readyHref = current && (fingerprint || soundwave) && order.status === "DESIGN_IN_PROGRESS"
    ? `/orders/${order.id}/personalize?${new URLSearchParams({ ring: ring.id, version: current.id, return: `/orders?${search}`,
      ...(soundwave && { editor: "soundwave" }) })}` : undefined;
  const pendingRing = siblings?.find(({ id }) => id === pendingRingId);
  const visibleRing = pendingRing ?? ring;
  const memory = result.memorySelected && personalized && isMemoryOrderAfterDeposit(order.status) ? result.memoryCard : undefined;
  const memoryHref = memory && (memory.status === "PENDING" || memory.status === "ACTIVE")
    ? memoryPosterHref(memory.id, order.id) : undefined;
  const memorySection = useRef<HTMLElement>(null);
  useEffect(() => {
    if (pendingRingId || !memoryHref || window.location.hash !== "#ring-memory") return;
    const frame = window.requestAnimationFrame(() => memorySection.current?.scrollIntoView({
      block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth",
    }));
    return () => window.cancelAnimationFrame(frame);
  }, [memoryHref, pendingRingId]);
  return <div className={styles.frame} aria-busy={Boolean(pendingRingId)}>
    <div className={styles.toolbar}>
      <button type="button" className={actionClass} disabled={writing} onClick={() => go(backToOrder)}><ArrowLeft aria-hidden size={16} /> Back to order</button>
      <p className={styles.orderReference}>Order {order.orderNo}</p>
    </div>
    <header className={styles.ringStage}>
      <div className={styles.stageCopy}>
        <p className={styles.ringReference}>Your design · Ring {String(visibleRing.itemNo).padStart(2, "0")}</p>
        <h1 ref={heading} tabIndex={-1} className={styles.stageTitle}>
          {pendingRing?.templateName ?? current?.templateName ?? ring.templateName}
        </h1>
        <div className={styles.versionDetails}>
          {pendingRingId ? <span data-loading-region><Skeleton tone="inverse" className="h-4 w-40 max-w-full" /></span> : current && <>
            <strong>Version {current.versionNo}</strong>
            {current.status && <span className={styles.versionState}>{label(current.status)}</span>}
          </>}
        </div>
        {siblings && <nav className={styles.ringSelection} aria-label="Rings in this order">
          {siblings.map(({ id, itemNo }) => <button type="button" key={id} className="cursor-pointer disabled:cursor-default"
            aria-current={id === (pendingRingId ?? ring.id) ? "true" : undefined} disabled={writing || id === (pendingRingId ?? ring.id)}
            onClick={() => go(() => openRing(id))}>
            Ring {String(itemNo).padStart(2, "0")}
          </button>)}
        </nav>}
      </div>
      <figure className={styles.ringArt}>
        {pendingRingId ? <Skeleton className={styles.artSkeleton} /> : <>
          <div className="contents" aria-hidden="true">
            <OrderRingThumbnail key={currentId ?? ring.id} design={current?.preview} materialName={current?.materialName}
              exhibition className={styles.ringPortrait} />
          </div>
          <figcaption className={styles.artCaption}>{current?.preview ? "Catalog preview" : "Design preview unavailable"}</figcaption>
        </>}
      </figure>
    </header>

    <div ref={panel} className={styles.ringWorkspace}>
      {pendingRingId ? <RingFolioWorkspaceLoading personalized={pendingRing?.personalizationPackage !== "NONE"} />
        : !current ? <p className={styles.sheet} role="status">The current design is unavailable. Refresh the order to check again.</p> : <>
        {readyHref && !approved && !requested && !designEdit?.confirmedAt && !designSubmitted && <div className={cn(styles.sheet, "mb-3")}>
          <AccountSourceProcessing key={current.id} orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={primaryAction} automatic
            readyHref={readyHref} readyLabel={fingerprint ? "Open Fingerprint Atelier" : undefined}
            recoveryHref={soundwaveStudio || undefined} uploadHref={soundwaveStudio || undefined}
            waiting={fingerprint ? "Your fingerprint is captured in store by our team. Review consent in your order before your visit." : "Review your consent in Order Details before adding a recording."} embedded />
        </div>}
        <Tabs value={tab === "personalization" && !personalized ? "design" : tab} activationMode="manual"
          onValueChange={(next) => { if (next !== tab) go(() => { setDirtyDraftVersion(undefined); setRecoveryDirty(false); setTab(next as Tab); }); }}>
          <TabsList aria-label="Your design" className={styles.tabs}>
            {tabs.filter(([key]) => key !== "personalization" || personalized).map(([key, title]) => (
              <TabsTrigger value={key} key={key} disabled={writing} className="cursor-pointer">
                {title}
              </TabsTrigger>
            ))}
          </TabsList>
          {designEdit && (revisionAvailable || approved || requested || designSubmitted || designEdit.confirmedAt) && <section
            aria-label="Engraving status and actions" className={cn(styles.sheet, "grid gap-3")}>
            <AccountDesignReview key={current.id} order={order.id} ring={ring.id} version={current} history={result}
              design={designEdit} buttonClass={secondaryAction} onRefresh={refresh} onWriting={setWriting} revisionsOnly />
            {reviewHref && <div>
              <StorefrontLink className={primaryAction} href={designEdit.openDraftVersionId && readyHref ? readyHref : reviewHref}>
                {designEdit.openDraftVersionId ? "Continue editing in Studio" : designEdit.confirmedAt ? "View confirmed design" : "Open engraving Studio"}
              </StorefrontLink>
            </div>}
          </section>}
          <TabsContent forceMount value="design" className={cn(styles.sheet, "data-[state=inactive]:hidden")}>
            <h2 className={styles.sheetTitle}>Ring specification</h2>
            <RingConfiguration version={current} />
            {current.draft && personalized && order.status === "DESIGN_IN_PROGRESS" &&
              <AccountRingDraft key={`${current.id}/${editorReset}`} order={order.id} ring={ring.id} version={current.id} revision={current.draft.revision}
                buttonClass={secondaryAction} onSaved={() => { setDirtyDraftVersion(undefined); return refresh(); }}
                onWriting={setWriting}
                onDirtyChange={(changed) => setDirtyDraftVersion(changed ? current.id : undefined)} />}
          </TabsContent>
          {personalized && <TabsContent value="personalization" className={cn(styles.sheet, "grid gap-5")}>
            {(!readyHref || designSubmitted) && <AccountSourceProcessing key={current.id} orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={actionClass} embedded />}
            {current.personalizationPackage === "FINGERPRINT" && <>
              <AccountRingConstraints orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={actionClass} />
            </>}
            {current.personalizationPackage === "SOUNDWAVE" && result.soundwaveSourceAvailable &&
              <AccountSoundwaveSource orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={actionClass} embedded />
            }
            {current.canRecoverSoundwave && order.status === "DESIGN_IN_PROGRESS" &&
              <AccountSoundwaveRecovery key={current.id} orderId={order.id} ringId={ring.id} versionId={current.id}
                buttonClass={actionClass} onDirty={setRecoveryDirty} onWriting={setWriting} />}
          </TabsContent>}
          <TabsContent value="history" className={styles.sheet}>
            <RingVersionHistory result={result} />
          </TabsContent>
        </Tabs>
      </>}
      {!pendingRingId && memoryHref && <section id="ring-memory" ref={memorySection} className={cn(styles.sheet, styles.memory, "scroll-mt-24")}>
        <h2 className={styles.sheetTitle}>Digital Memory</h2>
        <p className="mt-1 text-sm text-customer-muted">Choose the photos and words for this ring’s poster.</p>
        {writing ? <button type="button" className={`${secondaryAction} mt-3`} disabled>Open Digital Memory</button>
          : <StorefrontLink href={memoryHref} className={`${secondaryAction} mt-3`}>Open Digital Memory</StorefrontLink>}
      </section>}
    </div>

    <AlertDialog open={Boolean(leave)} onOpenChange={(open) => { if (!open) setLeave(undefined); }}>
      <AlertDialogContent appearance="customer">
        <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
        <AlertDialogDescription>Your changes to this design haven’t been saved.</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction onClick={() => {
            const next = leave?.run;
            setLeave(undefined);
            setDirtyDraftVersion(undefined);
            setRecoveryDirty(false);
            if (dirtyDraftVersion) setEditorReset((reset) => reset + 1);
            if (next) allowNavigation(next);
          }}>Leave design</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
