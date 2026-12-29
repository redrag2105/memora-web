"use client";

import { fingerprintSubmitted, hasFingerprint } from "@/lib/orders/mainflow";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, type Ref } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { secondaryAction } from "./order-actions";
import { AccountRingConstraints } from "@/components/account/account-ring-constraints";
import { AccountSourceProcessing } from "@/components/account/account-source-processing";
import { AccountSoundwaveSource } from "@/components/account/account-soundwave-source";
import type { AccountRingHistory } from "@/lib/account-orders";
import { currentRingVersion } from "@/lib/orders/ring-review-context";
import { isMemoryOrderAfterDeposit, memoryPosterHref } from "@/lib/orders/memory-design-context";
import { actionClass, primaryAction } from "./account-order-records";
import { RingConfiguration, RingVersionHistory } from "./ring-specification";
import { useOrdersLocation } from "./order-gallery-navigation";
import { RingFolioWorkspaceLoading, ringFolioTabs as tabs } from "./order-gallery-loading";
import { OrderRingThumbnail } from "./order-journal-row";
import { cn } from "@/lib/utils";
import styles from "./order-folio.module.css";

type Tab = "design" | "personalization" | "history";

export function RingFolio({ result, backToOrder, heading, openRing, pendingRingId }: {
  result: AccountRingHistory; backToOrder: () => void; heading: Ref<HTMLHeadingElement>; openRing: (id: string) => void;
  refresh: () => Promise<AccountRingHistory | undefined>;
  pendingRingId?: string;
}) {
  const [tab, setTab] = useState<Tab>("design");
  const search = useOrdersLocation();
  const panel = useRef<HTMLDivElement>(null);
  const { order, ring, designEdit } = result;
  const current = currentRingVersion(result, order.id, ring.id);
  const currentId = current?.id;
  const personalized = current && current.personalizationPackage !== "NONE";
  const siblings = result.siblings && result.siblings.length > 1 && new Set(result.siblings.map(({ id }) => id)).size === result.siblings.length &&
    new Set(result.siblings.map(({ itemNo }) => itemNo)).size === result.siblings.length &&
    result.siblings.some(({ id, itemNo }) => id === ring.id && itemNo === ring.itemNo) ? result.siblings : undefined;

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

  const fingerprint = hasFingerprint(current?.personalizationPackage);
  const designSubmitted = fingerprintSubmitted(current?.status);
  const readyHref = current && fingerprint && order.status === "DESIGN_IN_PROGRESS"
    ? `/orders/${order.id}/personalize?${new URLSearchParams({ ring: ring.id, version: current.id, return: `/orders?${search}` })}` : undefined;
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
      <button type="button" className={actionClass} onClick={backToOrder}><ArrowLeft aria-hidden size={16} /> Back to order</button>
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
            {fingerprint && current.status && <span className={styles.versionState}>{designSubmitted ? "Submitted" : "Fingerprint"}</span>}
          </>}
        </div>
        {siblings && <nav className={styles.ringSelection} aria-label="Rings in this order">
          {siblings.map(({ id, itemNo }) => <button type="button" key={id} className="cursor-pointer disabled:cursor-default"
            aria-current={id === (pendingRingId ?? ring.id) ? "true" : undefined} disabled={id === (pendingRingId ?? ring.id)}
            onClick={() => openRing(id)}>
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
        {readyHref && !designEdit?.confirmedAt && !designSubmitted && <div className={cn(styles.sheet, "mb-3")}>
          <AccountSourceProcessing key={current.id} orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={primaryAction} automatic
            readyHref={readyHref} readyLabel="Open Fingerprint Atelier"
            waiting="Your fingerprint is captured in store by our team. Review consent in your order before your visit." embedded />
        </div>}
        <Tabs value={tab === "personalization" && !personalized ? "design" : tab} activationMode="manual"
          onValueChange={(next) => { setTab(next as Tab); }}>
          <TabsList aria-label="Your design" className={styles.tabs}>
            {tabs.filter(([key]) => key !== "personalization" || personalized).map(([key, title]) => (
              <TabsTrigger value={key} key={key} className="cursor-pointer">
                {title}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent forceMount value="design" className={cn(styles.sheet, "data-[state=inactive]:hidden")}>
            <h2 className={styles.sheetTitle}>Ring specification</h2>
            <RingConfiguration version={current} />
          </TabsContent>
          {personalized && <TabsContent value="personalization" className={cn(styles.sheet, "grid gap-5")}>
            {fingerprint && (!readyHref || designSubmitted) && <AccountSourceProcessing key={current.id} orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={actionClass} embedded />}
            {fingerprint && <>
              <AccountRingConstraints orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={actionClass} />
            </>}
            {current.personalizationPackage === "SOUNDWAVE" && result.soundwaveSourceAvailable &&
              <AccountSoundwaveSource orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={actionClass} embedded />
            }
          </TabsContent>}
          <TabsContent value="history" className={styles.sheet}>
            <RingVersionHistory result={result} />
          </TabsContent>
        </Tabs>
      </>}
      {!pendingRingId && memoryHref && <section id="ring-memory" ref={memorySection} className={cn(styles.sheet, styles.memory, "scroll-mt-24")}>
        <h2 className={styles.sheetTitle}>Digital Memory</h2>
        <p className="mt-1 text-sm text-customer-muted">Choose the photos and words for this ring’s poster.</p>
          <StorefrontLink href={memoryHref} className={`${secondaryAction} mt-3`}>Open Digital Memory</StorefrontLink>
      </section>}
    </div>

  </div>;
}
