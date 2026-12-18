"use client";

import { useCallback, useContext, useEffect, useEffectEvent, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { CatalogRouteLoading } from "@/components/collection/catalog-route-loading";
import type { CartDesignSeed } from "@/lib/catalog/cart-design";
import { hasStudioChanges, initialRingId as initialId, initialStudioConfiguration, studioConfigurationKey, type StudioConfigurationSnapshot,
  type StudioDraftRing, type StudioDraftWorkspace } from "@/lib/catalog/studio-draft";
import { gemstoneChoices } from "@/lib/catalog/gemstone-selection";
import { publicRingPackageNames, storefrontTemplateCodeSchema } from "@/lib/catalog/public-catalog";
import type { PresetStudioTool } from "@/lib/catalog/preset-studio-handoff";
import { PublicRingEstimate, type PublicRingStudioStep, type StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { studioCartHref, studioReturnDestination, type StudioRing } from "@/lib/catalog/studio-retail";
import { preloadStudioCart } from "@/lib/catalog/studio-picker-cart";
import { studioGrid, studioSteps, studioViewport, studioWorkspace, StudioConfiguration, StudioHeader } from "./editorial/studio-layout";
import { StudioNavigation } from "./editorial/studio-navigation";
import { StudioActions, StudioReview, type StudioReviewRing } from "./editorial/studio-review";
import { StudioProductStage } from "./editorial/studio-product-stage";
import { StudioRemoveRing, type StudioRemoval } from "./editorial/studio-remove-ring";
import { PublishedRingPicker, type StudioSavedRing } from "./published-ring-picker";
import { flyToStudioCart, waitForStudioCart, type StudioCartReceipt } from "./studio-cart-add";
import { StudioFreshDialog, StudioLeaveDialog, StudioMutationNotice, StudioResumeNotice, StudioSaveMenu } from "./editorial/studio-save";
import { Button } from "@/components/ui/button";
import { StudioOwnerContext, useStudioOwner, type StudioOwner } from "./use-studio-owner";
import { useStudioRecovery } from "./use-studio-recovery";
import { useStudioSave } from "./use-studio-save";
import { restoreStudioWorkspace, studioItemCatalog, type StudioRingItem } from "./studio-workspace-data";

type ConfirmedRing = StudioCartReceipt & { certificateIds: string[] };
function withoutRing<T>(records: Record<string, T>, id: string) {
  const result = { ...records };
  delete result[id];
  return result;
}
function certificatesFor(selection?: StudioRingProgress["selection"]) {
  return selection ? gemstoneChoices(selection).flatMap(({ certifiedGemstoneId }) => certifiedGemstoneId ? [certifiedGemstoneId] : []) : [];
}
type DesignerProps = { initialRing: StudioRing; collectionHref: string; handoffNotice?: string; backLabel?: string;
  presetHandoff?: { scope: string; initialTool: PresetStudioTool; issues: { tool: PresetStudioTool; text: string }[]; carried?: boolean } };

export function PublishedRingDesigner(props: DesignerProps) {
  const gatedOwner = useContext(StudioOwnerContext);
  return gatedOwner ? <OwnedStudio {...props} session={gatedOwner} /> : <PublicStudio {...props} />;
}

function PublicStudio(props: DesignerProps) {
  const session = useStudioOwner();
  return <OwnedStudio {...props} session={session} />;
}

function OwnedStudio({ session, ...props }: DesignerProps & { session: ReturnType<typeof useStudioOwner> }) {
  const { owner, generation, checking } = session;
  return <>{checking && <CatalogRouteLoading page="studio" />}
    {owner !== undefined && <div className={checking ? "hidden" : "contents"} inert={checking}>
      <StudioWorkspace key={`${owner?.key}:${generation}`} {...props} owner={owner} suspended={checking} />
    </div>}</>;
}

export function StudioWorkspace({ initialRing, collectionHref, backLabel, owner, edit, suspended = false, onReloadSavedDesign, handoffNotice, presetHandoff }: DesignerProps & {
  owner: StudioOwner | null; suspended?: boolean;
  edit?: { scope: "guest" | "account"; seed: CartDesignSeed };
  onReloadSavedDesign?: () => void;
}) {
  const [items, setItems] = useState<StudioRingItem[]>([{ id: initialId, ring: initialRing }]);
  const liveIds = useRef(new Set([initialId]));
  const [activeId, setActiveId] = useState(initialId);
  const [stepsByRing, setStepsByRing] = useState((): Record<string, PublicRingStudioStep> =>
    presetHandoff ? { [initialId]: presetHandoff.initialTool } : {});
  const [reviewedHandoffTools, setReviewedHandoffTools] = useState<PresetStudioTool[]>([]);
  const [resumedDraft, setResumedDraft] = useState(false);
  const [progress, setProgress] = useState<Record<string, StudioRingProgress>>({});
  const [receipts, setReceipts] = useState<Record<string, ConfirmedRing>>({});
  const [confirmedEdit, setConfirmedEdit] = useState<{ revision: string; configuration: StudioConfigurationSnapshot }>();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [removal, setRemoval] = useState<StudioRemoval>();
  const [localFeedback, setLocalFeedback] = useState<{ text: string; error?: boolean } | undefined>(
    handoffNotice ? { text: handoffNotice, error: true } : undefined,
  );
  const [intent, setIntent] = useState<LeaveIntent>();
  const [leaveError, setLeaveError] = useState<string>();
  const [recovering, setRecovering] = useState(false);
  const [resumeError, setResumeError] = useState<string>();
  const [confirmFresh, setConfirmFresh] = useState(false);
  const resumeRequest = useRef<AbortController | null>(null);
  const departureTimer = useRef<number>(undefined);
  const leaveFocus = useRef<HTMLElement | null>(null);
  const cartIconRef = useRef<HTMLAnchorElement>(null);
  const pickerTriggerRef = useRef<HTMLElement | null>(null);
  const mutation = useStudioSave((id, receipt, selection) => {
    if (liveIds.current.has(id)) setReceipts((current) => ({ ...current, [id]: { ...receipt, certificateIds: certificatesFor(selection) } }));
  }, () => Object.values(progress).forEach((ring) => ring.refreshEstimate()));
  const { busy: savingRef, saving, openingCheckout, uncertain, revisionConflict } = mutation;
  const unknownMutationOutcome = uncertain.length > 0;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const returningFromEdit = !edit && searchParams.get("resume") === "cart-edit";
  const openRoute = useStorefrontNavigation() ?? ((href: string) => router.push(href));
  useEffect(() => { router.prefetch("/checkout"); }, [router]);
  useEffect(() => { if (owner && !edit) void preloadStudioCart().catch(() => undefined); }, [owner, edit]);
  useEffect(() => () => {
    resumeRequest.current?.abort();
    window.clearTimeout(departureTimer.current);
  }, []);

  const active = items.find(({ id }) => id === activeId) ?? items[0];
  const activeProgress = progress[active.id];
  const reviewItems = items.map((item) => {
    const config = progress[item.id];
    const saved = item.saved;
    const receipt = receipts[item.id] ?? saved;
    return {
      id: item.id,
      name: item.ring?.name ?? saved?.name ?? "",
      material: saved?.material ?? config?.material,
      gemstone: saved?.gemstone ?? (config?.stoneIssue ? `${config.gemstone} · Needs review` : config?.gemstone),
      size: saved?.size ?? (config?.sizeValid ? config.size : undefined),
      packageLabel: saved?.packageLabel ?? config?.packageLabel,
      memory: saved?.memory ?? config?.memory,
      care: saved?.care ?? config?.care,
      estimate: receipt?.price ?? config?.selection?.estimatedPrice,
      breakdown: receipt ? undefined : config?.breakdown,
      estimating: !receipt && config?.estimating,
      issue: saved?.issue ?? (!receipt ? config?.issue : undefined),
      locked: Boolean(receipt),
      selection: config?.selection,
      certificateIds: saved?.certificateIds ?? receipts[item.id]?.certificateIds ?? certificatesFor(config?.selection),
      receipt,
    } satisfies StudioReviewRing & { receipt?: StudioCartReceipt; selection?: StudioRingProgress["selection"]; certificateIds: string[] };
  });
  const activeReview = reviewItems.find(({ id }) => id === active.id) ?? reviewItems[0];
  const current = activeReview.locked ? "ready" : stepsByRing[active.id] ?? "material";
  const stepIndex = studioSteps.findIndex(({ id }) => id === current);
  const complete = reviewItems.every(({ selection, receipt, issue }) => !issue && (selection || receipt));
  const allSaved = reviewItems.every(({ receipt }) => receipt);
  const certificates = reviewItems.flatMap(({ certificateIds }) => certificateIds);
  const duplicateCertificate = new Set(certificates).size !== certificates.length;
  const total = complete ? reviewItems.reduce((sum, { estimate }) => sum + (estimate ?? 0), 0) : undefined;
  const blocker = duplicateCertificate ? "Choose a different certified gemstone for each position."
    : complete ? undefined
      : activeReview.issue ?? (reviewItems.some(({ estimating }) => estimating) ? "Updating estimate…"
        : items.length === 2 ? "Resolve the configuration issues for both rings to continue." : "Complete this ring’s configuration to continue.");
  const cartHref = studioCartHref(reviewItems.flatMap(({ receipt }) => receipt ? [receipt.draftId] : []),
    studioReturnDestination(pathname + (query ? "?" + query : "")));
  const cartCount = reviewItems.filter(({ receipt }) => receipt).length;
  const editRevision = confirmedEdit?.revision ?? edit?.seed.revision;
  const workspace: StudioDraftWorkspace = {
    templateId: initialRing.templateId,
    editing: edit && editRevision ? { draftId: edit.seed.draftId, revision: editRevision } : undefined,
    active: active.id,
    rings: items.map((item): StudioDraftRing => {
      const catalog = studioItemCatalog(item);
      const receipt = receipts[item.id] ?? item.saved;
      if (receipt) return { kind: "cart", id: item.id, ...catalog,
        templateCode: catalog?.templateCode ?? storefrontTemplateCodeSchema.safeParse(item.saved?.templateCode).data, draftId: receipt.draftId };
      const ring = item.ring ?? initialRing;
      return { kind: "design", id: item.id, templateId: ring.templateId, templateCode: ring.templateCode, chapter: ring.chapter,
        configuration: progress[item.id]?.configuration ?? item.restored ?? initialStudioConfiguration(ring, edit?.seed),
        step: stepsByRing[item.id] ?? "material", checkCart: uncertain.includes(item.id) || undefined };
    }),
  };
  const isDirty = hasStudioChanges(workspace, initialRing, edit?.seed, false, confirmedEdit?.configuration);
  const commerceDirty = edit ? hasStudioChanges(workspace, initialRing, edit.seed, true, confirmedEdit?.configuration) : isDirty;
  const recovery = useStudioRecovery({ owner, workspace, dirty: isDirty || unknownMutationOutcome, writing: saving, handoff: presetHandoff?.scope });
  const candidate = recovery.recovery.record?.workspace;
  const previousPreset = Boolean(presetHandoff && recovery.recovery.previous);
  const waitingForDraft = suspended || recovery.recovery.state === "reading" || Boolean(candidate) || recovering;
  const cleanEdit = Boolean(edit && !isDirty && !unknownMutationOutcome && !revisionConflict && !waitingForDraft && owner);
  const saveBlockReason = !owner ? "Confirm your session to save to cart."
    : waitingForDraft ? "Choose how to continue with your device draft first."
      : unknownMutationOutcome ? "Check your cart before another save."
        : revisionConflict ? "Reload the saved design before another update."
          : edit && !commerceDirty ? "There are no cart changes to save."
            : !edit && allSaved ? "All rings in this Studio are saved in cart." : blocker;
  const canSaveLocalDraft = Boolean(owner && !waitingForDraft && !saving && !allSaved && !recovery.storageFailed);
  const canCommitToCart = !saveBlockReason && !saving;

  const allowNavigation = useDirtyNavigation({
    dirty: isDirty || saving || unknownMutationOutcome,
    unload: saving || ((isDirty || unknownMutationOutcome) && !recovery.preserved),
    storefront: true,
    onLeave(next) {
      leaveFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setLeaveError(undefined);
      setIntent((previous) => previous ?? next);
    },
  });

  const updateProgress = useCallback((id: string, state: StudioRingProgress) => {
    setProgress((previous) => !liveIds.current.has(id) ? previous : { ...previous, [id]: state });
  }, []);

  function goTo(step: PublicRingStudioStep, id = active.id, focusPanel = false) {
    if (savingRef.current || (step !== "ready" && items.some((item) => item.id === id && (item.saved || receipts[id])))) return;
    setActiveId(id);
    setStepsByRing((previous) => ({ ...previous, [id]: step }));
    if (focusPanel) {
      requestAnimationFrame(() => {
        const heading = document.getElementById("studio-step-title");
        heading?.focus({ preventScroll: true });
        if (!window.matchMedia("(min-width: 768px) and (min-height: 560px)").matches) heading?.scrollIntoView({ block: "start" });
      });
    }
  }

  function addSecondRing(ring: { ring: StudioRing } | { saved: StudioSavedRing }) {
    if (edit || waitingForDraft || savingRef.current || unknownMutationOutcome || liveIds.current.size !== 1 ||
        ("saved" in ring && ring.saved.draftId === activeReview.receipt?.draftId)) return;
    const id = crypto.randomUUID();
    liveIds.current.add(id);
    setItems((previous) => previous.length === 1 ? [...previous, { id, ...ring }] : previous);
    setActiveId(id);
    setPickerOpen(false);
  }

  function removeRing(id: string) {
    if (edit || savingRef.current || unknownMutationOutcome || liveIds.current.size !== 2 || !liveIds.current.delete(id)) return;
    const remaining = Array.from(liveIds.current)[0];
    setItems((previous) => previous.filter((item) => item.id !== id));
    setProgress((previous) => withoutRing(previous, id));
    setReceipts((previous) => withoutRing(previous, id));
    setStepsByRing((previous) => withoutRing(previous, id));
    setActiveId((previous) => previous === id ? remaining : previous);
    setRemoval(undefined);
    mutation.setStatus(undefined);
    setLocalFeedback(undefined);
  }

  function depart(target: LeaveIntent) {
    recovery.suspendAutosave();
    setIntent(undefined);
    const failed = async () => {
      await waitForStudioCart();
      recovery.resumeAutosave();
      mutation.finish();
      setLocalFeedback({ text: "Could not open the destination. Your configuration is still here.", error: true });
    };
    try {
      allowNavigation(() => { void Promise.resolve(target.proceed()).catch(failed); });
      window.clearTimeout(departureTimer.current);
      departureTimer.current = window.setTimeout(() => { void failed(); }, 12_000);
    } catch { void failed(); }
  }

  async function saveDesign(target?: LeaveIntent, button?: HTMLElement) {
    if (!canCommitToCart || !owner || savingRef.current) return;
    setLocalFeedback(undefined);
    setLeaveError(undefined);
    const checkpoint = { current: workspace, persist: recovery.persist };
    if (edit && workspace.editing && workspace.rings[0].kind === "design") {
      const current = workspace.rings[0];
      const receipt = await mutation.saveEdit({ scope: edit.scope, ...workspace.editing }, activeReview, owner, checkpoint);
      if (!receipt) return;
      const configuration = { ...current.configuration, styles: {} };
      setConfirmedEdit({ revision: receipt.revision, configuration });
      recovery.persist(studioConfigurationKey(current.configuration) === studioConfigurationKey(configuration) ? undefined :
        { ...workspace, editing: { draftId: receipt.draftId, revision: receipt.revision } });
      if (target) depart(target);
      return;
    }
    const saved = await mutation.saveRings(reviewItems, owner, checkpoint, () => {
      if (button && cartIconRef.current) flyToStudioCart(button, cartIconRef.current);
    });
    if (saved && target) depart(target);
  }

  async function continueToCheckout() {
    if (!owner || !complete || duplicateCertificate || waitingForDraft || savingRef.current || unknownMutationOutcome) return;
    const href = await mutation.checkout(reviewItems, owner, { current: workspace, persist: recovery.persist });
    if (href) depart({ href, proceed: () => openRoute(href) });
  }

  function saveDraft(target?: LeaveIntent) {
    if (!canSaveLocalDraft || savingRef.current) return;
    mutation.setStatus(undefined);
    if (!recovery.persist(workspace)) {
      const text = "This device could not store the draft. Keep Studio open to retain your work.";
      setLocalFeedback({ text, error: true });
      setLeaveError(text);
    } else if (target) depart(target);
    else setLocalFeedback({ text: "Saved on this device." });
  }

  async function resumeDraft() {
    if (!candidate || !owner || resumeRequest.current) return;
    const controller = new AbortController();
    resumeRequest.current = controller;
    setRecovering(true);
    setResumeError(undefined);
    try {
      const restored = await restoreStudioWorkspace(candidate, owner, AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]),
        presetHandoff ? initialRing : undefined);
      if (controller.signal.aborted) return;
      const approvedEdit = edit && candidate.editing?.revision !== editRevision;
      const savedEdit = approvedEdit && candidate.rings[0].kind === "design" && candidate.rings[0].checkCart &&
        studioConfigurationKey(candidate.rings[0].configuration, true) === studioConfigurationKey(initialStudioConfiguration(initialRing, edit.seed), true);
      liveIds.current = new Set(restored.items.map(({ id }) => id));
      setItems(restored.items);
      setActiveId(restored.active);
      setStepsByRing(Object.fromEntries(candidate.rings.flatMap((ring) => ring.kind === "design" ? [[ring.id, ring.step]] : [])));
      setProgress({});
      setReceipts({});
      mutation.setUncertain(savedEdit ? [] : candidate.rings.flatMap((ring) => ring.kind === "design" && ring.checkCart ? [ring.id] : []));
      setResumedDraft(true);
      recovery.accept();
      setLocalFeedback({ text: savedEdit ? "This design is already saved in cart." : restored.missingCartRing
        ? "Draft resumed. A previously saved ring is no longer in the current cart." : "Draft resumed. Review the current estimate before saving." });
    } catch (cause) {
      if (!controller.signal.aborted) setResumeError(cause instanceof Error ? cause.message : "Could not resume this draft.");
    } finally {
      if (!controller.signal.aborted) setRecovering(false);
      resumeRequest.current = null;
    }
  }
  const resumeAfterEdit = useEffectEvent(() => { void resumeDraft(); });
  useEffect(() => {
    if (!candidate || previousPreset || (!returningFromEdit && !presetHandoff)) return;
    const timer = window.setTimeout(() => resumeAfterEdit(), 0);
    return () => window.clearTimeout(timer);
  }, [candidate, presetHandoff, previousPreset, returningFromEdit]);

  function selectionSummary(configuration?: StudioConfigurationSnapshot) {
    if (!configuration) return "Saved cart design";
    const material = initialRing.variants.find(({ id }) => id === configuration.variantId)?.materialName ?? "Previous metal";
    return [material, configuration.size ? `Size ${configuration.size}` : "Size unselected",
      configuration.stones.length ? `${configuration.stones.length} gemstone selections` : undefined,
      configuration.package && publicRingPackageNames[configuration.package]].filter(Boolean).join(" · ");
  }
  const previousRing = candidate?.rings.find(({ id }) => id === initialId) ?? candidate?.rings[0];
  const handoffIssues = presetHandoff?.issues.filter(({ tool }) => !reviewedHandoffTools.includes(tool)) ?? [];

  const issueStatus = mutation.status?.error ? mutation.status : localFeedback?.error ? localFeedback : undefined;
  const headerStatus = saving ? undefined : localFeedback && !localFeedback.error && recovery.preserved ? localFeedback.text
    : edit && isDirty ? "Unsaved changes" : mutation.status?.error ? undefined : mutation.status?.text;
  const values: Record<PublicRingStudioStep, string> = {
    material: activeProgress?.stockIssue ? "Out of stock" : activeReview.material || "Choose metal",
    gemstone: activeProgress?.stoneIssue ? "Needs review" : activeProgress?.gemstoneCatalog === "loading" ? "Checking options…"
      : activeProgress?.gemstoneCatalog === "unavailable" ? "Options unavailable" : activeProgress?.gemstoneSummary ?? activeReview.gemstone ?? "See saved design",
    size: activeProgress?.adjustmentNote ? `Size ${activeReview.size} · Adjusted` : activeReview.size ? `Size ${activeReview.size}`
      : presetHandoff && !activeProgress?.size ? "Choose size" : "Enter a valid size",
    package: activeReview.packageLabel ?? "Choose a package",
    ready: activeReview.locked ? "Saved in cart" : "Check your design",
  };
  const canManage = !edit && !saving && !unknownMutationOutcome && !waitingForDraft;
  const actionLabel = openingCheckout ? "Checking availability…" : edit ? "Save changes" : "Continue to checkout";
  const actionBlocker = edit || !owner || waitingForDraft ? saveBlockReason : blocker;
  const issue = activeProgress?.configurationIssue;
  const repair = issue ? { label: issue.action, run: () => goTo(issue.step, active.id, true), movesFocus: true }
    : activeProgress?.retryEstimate ? { label: "Retry estimate", run: activeProgress.retryEstimate }
      : activeProgress?.estimateError ? { label: "Review personalization", run: () => goTo("package", active.id, true), movesFocus: true } : undefined;
  function restoreHeaderFocus() {
    const pressed = pickerTriggerRef.current;
    if (pressed?.isConnected) pressed.focus();
    else document.querySelector<HTMLButtonElement>('[data-studio-header] button[aria-pressed="true"]')?.focus();
  }

  return <main className={`studio-interactive flex flex-col bg-ring-background text-ring-primary ${studioViewport}`}>
    <StudioHeader back={{ href: collectionHref, label: backLabel ?? (edit ? "Back to cart" : "Collection") }}
      cart={cartHref} cartRef={cartIconRef} count={cartCount} activeId={active.id} busy={saving} showRings={!edit} managementDisabled={!canManage} feedback={headerStatus}
      save={<StudioSaveMenu edit={Boolean(edit)} busy={saving} blocked={saveBlockReason} clean={cleanEdit}
        draftBlocked={!canSaveLocalDraft} repair={isDirty && !unknownMutationOutcome && !waitingForDraft && !revisionConflict ? repair : undefined}
        saved={allSaved || cleanEdit} keptOnDevice={localFeedback?.text === "Saved on this device." && recovery.preserved}
        onLocal={() => saveDraft()} onCart={() => void saveDesign()} />}
      rings={reviewItems.map(({ id, name, locked, estimate }) => ({
        id, name, saved: locked, status: locked ? "saved in cart" : estimate === undefined ? "in progress" : "estimate ready",
      }))}
      onSelect={(id) => setActiveId(id)}
      onAdd={!edit && items.length === 1 ? () => {
        pickerTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setPickerOpen(true);
      } : undefined}
      onRemove={!edit && items.length === 2 ? (id) => {
        const index = reviewItems.findIndex((review) => review.id === id);
        const ring = reviewItems[index];
        if (!ring || savingRef.current) return;
        pickerTriggerRef.current = document.querySelector('[data-studio-header] [aria-label="Manage rings"]');
        setRemoval({ id, number: index + 1, name: ring.name, saved: ring.locked });
      } : undefined} />
    <div className={`flex-1 ${studioGrid} ${studioWorkspace}`}>
      <StudioNavigation current={current} values={values} locked={activeReview.locked} busy={saving} onSelect={(step) => goTo(step)} />
      <StudioProductStage ringId={active.id} ring={active.ring} saved={Boolean(active.saved)} savedPreview={active.saved?.preview}
        name={activeReview.name} material={activeReview.material} gemstones={activeProgress?.gemstonePreviews} engraving={activeProgress?.engraving} />
      <StudioConfiguration step={current} ringId={active.id} actions={
        <StudioActions step={current} price={activeReview.estimate} total={total} showTotal={current === "ready" && items.length === 2}
          updatingTotal={reviewItems.some(({ estimating }) => estimating)}
          progress={!activeReview.locked ? activeProgress : undefined} busy={saving} blocker={actionBlocker}
          checkCart={unknownMutationOutcome} actionLabel={actionLabel} previous={stepIndex > 0} savingEdit={Boolean(edit) ? saving : undefined}
          quietBlocker={cleanEdit}
          onNext={() => goTo(studioSteps[Math.min(stepIndex + 1, studioSteps.length - 1)].id, active.id, true)}
          onBack={() => goTo(studioSteps[Math.max(stepIndex - 1, 0)].id, active.id, true)}
          onAdd={!edit && !allSaved ? (event) => void saveDesign(undefined, event.currentTarget) : undefined}
          onPrimary={edit ? () => void saveDesign() : continueToCheckout} />
      }>
        {(issueStatus || unknownMutationOutcome) && <StudioMutationNotice text={issueStatus?.text}
          checkCart={unknownMutationOutcome} needsGuestSync={mutation.status?.needsGuestSync}
          reviewCartHref={mutation.status?.reviewCart ? cartHref : undefined} />}
        {mutation.status?.editRingId && <Button type="button" variant="customer-secondary" size="customer" className="mb-3" onClick={() => {
          const id = mutation.status?.editRingId;
          if (id) goTo("material", id, true);
          mutation.setStatus(undefined);
        }}>Change material</Button>}
        {owner && mutation.status?.editDraftIds?.length ? <div className="mb-3 flex flex-wrap gap-2">
          {reviewItems.flatMap(({ receipt }, index) => receipt && mutation.status?.editDraftIds?.includes(receipt.draftId) ? [
            <Button key={receipt.draftId} type="button" variant="customer-secondary" size="customer" onClick={() => {
              const from = studioReturnDestination(pathname + (query ? `?${query}` : ""));
              const href = `/design/edit/${receipt.draftId}?${new URLSearchParams({ scope: owner.accountId ? "account" : "guest", ...(from && { from }) })}`;
              if (!recovery.persist(workspace, true)) {
                mutation.setStatus({ text: "Your configuration couldn’t be kept on this device. Keep this Studio open to retain your selection.",
                  error: true, editDraftIds: mutation.status?.editDraftIds });
                return;
              }
              depart({ href, proceed: () => openRoute(href) });
            }}>Edit {reviewItems.length > 1 ? `Ring ${index + 1}` : "material in Studio"}</Button>,
          ] : [])}
        </div> : null}
        {candidate && <StudioResumeNotice busy={recovering} error={resumeError}
          changedRevision={Boolean(edit && candidate.editing?.revision !== editRevision)}
          comparison={previousPreset ? { current: selectionSummary(initialStudioConfiguration(initialRing)),
            previous: selectionSummary(previousRing?.kind === "design" ? previousRing.configuration : undefined) } : undefined}
          onResume={() => void resumeDraft()} onFresh={() => previousPreset ? recovery.accept() : setConfirmFresh(true)} />}
        {!waitingForDraft && !resumedDraft && !isDirty && presetHandoff?.carried &&
          <p role="status" className="mb-3 text-sm text-shop-muted">Your current selections have been carried over.</p>}
        {!waitingForDraft && handoffIssues.length > 0 && <div role="status" className="mb-3 grid gap-1 border-y border-ring-primary/15 px-3 py-2 text-sm text-shop-muted">
          {handoffIssues.map(({ tool, text }) => <div key={text} className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span>{text}</span>
            <button type="button" className="font-semibold underline underline-offset-4" onClick={() => {
              setReviewedHandoffTools((tools) => [...tools, tool]);
              goTo(tool, initialId, true);
            }}>Review {tool === "package" ? "personalization" : tool === "gemstone" ? "gemstones" : tool}</button>
          </div>)}
        </div>}
        {isDirty && recovery.storageFailed && <p role="status" className="mb-3 text-sm text-shop-muted">
          This device cannot currently store the draft. Keep Studio open to retain your changes.
        </p>}
        {revisionConflict && onReloadSavedDesign && <Button type="button" variant="customer-secondary" size="customer" className="mb-3"
          onClick={() => {
            if (recovery.persist(workspace)) { recovery.suspendAutosave(); onReloadSavedDesign(); }
            else setLocalFeedback({ text: "This device could not store the draft. Keep Studio open to retain your changes.", error: true });
          }}>Reload saved design</Button>}
        {items.map((item) => item.ring && <fieldset key={`${item.id}:${item.freshness ?? "initial"}`}
          disabled={saving || unknownMutationOutcome || waitingForDraft} className="min-w-0">
          <PublicRingEstimate ringId={item.id} ring={item.ring}
            step={active.id === item.id ? current : undefined} saved={Boolean(receipts[item.id])} seed={edit?.seed}
            restored={item.restored} freshness={item.freshness}
            onConfiguration={updateProgress} onChangeMaterial={() => goTo("material")}
            onReviewGemstone={() => goTo("gemstone", active.id, true)} />
        </fieldset>)}
        {current === "ready" && <StudioReview rings={reviewItems} busy={saving || unknownMutationOutcome} onEdit={(id, step) => goTo(step, id, true)} />}
      </StudioConfiguration>
    </div>
    {pickerOpen && !suspended && <PublishedRingPicker chapter={active.ring?.chapter} templateCode={active.ring?.templateCode ?? active.saved?.templateCode} owner={owner ?? undefined}
      excludeDraftId={activeReview.receipt?.draftId}
      onClose={() => setPickerOpen(false)} restoreFocus={restoreHeaderFocus}
      onPick={(ring) => addSecondRing({ ring })} onPickSaved={(saved) => addSecondRing({ saved })} />}
    <StudioRemoveRing target={suspended ? undefined : removal} disabled={!canManage} onConfirm={removeRing} onClose={() => setRemoval(undefined)} restoreFocus={restoreHeaderFocus} />
    <StudioLeaveDialog open={Boolean(intent) && !suspended} mode={unknownMutationOutcome ? "unknown" : edit ? "edit" : saveBlockReason ? "unfinished" : "complete"}
      busy={saving} error={leaveError ?? (mutation.status?.error ? mutation.status.text : undefined)}
      canSave={canCommitToCart || (saving && !unknownMutationOutcome)} canKeepDraft={canSaveLocalDraft} onClose={() => setIntent(undefined)}
      onCart={() => { if (intent) void saveDesign(intent); }}
      onDraft={() => { if (intent) saveDraft(intent); }}
      onDiscard={() => {
        if (!intent || savingRef.current) return;
        if (recovery.discard()) depart(intent);
        else setLeaveError("The saved draft could not be removed on this device.");
      }}
      onCheckCart={() => saveDraft({ href: cartHref, proceed: () => openRoute(cartHref) })}
      restoreFocus={() => { if (leaveFocus.current?.isConnected) leaveFocus.current.focus(); }} />
    <StudioFreshDialog open={confirmFresh && !suspended} uncertain={candidate?.rings.some((ring) => ring.kind === "design" && ring.checkCart)}
      onClose={() => setConfirmFresh(false)} onConfirm={() => {
        if (!recovery.discard()) setResumeError("The saved draft could not be removed on this device.");
        setConfirmFresh(false);
      }} />
  </main>;
}
