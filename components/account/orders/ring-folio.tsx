"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, type Ref } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { buttonVariants } from "@/components/ui/button";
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
import { actionClass, primaryAction, Info, label, orderTime, personalizationLabels } from "./account-order-records";
import { OrderDisclosure } from "./order-detail-layout";
import { useDirtyOrderNavigation } from "./use-dirty-order-navigation";
import { useOrdersLocation } from "./order-gallery-navigation";
import { folioFrame, folioHeader, ringFolioTabs as tabs } from "./order-gallery-loading";

type Version = AccountRingHistory["versions"][number];
type Tab = "design" | "personalization" | "history";

function RingReplacementCertificates({ certificates }: {
  certificates: NonNullable<AccountRingHistory["replacementCertificates"]>;
}) {
  return (
    <section className="mt-6 border-t border-ring-primary/12 pt-4" aria-labelledby="ring-replacement-certificates">
      <h3 id="ring-replacement-certificates" className="font-semibold">Gemstone replacement certificates</h3>
      {certificates.state === "unavailable" ? (
        <p className="mt-2 text-sm text-ring-primary/75">Certificate references are temporarily unavailable.</p>
      ) : certificates.state !== "ready" || certificates.value.length === 0 ? (
        <p className="mt-2 text-sm text-ring-primary/75">No replacement certificates have been published for this ring.</p>
      ) : (
        <ul className="mt-2 divide-y divide-ring-primary/12">
          {certificates.value.map(({ previous, replacement }) => (
            <li key={JSON.stringify([previous, replacement])} className="py-3">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Info caption="Previous gemstone">
                  <span className="block">{previous.provider}</span>
                  <span className="block">Certificate {previous.certificateNo}</span>
                </Info>
                <Info caption="Replacement gemstone">
                  <span className="block">{replacement.provider}</span>
                  <span className="block">Certificate {replacement.certificateNo}</span>
                </Info>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}



function RingConfiguration({ version }: { version: Version }) {
  return <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-4 text-sm">
    <Info caption="Material">{version.materialName}</Info>
    <Info caption="Ring size">{version.targetSize}</Info>
    <Info caption="Personalization">{version.personalizationPackage === "NONE" ? "No personalization" : personalizationLabels[version.personalizationPackage]}</Info>
    {version.draft && <Info caption="Digital Memory and WebAR">{version.draft.memoryEnabled ? "Included" : "Not selected"}</Info>}
    {version.gemstones?.map((stone) => <Info key={stone.slotNumber} caption={`Gemstone · Position ${stone.slotNumber}`}>
      {stone.optionName}{stone.certificateNumber && <span className="block text-xs text-customer-muted">Certificate {stone.certificateNumber}</span>}
    </Info>)}
  </dl>;
}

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
  const soundwaveStudio = soundwave && `/orders/${order.id}/personalize?${new URLSearchParams({ upload: ring.id, return: `/order-status?${search}` })}`;
  const reviewHref = current && current.personalizationPackage !== "NONE" &&
    studioEngravingReviewHref(order.id, ring.id, current.id, current.personalizationPackage, `/order-status?${search}`);
  const revisionAvailable = designEdit && !designEdit.locked &&
    (designEdit.canOpenCustomerEdit || designEdit.canOpenRequestedRevision || designEdit.canDiscardDraft);
  const designSubmitted = current?.status === "SUBMITTED" || current?.status === "IN_REVIEW";
  const readyHref = current && (fingerprint || soundwave) && order.status === "DESIGN_IN_PROGRESS"
    ? `/orders/${order.id}/personalize?${new URLSearchParams({ ring: ring.id, version: current.id, return: `/order-status?${search}`,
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
  return <div className={folioFrame} aria-busy={Boolean(pendingRingId)}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" className={actionClass} disabled={writing} onClick={() => go(backToOrder)}><ArrowLeft aria-hidden size={16} /> Back to order</button>
      <p className="text-sm wrap-anywhere text-customer-muted">Order {order.orderNo}</p>
    </div>
    <header className={folioHeader}>
      <p className="text-sm font-semibold text-customer-muted">Your design · Ring {String(visibleRing.itemNo).padStart(2, "0")}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-1 font-serif text-4xl font-semibold wrap-anywhere sm:text-5xl">
        {pendingRing?.templateName ?? current?.templateName ?? ring.templateName}
      </h1>
      <div className="mt-2 flex min-h-9 items-center text-sm text-customer-muted min-[390px]:min-h-6">
        {pendingRingId ? <span data-loading-region><Skeleton className="h-3.5 w-48" /></span> : current && <p>
          {personalized ? personalizationLabels[current.personalizationPackage as keyof typeof personalizationLabels] + " · " : ""}
          Version {current.versionNo} · Current version{current.status && ` · ${label(current.status)}`}
        </p>}
      </div>
      {siblings && <nav className="mt-3 flex flex-wrap gap-2" aria-label="Rings in this order">
        {siblings.map(({ id, itemNo }) => <button type="button" key={id} className={buttonVariants({ variant: "customer-secondary", size: "customer", className:
          "px-3 aria-[current=true]:border-customer-ink/65 aria-[current=true]:bg-customer-disabled aria-[current=true]:opacity-100" })}
          aria-current={id === (pendingRingId ?? ring.id) ? "true" : undefined} disabled={writing || id === (pendingRingId ?? ring.id)}
          onClick={() => go(() => openRing(id))}>
          Ring {String(itemNo).padStart(2, "0")}
        </button>)}
      </nav>}
    </header>

    <div ref={panel} className="min-w-0 pt-4">
      {pendingRingId ? <div data-loading-region className="grid min-h-72 content-start gap-4" role="status">
        <span className="sr-only">Loading selected ring…</span>
        <Skeleton className="h-10 w-full" />
        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((row) => <Skeleton key={row} className="h-12 w-full" />)}
        </div>
      </div> : !current ? <p role="status">The current design is unavailable. Refresh the order to check again.</p> : <>
        {readyHref && !approved && !requested && !designEdit?.confirmedAt && !designSubmitted && <div className="mb-4">
          <AccountSourceProcessing key={current.id} orderId={order.id} ringId={ring.id} versionId={current.id} buttonClass={primaryAction} automatic
            readyHref={readyHref} readyLabel={fingerprint ? "Open Fingerprint Atelier" : undefined}
            recoveryHref={soundwaveStudio || undefined} uploadHref={soundwaveStudio || undefined}
            waiting={fingerprint ? "Your fingerprint is captured in store by our team. Review consent in your order before your visit." : "Review your consent in Order Details before adding a recording."} embedded />
        </div>}
        <Tabs value={tab === "personalization" && !personalized ? "design" : tab} activationMode="manual"
          onValueChange={(next) => { if (next !== tab) go(() => { setDirtyDraftVersion(undefined); setRecoveryDirty(false); setTab(next as Tab); }); }}>
          <TabsList variant="line" aria-label="Your design" className="w-full justify-start">
            {tabs.filter(([key]) => key !== "personalization" || personalized).map(([key, title]) => (
              <TabsTrigger value={key} key={key} disabled={writing} className="min-h-11 flex-none px-1.5 text-xs whitespace-normal sm:px-3 sm:text-sm">
                {title}
              </TabsTrigger>
            ))}
          </TabsList>
          {designEdit && (revisionAvailable || approved || requested || designSubmitted || designEdit.confirmedAt) && <section
            aria-label="Engraving status and actions" className="mt-3 grid gap-3 rounded-lg bg-ring-background-warm p-4">
            <AccountDesignReview key={current.id} order={order.id} ring={ring.id} version={current} history={result}
              design={designEdit} buttonClass={secondaryAction} onRefresh={refresh} onWriting={setWriting} revisionsOnly />
            {reviewHref && <div>
              <StorefrontLink className={primaryAction} href={designEdit.openDraftVersionId && readyHref ? readyHref : reviewHref}>
                {designEdit.openDraftVersionId ? "Continue editing in Studio" : designEdit.confirmedAt ? "View confirmed design" : "Open engraving Studio"}
              </StorefrontLink>
            </div>}
          </section>}
          <TabsContent forceMount value="design" className="pt-5 data-[state=inactive]:hidden">
            <RingConfiguration version={current} />
            {current.draft && personalized && order.status === "DESIGN_IN_PROGRESS" &&
              <AccountRingDraft key={`${current.id}/${editorReset}`} order={order.id} ring={ring.id} version={current.id} revision={current.draft.revision}
                buttonClass={secondaryAction} onSaved={() => { setDirtyDraftVersion(undefined); return refresh(); }}
                onWriting={setWriting}
                onDirtyChange={(changed) => setDirtyDraftVersion(changed ? current.id : undefined)} />}
          </TabsContent>
          {personalized && <TabsContent value="personalization" className="grid gap-5 pt-5">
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
          <TabsContent value="history" className="pt-3">
            <ol>{result.versions.map((version) => <li key={version.id}>
              <OrderDisclosure title={`Version ${version.versionNo}${version.isCurrent ? " · Current version" : ""}${version.status ? " · " + label(version.status) : ""}`}>
                <p className="mb-3 text-sm text-customer-muted">Created <time dateTime={version.createdAt}>{orderTime.format(new Date(version.createdAt))}</time> (Vietnam time)</p>
                <RingConfiguration version={version} />
                {version.submittedAt && <p className="mt-3 text-sm">Submitted {orderTime.format(new Date(version.submittedAt))}</p>}
                {version.customerConfirmedAt && <p className="mt-1 text-sm">Confirmed {orderTime.format(new Date(version.customerConfirmedAt))}</p>}
              </OrderDisclosure>
            </li>)}</ol>
            {result.replacementCertificates && <RingReplacementCertificates certificates={result.replacementCertificates} />}
          </TabsContent>
        </Tabs>
      </>}
      {!pendingRingId && memoryHref && <section id="ring-memory" ref={memorySection} className="mt-7 scroll-mt-24 rounded-lg bg-ring-background-warm/60 p-4">
        <h2 className="font-serif text-2xl">Digital Memory</h2>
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
