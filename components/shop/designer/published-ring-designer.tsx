"use client";

import { distinctCertifiedUnits } from "@/lib/catalog/configuration-validation";

import { useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { CatalogRouteLoading } from "@/components/collection/catalog-route-loading";
import { getCollectionChapterById } from "@/components/collection/collection-data";
import type { CartDesignSeed } from "@/lib/catalog/cart-design";
import { isDigitalSignatureService } from "@/lib/catalog/mf01-configuration";
import type { GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
import { hasStudioChanges, initialRingId as initialId, initialStudioConfiguration, studioConfigurationKey, type StudioConfigurationSnapshot,
  type StudioDraftRing, type StudioDraftWorkspace } from "@/lib/catalog/studio-draft";
import { gemstoneChoices } from "@/lib/catalog/gemstone-selection";
import { publicRingPackageNames, storefrontTemplateCodeSchema } from "@/lib/catalog/public-catalog";
import { presetProductHref, presetStudioHref, type PresetStudioIntent, type PresetStudioTool } from "@/lib/catalog/preset-studio-handoff";
import { signatureDemoHref } from "@/lib/catalog/signature-demo-route";
import { changeAtelierTopic, creativeRequests, creativeTopics, emptyCreative, hasCreativeWork, restoreCreativeByRing,
  type AtelierCreativeState, type AtelierPreferenceKey, type AtelierTopic } from "@/lib/catalog/atelier-creative-state";
import { handoffFieldValue, needsHandoffReview } from "@/lib/catalog/studio-handoff-review";
import { PublicRingEstimate, type PublicRingStudioStep, type StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { SignatureDemoEstimate } from "@/components/collection/product/personalization-section";
import { SignatureAtelier } from "@/components/collection/product/signature-atelier";
import { useSignatureAtelier } from "@/components/collection/product/use-signature-atelier";
import { useSignatureDemo } from "@/components/collection/product/use-signature-demo";
import { demoCatalogReturnPackage, demoMemoryEligible, serviceNames, signatureDemoEstimate } from "@/lib/catalog/signature-demo";
import { studioCartHref, studioReturnDestination, type StudioRing } from "@/lib/catalog/studio-retail";
import { cartDraftReturnDestination } from "@/lib/catalog/order-selection";
import { preloadStudioCart } from "@/lib/catalog/studio-picker-cart";
import { AtelierContext, AtelierNewDesignDialog, AtelierPanel, AtelierShell, type AtelierMode } from "./atelier-shell";
import { AtelierDesignBrief } from "./atelier-creative";
import { AtelierConversation } from "./atelier-conversation";
import { folioPreferences } from "./atelier-guidance";
import { StudioActions, StudioCustomReview, StudioEstimate, StudioReview, type StudioReviewRing } from "./editorial/studio-review";
import { StudioProductStage } from "./editorial/studio-product-stage";
import { StudioNavigation, StudioProgress, type StudioStepStatus } from "./editorial/studio-navigation";
import { StudioPanelRegion, studioSteps } from "./editorial/studio-layout";
import { StudioRemoveRing, type StudioRemoval } from "./editorial/studio-remove-ring";
import { PublishedRingPicker, type StudioSavedRing } from "./published-ring-picker";
import { flyToStudioCart, waitForStudioCart, type StudioCartReceipt } from "./studio-cart-add";
import { StudioFreshDialog, StudioLeaveDialog, StudioMutationNotice, StudioResumeNotice, acknowledgeStudioDraft, type StudioDraftState } from "./editorial/studio-save";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { StudioOwnerContext, useStudioOwner, verifyStudioAccount, type StudioOwner } from "./use-studio-owner";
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
type DesignerProps = { initialRing: StudioRing; originalPreset?: StudioRing; collectionHref: string; handoffNotice?: string; backLabel?: string; photos?: readonly string[];
  signatureDemo?: boolean; demoExitHref?: string;
  presetHandoff?: { scope: string; initialTool: PresetStudioTool; intent?: PresetStudioIntent;
    issues: { tool: PresetStudioTool; text: string }[]; carried?: boolean } };

const creativeIntents = { "text-engraving": "engraving", "stone-placement": "stone" } as const;
const presetChapters = [{ id: "shape", label: "Shape" }, { id: "gemstone", label: "Gemstones" },
  { id: "package", label: "Engraving" }, { id: "ready", label: "Review" }] as const;

const reviewFields = [
  ["Material", "variantId"], ["Gemstones", "stones"], ["Ring size", "size"],
  ["Engraving", "package"], ["Digital Memory", "includeMemory"], ["Care", "includeCare"],
] as const satisfies readonly (readonly [string, keyof StudioConfigurationSnapshot])[];

function catalogChanges(configuration: StudioConfigurationSnapshot, preset: StudioRing) {
  const baseline = initialStudioConfiguration(preset);
  return reviewFields.filter(([, field]) => {
    const reference = field === "includeMemory" ? { ...baseline, package: configuration.package } : baseline;
    return studioConfigurationKey({ ...reference, [field]: configuration[field] }, true) !== studioConfigurationKey(reference, true);
  })
    .map(([label]) => label);
}

export function PublishedRingDesigner(props: DesignerProps) {
  const gatedOwner = useContext(StudioOwnerContext);
  if (props.signatureDemo) return <StudioWorkspace {...props} owner={null} />;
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

export function StudioWorkspace({ initialRing, originalPreset, collectionHref, backLabel, owner, edit, suspended = false, onReloadSavedDesign, handoffNotice, presetHandoff, photos,
  signatureDemo, demoExitHref }: DesignerProps & {
  owner: StudioOwner | null; suspended?: boolean;
  edit?: { scope: "guest" | "account"; seed: CartDesignSeed };
  onReloadSavedDesign?: () => void;
}) {
  const demoEngraving = useSignatureDemo(signatureDemo ? initialRing.templateId : "");
  const [items, setItems] = useState<StudioRingItem[]>([{ id: initialId, ring: initialRing }]);
  const liveIds = useRef(new Set([initialId]));
  const [activeId, setActiveId] = useState(initialId);
  const [stepsByRing, setStepsByRing] = useState((): Record<string, PublicRingStudioStep> =>
    signatureDemo ? { [initialId]: "package" } : presetHandoff ? { [initialId]: presetHandoff.initialTool } : {});
  const [confirmedHandoff, setConfirmedHandoff] = useState<StudioDraftWorkspace["confirmedHandoff"]>();
  const [creativeByRing, setCreativeByRing] = useState((): Record<string, AtelierCreativeState> => {
    const topic = presetHandoff?.intent && creativeIntents[presetHandoff.intent as keyof typeof creativeIntents];
    return edit ? {} : { [initialId]: { ...emptyCreative, topic: topic || "shape" } };
  });
  const [catalogConfirmation, setCatalogConfirmation] = useState<{ proceed: () => void }>();
  const catalogConfirmationTrigger = useRef<HTMLElement>(null);
  const [newWorkspace, setNewWorkspace] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const overviewDestination = useRef<() => void>(undefined);
  const [initialMode] = useState<AtelierMode>(() => {
    if (signatureDemo) return "configure";
    const intent = presetHandoff?.intent;
    return !edit && (presetHandoff || owner?.accountId) && (!intent || intent === "customize" || intent in creativeIntents) ? "customize" : "configure";
  });
  const [mode, setMode] = useState(initialMode);
  const [progress, setProgress] = useState<Record<string, StudioRingProgress>>({});
  const [stonePreview, setStonePreview] = useState<{ id: string; preview: readonly GemstonePreview[] }>();
  const [stonePreviewResults, setStonePreviewResults] = useState<{ preview: readonly GemstonePreview[]; results: readonly GemstonePreviewResult[] }>();
  const onGemstoneDraft = useCallback((id: string, preview?: readonly GemstonePreview[]) => {
    setStonePreview((current) => preview ? { id, preview } : current?.id === id ? undefined : current);
  }, []);
  const onDraftGemstoneResults = useCallback((preview: readonly GemstonePreview[], results: readonly GemstonePreviewResult[]) => {
    setStonePreviewResults({ preview, results });
  }, []);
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
  const [keepsakeOpen, setKeepsakeOpen] = useState(false);
  const resumeRequest = useRef<AbortController | null>(null);
  const departureTimer = useRef<number>(undefined);
  const panelFocusFrame = useRef(0);
  const leaveFocus = useRef<HTMLElement | null>(null);
  const freshFocus = useRef<HTMLElement | null>(null);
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
  useEffect(() => { if (!signatureDemo) router.prefetch("/checkout"); }, [router, signatureDemo]);
  useEffect(() => { if (owner && !edit) void preloadStudioCart().catch(() => undefined); }, [owner, edit]);
  useEffect(() => () => {
    resumeRequest.current?.abort();
    window.clearTimeout(departureTimer.current);
    cancelAnimationFrame(panelFocusFrame.current);
  }, []);

  const active = items.find(({ id }) => id === activeId) ?? items[0];
  const activeProgress = progress[active.id];
  const originalRing = items.find(({ id }) => id === initialId);
  const originalProgress = progress[initialId];
  const handoffConfiguration = originalProgress?.configuration;
  const handoffValid: Record<PresetStudioTool, boolean> = {
    material: Boolean(originalProgress?.materialValid),
    size: Boolean(originalProgress?.sizeValid),
    gemstone: Boolean(originalProgress?.gemstoneOptionsValid),
    package: Boolean(handoffConfiguration?.package && originalRing?.ring?.packages.includes(handoffConfiguration.package)),
  };
  const handoffIssues = originalRing && !receipts[initialId] ? presetHandoff?.issues.filter(({ tool }) =>
    !handoffConfiguration || needsHandoffReview(tool, handoffConfiguration, initialStudioConfiguration(initialRing),
      handoffValid[tool], confirmedHandoff?.[tool])) ?? [] : [];
  const handoffBlocker = handoffIssues[0];
  const reviewItems = items.map((item) => {
    const config = progress[item.id];
    const saved = item.saved;
    const receipt = receipts[item.id] ?? saved;
    return {
      id: item.id,
      name: item.ring?.name ?? saved?.name ?? "",
      material: saved?.material ?? config?.material,
      gemstone: saved?.gemstone ?? (config?.stoneIssue ? `${config.gemstone} · Needs review`
        : config?.gemstoneOptionsValid ? config.gemstone : config ? "Needs review" : undefined),
      size: saved?.size ?? (config?.sizeValid ? config.size : undefined),
      packageLabel: saved?.packageLabel ?? config?.packageLabel,
      engravingSetup: saved ? undefined : config?.engravingSetup,
      memory: saved?.memory ?? config?.memory,
      memoryDraftStatus: saved ? undefined : config?.memoryDraftStatus,
      memoryScope: owner?.accountId && !suspended && item.keepsakeDesignId ? { owner: owner.key, design: item.keepsakeDesignId } : undefined,
      care: saved?.care ?? config?.care,
      estimate: receipt?.price ?? config?.selection?.estimatedPrice,
      breakdown: receipt ? undefined : config?.breakdown,
      estimating: !receipt && config?.estimating,
      issue: saved?.issue ?? (!receipt ? config?.issue : undefined),
      locked: Boolean(receipt),
      selection: config?.selection,
      recheckEstimate: config?.recheckEstimate,
      certificateIds: saved?.certificateIds ?? receipts[item.id]?.certificateIds ?? certificatesFor(config?.selection),
      receipt,
    } satisfies StudioReviewRing & { receipt?: StudioCartReceipt; selection?: StudioRingProgress["selection"];
      recheckEstimate?: StudioRingProgress["recheckEstimate"]; certificateIds: string[] };
  });
  const activeReview = reviewItems.find(({ id }) => id === active.id) ?? reviewItems[0];
  const storedStep = stepsByRing[active.id];
  const current = activeReview.locked ? "ready" : edit ? storedStep ?? "material"
    : storedStep === "gemstone" || storedStep === "package" ? storedStep : "ready";
  const complete = !handoffBlocker && reviewItems.every(({ selection, receipt, issue }) => !issue && (selection || receipt));
  const allSaved = reviewItems.every(({ receipt }) => receipt);
  const certificates = reviewItems.flatMap(({ certificateIds }) => certificateIds);
  const duplicateCertificate = !distinctCertifiedUnits(certificates);
  const total = complete ? reviewItems.reduce((sum, { estimate }) => sum + (estimate ?? 0), 0) : undefined;
  const blocker = handoffBlocker?.text || (duplicateCertificate ? "Choose a different certified gemstone for each position."
    : complete ? undefined
      : activeReview.issue ?? (reviewItems.some(({ estimating }) => estimating) ? "Updating estimate…"
        : items.length === 2 ? "Resolve the configuration issues for both rings to continue." : "Complete this ring’s configuration to continue."));
  const cartHref = (edit && cartDraftReturnDestination(collectionHref)) || studioCartHref(reviewItems.flatMap(({ receipt }) => receipt ? [receipt.draftId] : []),
    studioReturnDestination(pathname + (query ? "?" + query : "")));
  const cartCount = reviewItems.filter(({ receipt }) => receipt).length;
  const editRevision = confirmedEdit?.revision ?? edit?.seed.revision;
  const workspace: StudioDraftWorkspace = {
    templateId: initialRing.templateId,
    mode,
    confirmedHandoff,
    creativeByRing: Object.keys(creativeByRing).length ? creativeByRing : undefined,
    editing: edit && editRevision ? { draftId: edit.seed.draftId, revision: editRevision } : undefined,
    active: active.id,
    rings: items.map((item): StudioDraftRing => {
      const catalog = studioItemCatalog(item);
      const receipt = receipts[item.id] ?? item.saved;
      if (receipt) return { kind: "cart", id: item.id, keepsakeDesignId: item.keepsakeDesignId, ...catalog,
        templateCode: catalog?.templateCode ?? storefrontTemplateCodeSchema.safeParse(item.saved?.templateCode).data, draftId: receipt.draftId };
      const ring = item.ring ?? initialRing;
      return { kind: "design", id: item.id, keepsakeDesignId: item.keepsakeDesignId, templateId: ring.templateId, templateCode: ring.templateCode, chapter: ring.chapter,
        configuration: progress[item.id]?.configuration ?? item.restored ?? initialStudioConfiguration(ring, edit?.seed),
        step: stepsByRing[item.id] ?? "material", checkCart: uncertain.includes(item.id) || undefined };
    }),
  };
  const hasCreative = Object.values(creativeByRing).some(hasCreativeWork);
  const isDirty = hasCreative || hasStudioChanges(workspace, initialRing, edit?.seed, false, confirmedEdit?.configuration);
  const commerceDirty = edit ? hasStudioChanges(workspace, initialRing, edit.seed, true, confirmedEdit?.configuration) : isDirty;
  const hasDraftProgress = Boolean(presetHandoff?.carried || confirmedHandoff || mode !== initialMode ||
    items.some(({ keepsakeDesignId }) => keepsakeDesignId) ||
    Object.entries(stepsByRing).some(([id, step]) => id !== initialId || step !== (presetHandoff?.initialTool ?? "material")));
  const draftDirty = isDirty || hasDraftProgress || unknownMutationOutcome;
  const recovery = useStudioRecovery({ owner, workspace, dirty: draftDirty,
    writing: saving || Boolean(intent) || suspended, handoff: presetHandoff?.scope });
  const candidate = recovery.recovery.record?.workspace;
  const previousPreset = Boolean(presetHandoff && recovery.recovery.previous);
  const waitingForDraft = suspended || recovery.recovery.state === "reading" || Boolean(candidate) || recovering;
  const latestKeepsake = useRef<{ workspace: StudioDraftWorkspace; owner: string; persist: typeof recovery.persist }>(undefined);
  useLayoutEffect(() => {
    latestKeepsake.current = owner?.accountId && !waitingForDraft && !unknownMutationOutcome
      ? { workspace, owner: owner.key, persist: recovery.persist } : undefined;
    return () => { latestKeepsake.current = undefined; };
  });

  function keepsakeTarget(id: string, ownerKey: string, expectedPackage: StudioConfigurationSnapshot["package"]) {
    const latest = latestKeepsake.current;
    if (!latest || latest.owner !== ownerKey || latest.workspace.active !== id || savingRef.current) return;
    const ring = latest.workspace.rings.find((entry) => entry.id === id);
    if (ring?.kind !== "design" || !ring.configuration.includeMemory || !isDigitalSignatureService(expectedPackage) ||
      ring.configuration.package !== expectedPackage) return;
    return { latest, ring };
  }

  function prepareKeepsake(id: string, ownerKey: string, expectedPackage: StudioConfigurationSnapshot["package"]) {
    const target = keepsakeTarget(id, ownerKey, expectedPackage);
    if (!target) return;
    const { latest, ring } = target;
    if (ring.keepsakeDesignId) return ring.keepsakeDesignId;
    const keepsakeDesignId = crypto.randomUUID();
    const next = { ...latest.workspace, rings: latest.workspace.rings.map((entry) => entry.id === id ? { ...entry, keepsakeDesignId } : entry) };
    if (!latest.persist(next, true)) return;
    latest.workspace = next;
    setItems((current) => current.map((entry) => entry.id === id ? { ...entry, keepsakeDesignId } : entry));
    return keepsakeDesignId;
  }
  const cleanEdit = Boolean(edit && !isDirty && !unknownMutationOutcome && !revisionConflict && !waitingForDraft && owner);
  const creativeReviews = reviewItems.flatMap(({ id, name, locked }) => {
    if (locked) return [];
    const state = creativeByRing[id];
    const requests = creativeRequests(state ?? emptyCreative);
    return [{ id, name, ...requests }];
  });
  const needsCustomQuote = creativeReviews.some(({ applied }) => applied.length > 0);
  const purchaseRevision = JSON.stringify([owner?.key, suspended, workspace.editing?.revision, needsCustomQuote,
    workspace.rings.map((ring) => ring.kind === "cart" ? [ring.id, ring.draftId] : [ring.id, studioConfigurationKey(ring.configuration)])]);
  const latestPurchaseRevision = useRef<string>(undefined);
  useLayoutEffect(() => {
    latestPurchaseRevision.current = purchaseRevision;
    return () => { latestPurchaseRevision.current = undefined; };
  }, [purchaseRevision]);
  function purchaseCheckpoint() {
    return { current: workspace, persist: recovery.persist, isCurrent: () => latestPurchaseRevision.current === purchaseRevision };
  }
  const hasPendingRequests = creativeReviews.some(({ pending }) => pending.length > 0);
  const customQuote = needsCustomQuote ? "Quotation submission is currently unavailable. Save your design brief on this device to keep your changes." : undefined;
  const saveBlockReason = !owner ? "Confirm your session to save to cart."
    : waitingForDraft ? "Choose how to continue with your device draft first."
      : unknownMutationOutcome ? "Check your cart before another save."
        : revisionConflict ? "Reload the saved design before another update."
          : customQuote ? customQuote : edit && !commerceDirty ? "There are no cart changes to save."
            : !edit && allSaved ? "All rings in this Studio are saved in cart." : blocker;
  const canSaveLocalDraft = Boolean(owner && !waitingForDraft && !saving && (!allSaved || hasCreative || items.some(({ keepsakeDesignId }) => keepsakeDesignId)));
  const canCommitToCart = !saveBlockReason && !saving;

  const protectWorkspace = !signatureDemo && (saving || unknownMutationOutcome || Boolean(edit && commerceDirty) || (draftDirty && !recovery.preserved));
  function confirmWorkspaceDeparture(next: LeaveIntent) {
    if (!edit && !saving && !unknownMutationOutcome && canSaveLocalDraft && draftDirty && recovery.persist(workspace, true)) {
      depart(next);
      return;
    }
    leaveFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLeaveError(undefined);
    setIntent((previous) => previous ?? next);
  }
  const atelier = useSignatureAtelier((next) => {
    if (protectWorkspace) confirmWorkspaceDeparture(next);
    else void next.proceed();
  });
  const allowNavigation = useDirtyNavigation({
    dirty: !atelier.dirty && protectWorkspace,
    unload: !atelier.dirty && protectWorkspace,
    storefront: true,
    onLeave: confirmWorkspaceDeparture,
  });

  const updateProgress = useCallback((id: string, state: StudioRingProgress) => {
    setProgress((previous) => !liveIds.current.has(id) ? previous : { ...previous, [id]: state });
  }, []);

  function goTo(step: PublicRingStudioStep, id = active.id, focusPanel: boolean | "preserve" = false, afterEditor = false, focusId?: string) {
    const requestedStep = step;
    if (!edit && (step === "material" || step === "size")) step = "ready";
    if (atelier.active && !afterEditor) {
      atelier.request({ type: "leave", proceed: () => goTo(requestedStep, id, focusPanel, true, focusId) });
      return;
    }
    if (savingRef.current || (step !== "ready" && items.some((item) => item.id === id && (item.saved || receipts[id])))) return;
    setActiveId(id);
    setMode("configure");
    setStepsByRing((previous) => ({ ...previous, [id]: step }));
    cancelAnimationFrame(panelFocusFrame.current);
    if (focusPanel) {
      panelFocusFrame.current = requestAnimationFrame(() => {
        const heading = document.getElementById(focusId ?? (requestedStep === "size" ? "studio-field-size" : step === "ready" ? "studio-step-title" : `studio-field-${step}`))
          ?? document.getElementById("studio-step-title");
        const panel = heading?.closest<HTMLElement>("[data-atelier-panel-body]");
        if (focusPanel === "preserve" && panel && panel.scrollHeight > panel.clientHeight) {
          const bounds = heading?.getBoundingClientRect();
          const region = panel.getBoundingClientRect();
          (bounds && bounds.top >= region.top && bounds.bottom <= region.bottom ? heading : panel)?.focus({ preventScroll: true });
        } else {
          heading?.focus({ preventScroll: true });
          heading?.scrollIntoView({ block: "nearest", behavior: "instant" });
        }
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
    if (edit || savingRef.current || unknownMutationOutcome || liveIds.current.size !== 2 || !liveIds.current.delete(id)) return false;
    const remaining = Array.from(liveIds.current)[0];
    setItems((previous) => previous.filter((item) => item.id !== id));
    setProgress((previous) => withoutRing(previous, id));
    setReceipts((previous) => withoutRing(previous, id));
    setStepsByRing((previous) => withoutRing(previous, id));
    setCreativeByRing((previous) => withoutRing(previous, id));
    setActiveId((previous) => previous === id ? remaining : previous);
    setRemoval(undefined);
    mutation.setStatus(undefined);
    setLocalFeedback(undefined);
    return true;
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

  function confirmCatalogAction(proceed: () => void, trigger?: HTMLElement) {
    if (hasPendingRequests && !needsCustomQuote) {
      catalogConfirmationTrigger.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      setCatalogConfirmation({ proceed });
    }
    else proceed();
  }

  async function saveDesign(target?: LeaveIntent, button?: HTMLElement) {
    if (signatureDemo) return;
    if (!canCommitToCart || !owner || savingRef.current) return;
    setLocalFeedback(undefined);
    setLeaveError(undefined);
    const checkpoint = purchaseCheckpoint();
    if (edit && workspace.editing && workspace.rings[0].kind === "design") {
      const current = workspace.rings[0];
      const receipt = await mutation.saveEdit({ scope: edit.scope, ...workspace.editing }, activeReview, owner, checkpoint);
      if (!receipt) return;
      const configuration = { ...current.configuration, styles: {} };
      setConfirmedEdit({ revision: receipt.revision, configuration });
      recovery.persist(!hasDraftProgress && studioConfigurationKey(current.configuration) === studioConfigurationKey(configuration) ? undefined :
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
    if (signatureDemo) return;
    if (!owner || !complete || needsCustomQuote || duplicateCertificate || waitingForDraft || savingRef.current || unknownMutationOutcome) return;
    const href = await mutation.checkout(reviewItems, owner, purchaseCheckpoint());
    if (href) depart({ href, proceed: () => openRoute(href) });
  }

  function saveDraft(target?: LeaveIntent) {
    if (signatureDemo || !canSaveLocalDraft || savingRef.current) return false;
    mutation.setStatus(undefined);
    if (!recovery.persist(workspace, true)) {
      const text = recovery.storageConflict ? "This draft changed in another Studio tab. Keep this workspace open to retain your current edits."
        : "This device could not store the draft. Keep Studio open to retain your work.";
      setLocalFeedback({ text, error: true });
      setLeaveError(text);
      return false;
    } else if (target) depart(target);
    else {
      setLocalFeedback(undefined);
      acknowledgeStudioDraft("preset-studio-device-draft");
    }
    return true;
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
      if (!edit && candidate.mode) setMode(candidate.mode);
      setProgress({});
      setReceipts({});
      setConfirmedHandoff(previousPreset ? undefined : candidate.confirmedHandoff);
      const restoredCreative = restoreCreativeByRing(candidate, initialId);
      setCreativeByRing(Object.fromEntries(Object.entries(restoredCreative).filter(([id]) => restored.items.some((item) => item.id === id))));
      mutation.setUncertain(savedEdit ? [] : candidate.rings.flatMap((ring) => ring.kind === "design" && ring.checkCart ? [ring.id] : []));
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

  const issueStatus = mutation.status?.error ? mutation.status : localFeedback?.error ? localFeedback : undefined;
  const headerStatus = saving ? undefined : localFeedback && !localFeedback.error && recovery.preserved ? localFeedback.text
    : edit && isDirty ? "Cart changes unsaved" : mutation.status?.error ? undefined : mutation.status?.text;
  const canManage = !edit && !saving && !unknownMutationOutcome && !waitingForDraft;
  const actionLabel = openingCheckout ? "Checking availability…" : edit ? "Save changes" : hasPendingRequests ? "Purchase catalog configuration" : "Continue to checkout";
  const actionBlocker = edit || !owner || waitingForDraft ? saveBlockReason : customQuote ?? blocker;
  const issue = activeProgress?.configurationIssue;
  const repair = handoffBlocker ? { run: () => goTo(handoffBlocker.tool, initialId, true) }
    : issue ? { label: issue.action, run: () => goTo(issue.step, active.id, true), movesFocus: true }
    : activeProgress?.retryEstimate ? { label: "Retry estimate", run: activeProgress.retryEstimate }
      : activeProgress?.estimateError ? { label: "Review personalization", run: () => goTo("package", active.id, true), movesFocus: true } : undefined;
  function restoreHeaderFocus() {
    const pressed = pickerTriggerRef.current;
    if (pressed?.isConnected) pressed.focus();
    else document.querySelector<HTMLButtonElement>('[aria-label="Rings in Studio"] button[aria-pressed="true"], [data-atelier-add-ring]')?.focus();
  }

  const contextStatus = signatureDemo ? "Engraving demo" : saving ? mutation.status?.text : recovering ? "Restoring design…"
    : recovery.storageConflict ? "Draft changed in another tab" : recovery.storageFailed ? "Device save unavailable"
      : allSaved ? "Saved in bag" : headerStatus;
  const draftState: StudioDraftState | undefined = signatureDemo || waitingForDraft ? undefined : saving ? "saving"
    : draftDirty && (recovery.storageFailed || recovery.storageConflict) ? "failed"
      : recovery.preserved ? "saved" : draftDirty && !allSaved ? "unsaved" : undefined;
  const showConfigure = mode === "configure" || waitingForDraft || unknownMutationOutcome || revisionConflict;
  const activeStonePreview = showConfigure && current === "gemstone" && stonePreview?.id === active.id ? stonePreview.preview : undefined;
  const handoffNeedsReview = (step: PresetStudioTool) => active.id === initialId && handoffIssues.some(({ tool }) => tool === step);
  const packageCode = activeProgress?.configuration.package;
  const validating = current === "ready";
  const gemstoneIssue = activeProgress?.stoneIssue || (validating || current === "gemstone") &&
    activeProgress?.configurationIssue?.step === "gemstone" && activeProgress.gemstoneCatalog !== "loading";
  const stepStatuses: Record<PublicRingStudioStep, StudioStepStatus> = {
    material: handoffNeedsReview("material") || activeProgress?.stockIssue ? "attention"
      : activeReview.material && (activeReview.locked || activeProgress?.materialValid) ? "completed" : "pending",
    gemstone: handoffNeedsReview("gemstone") || gemstoneIssue ? "attention" : activeReview.locked && activeReview.gemstone ? "completed"
      : !activeProgress?.gemstoneOptionsValid ? "pending" : activeProgress.configuration.stones.length ? "completed" : "optional",
    size: handoffNeedsReview("size") || activeProgress?.sizeUnverified || activeProgress?.configurationIssue?.step === "size" &&
      (validating || Boolean(activeProgress.size.trim())) ? "attention"
      : activeReview.size ? "completed" : "pending",
    package: handoffNeedsReview("package") || activeProgress?.configurationIssue?.step === "package" &&
      (validating || Boolean(packageCode)) ? "attention"
      : packageCode === "NONE" ? "skipped" : (activeReview.locked && activeReview.packageLabel) ||
        (packageCode && active.ring?.packages.includes(packageCode)) ? "completed" : "pending",
    ready: activeReview.locked ? "completed" : validating && !complete && !activeProgress?.estimating &&
      (activeProgress?.issue || duplicateCertificate || handoffBlocker) ? "attention" : "pending",
  };
  function startAnother() {
    if (waitingForDraft || savingRef.current) return false;
    const href = `/design/new/${crypto.randomUUID()}`;
    const target = { href, proceed: () => openRoute(href) };
    if (draftDirty && canSaveLocalDraft) return saveDraft(target);
    if (unknownMutationOutcome || (draftDirty && !allSaved)) return false;
    depart(target);
    return true;
  }
  const creative = creativeByRing[active.id] ?? emptyCreative;
  const activeRequests = creativeRequests(creative);
  const canRefine = Boolean(owner?.accountId && active.ring) && !activeReview.locked && !edit;
  function changeCreative(update: (state: AtelierCreativeState) => AtelierCreativeState) {
    const id = active.id;
    if (!canRefine || savingRef.current || !liveIds.current.has(id)) return;
    setCreativeByRing((previous) => ({ ...previous, [id]: update(previous[id] ?? emptyCreative) }));
  }
  function acceptCreative(state: AtelierCreativeState) {
    if (!canRefine || waitingForDraft || savingRef.current || !liveIds.current.has(active.id)) return false;
    const next = { ...creativeByRing, [active.id]: state };
    if (!recovery.persist({ ...workspace, creativeByRing: next })) return false;
    setCreativeByRing(next);
    return true;
  }
  function openCreative(topic: AtelierTopic) {
    if (!canRefine || topic === "size" || topic === "material") return;
    changeCreative((previous) => changeAtelierTopic(previous, topic));
    setMode("customize");
    requestAnimationFrame(() => {
      const prompt = document.getElementById("atelier-prompt");
      prompt?.focus({ preventScroll: true });
      prompt?.scrollIntoView({ block: "nearest" });
    });
  }
  const creativeRing = active.ring ?? initialRing;
  const creativeConfiguration = activeProgress?.configuration ?? initialStudioConfiguration(creativeRing);
  const reviewChanges = new Map(items.flatMap(({ id, ring }) => {
    const preset = id === initialId ? originalPreset : ring;
    const configuration = progress[id]?.configuration;
    return preset && configuration ? [[id, catalogChanges(configuration, preset)] as const] : [];
  }));
  const creativeVariant = creativeRing.variants.find(({ id }) => id === creativeConfiguration.variantId);
  const workingPreset = {
    templateId: creativeRing.templateId, collection: creativeRing.chapter, variant: creativeConfiguration.variantId || undefined,
    material: creativeVariant?.materialCode, size: creativeConfiguration.size || undefined, stones: creativeConfiguration.stones,
    package: creativeConfiguration.package, memory: creativeConfiguration.includeMemory,
    review: { certificates: creativeConfiguration.review?.certificates, stones: creativeConfiguration.review?.stonesUnverified,
      size: activeProgress?.sizeUnverified ?? creativeRing.initialReview?.sizeUnverified },
  };
  const creativeDestination = presetStudioHref({ ...workingPreset, intent: "customize" });
  const demoProductHref = signatureDemo && creativeRing.chapter
    ? presetProductHref({ ...workingPreset, package: undefined, memory: false }) : demoExitHref;
  const demoPackage = signatureDemo ? demoCatalogReturnPackage(demoEngraving, creativeRing.packages) : undefined;
  const publishedOptionsHref = demoPackage && creativeRing.chapter
    ? presetProductHref({ ...workingPreset, package: demoPackage, memory: demoPackage !== "NONE" && demoEngraving.memory })
    : demoProductHref;
  const appliedHref = !edit && active.id === initialId && items.length === 1 && !waitingForDraft && complete &&
    !needsCustomQuote && activeReview.selection && creativeRing.chapter &&
    studioConfigurationKey(creativeConfiguration, true) !== studioConfigurationKey(initialStudioConfiguration(initialRing), true)
    ? presetProductHref(workingPreset) : undefined;
  const previewEngraving = atelier.active ? atelier.preview : activeProgress?.engraving;
  const briefFields = [
    { label: "Material", value: activeReview.material, edit: !edit || activeReview.locked ? undefined : () => goTo("material", active.id, true) },
    { label: "Ring size", value: activeReview.size, edit: !edit || activeReview.locked ? undefined : () => goTo("size", active.id, true) },
    { label: "Gemstone", value: activeReview.gemstone, edit: activeReview.locked ? undefined : () => goTo("gemstone", active.id, true) },
    { label: "Engraving", value: signatureDemo
      ? demoEngraving.choices.map(({ service }) => serviceNames[service]).join(" · ") || "No engraving"
      : activeReview.packageLabel, edit: activeReview.locked ? undefined : () => goTo("package", active.id, true) },
  ];
  const catalogKnown: AtelierPreferenceKey[] = [];
  if (activeProgress?.materialValid) catalogKnown.push("material");
  if (activeProgress?.sizeValid) catalogKnown.push("size");
  if (activeProgress?.gemstoneOptionsValid && creativeConfiguration.stones.length) catalogKnown.push("stone");
  if (creativeConfiguration.package && creativeConfiguration.package !== "NONE" && creativeRing.packages.includes(creativeConfiguration.package)) {
    catalogKnown.push("engraving");
  }
  if (creativeConfiguration.includeMemory) catalogKnown.push("memory");
  const priceInFolio = !edit && !signatureDemo;
  const stepIndex = studioSteps.findIndex(({ id }) => id === current);
  const nextStep = edit && showConfigure ? studioSteps[stepIndex + 1] : undefined;
  const previousStep = showConfigure && nextStep ? studioSteps[stepIndex - 1] : undefined;
  const actions = <>
    <div className="overflow-hidden rounded-xl border border-ring-primary/12">
      {signatureDemo ? <div className="grid gap-3 p-4">
        <SignatureDemoEstimate total={signatureDemoEstimate(demoEngraving).total} />
        {publishedOptionsHref && <p className="text-xs text-shop-muted">{demoPackage
          ? "The catalog can carry one supported engraving choice. Prepared demo previews stay in this tab."
          : "Demo engravings stay in this tab. Choose a published option in the catalog to get a live estimate."}</p>}
        {publishedOptionsHref && <Button asChild variant="customer-primary" size="customer">
          <StorefrontLink href={signatureDemoHref(publishedOptionsHref, false)} prefetch={false} onClick={(event) => {
            if (!atelier.allowPurchase()) event.preventDefault();
          }}>Return to catalog options</StorefrontLink>
        </Button>}
      </div>
        : <StudioActions showEstimate={!priceInFolio || (showConfigure && current === "ready" && items.length === 2 && !needsCustomQuote)}
        secondaryReview={!showConfigure}
        step={showConfigure ? current : "material"} price={activeReview.estimate} total={total} showTotal={showConfigure && current === "ready" && items.length === 2}
        updatingTotal={reviewItems.some(({ estimating }) => estimating)} customQuote={customQuote}
        pendingNotes={hasPendingRequests} onSaveBrief={needsCustomQuote ? () => { saveDraft(); } : undefined}
        saveBriefDisabled={!canSaveLocalDraft}
        progress={!activeReview.locked ? activeProgress : undefined} busy={saving} blocker={actionBlocker}
        checkCart={unknownMutationOutcome} actionLabel={actionLabel} edit={Boolean(edit)} quietBlocker={cleanEdit}
        onContinue={() => goTo(nextStep?.id ?? "ready", active.id, "preserve")}
        onBack={previousStep ? () => goTo(previousStep.id, active.id, "preserve") : undefined}
        continueLabel={nextStep && nextStep.id !== "ready" ? `Continue to ${nextStep.id === "gemstone" ? "gemstones" : nextStep.label.toLowerCase()}` : undefined}
        navigationDisabled={waitingForDraft || unknownMutationOutcome || revisionConflict} onRepair={repair?.run} repairLabel={repair?.label}
        onAdd={!edit && !allSaved ? (event) => {
          if (!atelier.allowPurchase()) return;
          const button = event.currentTarget;
          confirmCatalogAction(() => void saveDesign(undefined, button), button);
        } : undefined}
        onPrimary={() => {
          if (!atelier.allowPurchase()) return;
          if (edit) void saveDesign();
          else confirmCatalogAction(() => void continueToCheckout(), document.activeElement instanceof HTMLElement ? document.activeElement : undefined);
        }} />}
    </div>
    {appliedHref && <Button type="button" variant="customer-tertiary" size="customer" disabled={saving}
      onClick={() => saveDraft({ href: appliedHref, proceed: () => openRoute(appliedHref) })}>Return with catalog selections</Button>}
  </>;
  const panelScrollScope = owner ? JSON.stringify([owner.key, initialRing.templateId, workspace.editing?.draftId ?? presetHandoff?.scope]) : undefined;
  return <AtelierShell chapters={!edit} origin={edit ? undefined : "PRESET_REFINEMENT"}
    designStep={showConfigure || activeReview.locked ? current : "shape"} back={{
    href: signatureDemo && demoProductHref ? signatureDemoHref(demoProductHref) : collectionHref,
    label: backLabel ?? (edit ? "Back to cart" : "Collection"),
  }}
    cart={signatureDemo ? undefined : cartHref} cartRef={cartIconRef} count={cartCount}
    ruler={!edit ? <StudioProgress chapters steps={presetChapters} current={showConfigure || activeReview.locked
      ? current === "gemstone" || current === "package" ? current : "ready"
      : creative.topic === "stone" ? "gemstone" : creative.topic === "engraving" ? "package" : "shape"}
      values={{ shape: activeRequests.applied.some(({ topic }) => topic === "shape") ? "Refinement brief" : "Original preset",
        gemstone: gemstoneIssue ? "Review selection" : activeReview.gemstone, package: activeReview.packageLabel,
        ready: activeReview.locked ? "Saved in bag" : complete ? "Ready to review" : "" }}
      disabled={(chapter) => saving || waitingForDraft || unknownMutationOutcome || revisionConflict || activeReview.locked && chapter !== "ready"}
      onSelect={(chapter) => {
        if (chapter !== "shape") { goTo(chapter); return; }
        const open = () => { if (canRefine) openCreative("shape"); else setMode("customize"); };
        if (atelier.active) atelier.request({ type: "leave", proceed: open }); else open();
      }} /> : <StudioNavigation current={showConfigure ? current : undefined} locked={activeReview.locked}
      busy={saving || waitingForDraft || unknownMutationOutcome || revisionConflict}
      statuses={stepStatuses} values={{ material: activeReview.material, gemstone: activeReview.gemstone,
        size: activeReview.size, package: activeReview.packageLabel, ready: activeReview.locked ? "Saved in bag" : undefined }}
      onSelect={(step) => goTo(step)} />}
    stage={<>
      <StudioProductStage atelier ringId={active.id} ring={active.ring} saved={Boolean(active.saved)} savedPreview={active.saved?.preview}
        productHref={active.id === initialId && presetHandoff ? collectionHref : undefined}
        fitting={Boolean(activeProgress?.materialValid && (active.id !== initialId || !handoffIssues.some(({ tool }) => tool === "material")) &&
          (!activeProgress.configuration.stones.length || (activeProgress.gemstoneCatalog === "ready" && !activeProgress.stoneIssue)))}
        name={activeReview.name} material={activeReview.material} gemstones={activeStonePreview ?? activeProgress?.gemstonePreviews} engraving={previewEngraving}
        pauseRotation={atelier.active || keepsakeOpen || Boolean(activeStonePreview)} engravingEditing={atelier.active}
        gemstoneEditing={Boolean(activeStonePreview)} onDraftGemstoneResults={onDraftGemstoneResults} engravingFocus={atelier.active ? atelier.focus : undefined}
        clearMissingArtwork engravingLabel={previewEngraving?.status === "ready"
          ? `Sample engraving · ${previewEngraving.artwork.name}` : "Sample engraving"} />
      {!edit && <div data-chapter-folio>
        {priceInFolio && <StudioEstimate price={activeReview.estimate} progress={activeProgress} customQuote={customQuote} />}
        <div data-chapter-actions>
          <Button type="button" variant="sculptural-utility" size="customer" onClick={() => setOverviewOpen(true)}>Design overview</Button>
          {(!showConfigure || current !== "ready") && <Button type="button" variant="sculptural-studio" size="customer"
            disabled={saving || waitingForDraft || unknownMutationOutcome || revisionConflict} onClick={() => goTo("ready", active.id, true)}>Review design</Button>}
        </div>
      </div>}
    </>}
    header={{ status: contextStatus, draftState, onSave: signatureDemo || atelier.active ? undefined : () => saveDraft(),
      onNew: edit || signatureDemo || atelier.active ? undefined : () => draftDirty && canSaveLocalDraft ? setNewWorkspace(true) : startAnother(),
      busy: saving || waitingForDraft || unknownMutationOutcome || (draftDirty && !canSaveLocalDraft), saveDisabled: !canSaveLocalDraft || !draftDirty }}
    context={<AtelierContext name={activeReview.name}
      tools={!edit && <div data-inherited-specifications>
        {activeReview.material && <span>{activeReview.material}</span>}
        {activeReview.size ? <span>Size {activeReview.size}</span> : !activeReview.locked && <button type="button"
          className="min-h-9 font-semibold underline underline-offset-4" onClick={() => goTo("size", active.id, true)}>Choose ring size</button>}
      </div>}
      collection={active.ring?.chapter ? getCollectionChapterById(active.ring.chapter)?.title : undefined}
      source={edit ? "Editing a bag item" : "Preset Design"}
      status={contextStatus} activeId={active.id} disabled={saving || !canManage}
      rings={reviewItems.map(({ id, name, locked, issue }) => ({
        id, name, saved: locked, status: locked ? "saved in bag" : issue ? "needs review" : "in progress",
      }))}
      onSwitch={(id) => {
        if (id === active.id) return;
        if (atelier.active) atelier.request({ type: "leave", proceed: () => setActiveId(id) });
        else setActiveId(id);
      }}
      onAdd={!atelier.active && !signatureDemo && !edit && items.length === 1 ? () => {
        pickerTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setPickerOpen(true);
      } : undefined}
      onRemove={!atelier.active && !edit && items.length === 2 ? (id) => {
        const index = reviewItems.findIndex((review) => review.id === id);
        const ring = reviewItems[index];
        if (!ring || savingRef.current) return;
        pickerTriggerRef.current = document.querySelector('[aria-label="Manage rings"]');
        setRemoval({ id, number: index + 1, name: ring.name, saved: ring.locked,
          hasCreativeBrief: hasCreativeWork(creativeByRing[id]) });
      } : undefined} />}
    overlays={<>
    <AtelierNewDesignDialog open={newWorkspace} onClose={() => setNewWorkspace(false)} onContinue={startAnother} />
    {pickerOpen && !suspended && <PublishedRingPicker chapter={active.ring?.chapter} templateCode={active.ring?.templateCode ?? active.saved?.templateCode} owner={owner ?? undefined}
      excludeDraftId={activeReview.receipt?.draftId}
      onClose={() => setPickerOpen(false)} restoreFocus={restoreHeaderFocus}
      onPick={(ring) => addSecondRing({ ring })} onPickSaved={(saved) => addSecondRing({ saved })} />}
    <StudioRemoveRing target={suspended ? undefined : removal} disabled={!canManage} onConfirm={removeRing} onClose={() => setRemoval(undefined)} restoreFocus={restoreHeaderFocus} />
    <OperationalDialog atelierMotion open={Boolean(catalogConfirmation)} onOpenChange={(open) => { if (!open) setCatalogConfirmation(undefined); }}
      title="Continue with the catalog ring?" description="Your design notes stay in the device draft. This purchase uses the configuration shown in Review."
      onCloseAutoFocus={(event) => { event.preventDefault(); catalogConfirmationTrigger.current?.focus(); }}
      actions={<>
        <Button type="button" variant="customer-primary" size="customer" onClick={() => {
          const proceed = catalogConfirmation?.proceed;
          setCatalogConfirmation(undefined);
          proceed?.();
        }}>Continue with catalog design</Button>
        <Button type="button" variant="customer-tertiary" size="customer" onClick={() => setCatalogConfirmation(undefined)}>Keep reviewing</Button>
      </>} />
    <StudioLeaveDialog open={Boolean(intent) && !suspended && !catalogConfirmation} mode={unknownMutationOutcome ? "unknown" : edit ? "edit" : saveBlockReason ? "unfinished" : "complete"}
      busy={saving} error={leaveError ?? (mutation.status?.error ? mutation.status.text : undefined)}
      canSave={canCommitToCart || (saving && !unknownMutationOutcome)} canKeepDraft={canSaveLocalDraft} onClose={() => setIntent(undefined)}
      onCart={() => { if (intent) confirmCatalogAction(() => void saveDesign(intent)); }}
      onDraft={() => { if (intent) saveDraft(intent); }}
      onDiscard={() => {
        if (!intent || savingRef.current || unknownMutationOutcome) return;
        depart(intent);
      }}
      cartHref={cartHref} onCheckCart={() => saveDraft({ href: cartHref, proceed: () => openRoute(cartHref) })}
      restoreFocus={() => { if (leaveFocus.current?.isConnected) leaveFocus.current.focus(); }} />
    <StudioFreshDialog open={confirmFresh && !suspended} uncertain={candidate?.rings.some((ring) => ring.kind === "design" && ring.checkCart)}
      onClose={() => setConfirmFresh(false)} restoreFocus={() => {
        if (freshFocus.current?.isConnected) freshFocus.current.focus({ preventScroll: true });
        else restoreHeaderFocus();
      }}
      onConfirm={() => !candidate?.rings.some((ring) => ring.kind === "design" && ring.checkCart) && recovery.discard()} />
    </>}>
    <OperationalDialog atelierMotion open={overviewOpen} onOpenChange={setOverviewOpen} title="Design overview"
      description={activeReview.name} onCloseAutoFocus={(event) => {
        const proceed = overviewDestination.current;
        if (!proceed) return;
        overviewDestination.current = undefined;
        event.preventDefault();
        proceed();
      }}>
      <StudioReview rings={[signatureDemo ? { ...activeReview,
        packageLabel: briefFields.find(({ label }) => label === "Engraving")?.value,
        engravingSetup: undefined,
        memory: demoMemoryEligible(demoEngraving.choices) && demoEngraving.memory ? "Included in demo" : "Declined",
      } : needsCustomQuote ? { ...activeReview, breakdown: undefined } : activeReview]}
        busy={saving || waitingForDraft || unknownMutationOutcome || revisionConflict} readOnlySpecifications
        changes={!signatureDemo && !needsCustomQuote ? reviewChanges : undefined}
        overview={{
          original: creativeRing.name,
          shape: "Original preset shape",
          onShape: () => {
            overviewDestination.current = () => {
              const open = () => { if (canRefine) openCreative("shape"); else setMode("customize"); };
              if (atelier.active) atelier.request({ type: "leave", proceed: open }); else open();
            };
            setOverviewOpen(false);
          },
          onMaterial: signatureDemo ? undefined : () => {
            const href = appliedHref ?? (creativeRing.chapter ? presetProductHref(workingPreset) : collectionHref);
            overviewDestination.current = () => {
              const target = { href, proceed: () => openRoute(href) };
              const proceed = () => { if (protectWorkspace) confirmWorkspaceDeparture(target); else depart(target); };
              if (atelier.active) atelier.request({ type: "leave", proceed }); else proceed();
            };
            setOverviewOpen(false);
          },
          onMemory: () => {
            overviewDestination.current = () => goTo("package", active.id, true, false, "studio-memory-invitation");
            setOverviewOpen(false);
          },
        }}
        onEdit={(id, step) => {
          overviewDestination.current = () => goTo(step, id, true);
          setOverviewOpen(false);
        }} />
      {priceInFolio && <div className="mt-3"><StudioEstimate price={activeReview.estimate} progress={activeProgress} customQuote={customQuote} /></div>}
      {actionBlocker && actionBlocker !== activeReview.issue && actionBlocker !== customQuote &&
        <p className="mt-2 text-sm text-shop-muted">{actionBlocker}</p>}
    </OperationalDialog>
    <StudioPanelRegion scrollScope={panelScrollScope}
      stepKey={`${active.id}:${showConfigure ? current : "customize"}`} scrollRevision={workspace.editing?.revision} restoring={waitingForDraft}
      actions={edit || signatureDemo || showConfigure && current === "ready" ? actions : null}
      editor={<SignatureAtelier atelier={atelier} studioScroll={{ scope: panelScrollScope && `${panelScrollScope}:signature`,
        ring: active.id, revision: workspace.editing?.revision }} />} editing={atelier.active}>
      {!edit && (owner?.accountId
        ? <AtelierConversation key={active.id} owner={owner.key} hidden={showConfigure} creative={creative} onChange={changeCreative} onAccept={acceptCreative}
          disabled={!canRefine || saving} known={catalogKnown} reference={{ name: activeReview.name, photos: active.ring?.templateId === initialRing.templateId ? photos : undefined,
            templateId: active.ring?.templateId, revision: studioConfigurationKey(creativeConfiguration),
            sizeRange: creativeVariant ? [creativeVariant.minSize, creativeVariant.maxSize] : undefined }}
          lockPresetSpecifications presetShape={creative.topic === undefined || creative.topic === "shape"}
          onCatalogStones={() => goTo("gemstone", active.id, true)} onCatalogEngraving={() => goTo("package", active.id, true)}
          onNewDesign={() => draftDirty && canSaveLocalDraft ? setNewWorkspace(true) : startAnother()} />
        : <AtelierPanel title="Sign in to refine this ring" headingId="atelier-creative-title" hidden={showConfigure}>
          <p className="mb-3 text-sm text-(--luminous-muted)">Keep your current ring selection when you enter the creative workspace.</p>
          <Button asChild variant="customer-primary" size="customer">
            <StorefrontLink href={creativeDestination} prefetch={false}>Sign in</StorefrontLink>
          </Button>
        </AtelierPanel>)}
      {!showConfigure && handoffBlocker && <p role="status" className="rounded-lg border border-ring-primary/12 bg-white px-4 py-2 text-sm">
        {handoffBlocker.text} <button type="button" className="min-h-11 font-bold underline" onClick={() => goTo(handoffBlocker.tool, initialId, true)}>Review selection</button>
      </p>}
      {!showConfigure && !handoffBlocker && issue && <div className="flex flex-wrap items-baseline gap-x-3 border-t border-ring-primary/12 px-4 text-sm text-(--luminous-muted)">
        <p>{issue.message}</p>
        <button type="button" className="min-h-11 font-semibold text-(--luminous-ocean) underline underline-offset-4"
          onClick={() => goTo(issue.step, active.id, true)}>{issue.action}</button>
      </div>}
      <AtelierPanel title={current === "ready" && needsCustomQuote ? "Review custom brief"
        : (!edit && current === "package" ? "Engraving" : studioSteps.find(({ id }) => id === current)?.label) ?? "Review your ring"} editorial quietHeading={current === "size"} hidden={!showConfigure}>
        {edit && current === "ready" && !activeReview.locked && <Button type="button" variant="customer-tertiary" size="customer" className="mb-2"
          onClick={() => goTo("material", active.id, true)}>Back to configuration</Button>}
        {(issueStatus || unknownMutationOutcome) && <StudioMutationNotice text={issueStatus?.text}
          checkCart={unknownMutationOutcome} needsGuestSync={mutation.status?.needsGuestSync}
          reviewCartHref={mutation.status?.reviewCart ? cartHref : undefined} />}
        {edit && mutation.status?.editRingId && <Button type="button" variant="customer-secondary" size="customer" className="mb-3" onClick={() => {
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
          onResume={() => void resumeDraft()} onFresh={() => {
            if (previousPreset) recovery.accept();
            else {
              freshFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              setConfirmFresh(true);
            }
          }} />}
        {!waitingForDraft && handoffIssues.length > 0 && <div aria-label="Selections to review" className="mb-3 grid gap-2 rounded-lg bg-(--luminous-porcelain) px-3 py-2 text-sm text-shop-muted">
          {handoffIssues.map(({ tool, text }) => <div key={text} className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span>{text}</span>
            {!edit && tool === "material" ? <StorefrontLink href={collectionHref} className="min-h-11 font-semibold underline underline-offset-4">Review metal on Product Detail</StorefrontLink>
              : (current !== tool && (edit || tool !== "size" || current !== "ready")) || active.id !== initialId ? <button type="button" className="min-h-11 font-semibold underline underline-offset-4"
              onClick={() => goTo(tool, initialId, true)}>Review {tool === "package" ? "personalization" : tool === "gemstone" ? "gemstones" : tool}</button>
              : handoffConfiguration && handoffValid[tool] && <Button type="button" variant="customer-secondary" size="customer"
                onClick={() => setConfirmedHandoff((confirmed) => ({ ...confirmed, [tool]: handoffFieldValue(tool, handoffConfiguration) }))}>
                Confirm {tool === "package" ? "personalization" : tool === "gemstone" ? "gemstone selection" : tool === "size" ? "ring size" : "material"}
              </Button>}
          </div>)}
        </div>}
        {(recovery.storageConflict || recovery.recovery.unusable || draftDirty && recovery.storageFailed) &&
          <p role="status" className="mb-3 text-sm text-shop-muted">
            {recovery.storageConflict ? "This draft changed in another Studio tab. Keep this workspace open to retain your edits, or open Studio again to review the saved version."
              : recovery.recovery.unusable ? "An older device draft is unavailable. You can continue with the current design."
              : "This device cannot currently store the draft. Keep Studio open to retain your changes."}
          </p>}
        {revisionConflict && onReloadSavedDesign && <Button type="button" variant="customer-secondary" size="customer" className="mb-3"
          onClick={() => {
            if (recovery.persist(workspace)) { recovery.suspendAutosave(); onReloadSavedDesign(); }
            else setLocalFeedback({ text: "This device could not store the draft. Keep Studio open to retain your changes.", error: true });
          }}>Reload saved design</Button>}
        {items.map((item) => item.ring && <fieldset key={`${item.id}:${item.freshness ?? "initial"}`} hidden={active.id !== item.id}
          disabled={saving || unknownMutationOutcome || waitingForDraft} className="min-w-0">
          <PublicRingEstimate ringId={item.id} ring={item.ring} previewAccountId={!suspended ? owner?.accountId : undefined}
            atelier={atelier}
            keepsake={owner?.accountId && !suspended && !signatureDemo && active.id === item.id && !receipts[item.id] ? {
              owner: owner.key, design: item.keepsakeDesignId, onOpenChange: setKeepsakeOpen,
              verify: async (signal) => {
                await verifyStudioAccount(owner, signal);
                signal.throwIfAborted();
                const target = keepsakeTarget(item.id, owner.key, progress[item.id]?.configuration.package);
                if (!item.keepsakeDesignId || target?.ring.keepsakeDesignId !== item.keepsakeDesignId) throw new Error("Keepsake ring changed");
              },
              ensureDesign: async (signal) => {
                await verifyStudioAccount(owner, signal);
                signal.throwIfAborted();
                return prepareKeepsake(item.id, owner.key, progress[item.id]?.configuration.package);
              },
            } : undefined}
            signatureDemo={signatureDemo} demoExitHref={publishedOptionsHref ? signatureDemoHref(publishedOptionsHref, false) : undefined}
            shareSignaturePreview={Boolean(presetHandoff && item.id === initialId && !edit && !item.restored)}
            lockedPreset={!edit} productHref={collectionHref}
            step={active.id === item.id && (edit || showConfigure) ? current : undefined} saved={Boolean(receipts[item.id])} seed={edit?.seed}
            onGemstoneDraft={onGemstoneDraft} gemstoneDraftResults={active.id === item.id ? stonePreviewResults : undefined}
            restored={item.restored} freshness={item.freshness}
            onConfiguration={updateProgress} onChangeMaterial={() => goTo("material", active.id, true)}
            onReviewGemstone={() => goTo("gemstone", active.id, true)} onCustomize={canRefine ? openCreative : undefined} />
        </fieldset>)}
        {current === "ready" && <>
          {needsCustomQuote && <StudioCustomReview rings={creativeReviews} onEdit={(id) => { setActiveId(id); setMode("customize"); }} />}
          {!edit && !signatureDemo && !needsCustomQuote && hasPendingRequests && <p className="mb-3 text-sm text-shop-muted">
            Unapplied ideas stay in your Studio draft. Checkout uses the catalog configuration below.
          </p>}
          <StudioReview rings={needsCustomQuote ? reviewItems.map((ring) => ({ ...ring, estimate: undefined, breakdown: undefined })) : reviewItems}
            busy={saving || unknownMutationOutcome} readOnlySpecifications={!edit}
            changes={!edit && !signatureDemo ? reviewChanges : undefined} onEdit={(id, step) => goTo(step, id, true)} />
        </>}
      </AtelierPanel>
      {(edit ? current !== "ready" || hasCreativeWork(creative) : hasCreativeWork(creative) && !showConfigure) && <AtelierDesignBrief
        summary={activeRequests.applied.length ? "Catalog selections and custom requests" : "Catalog selections and design preferences"}
        fields={[
          { label: "Design", value: activeReview.name, source: "Original preset" },
          ...briefFields.map((field) => ({ ...field, source: field.value ? "Catalog selection" : "Open decision" })),
          ...(activeReview.memory ? [{ label: "Digital Memory", value: activeReview.memory }] : []),
          ...(activeReview.care ? [{ label: "Care", value: activeReview.care }] : []),
          ...folioPreferences(creative).map((field) => ({ ...field, label: `${field.label} (brief)` })),
          ...activeRequests.applied.map((message, index) => ({ label: `${message.topic ? creativeTopics[message.topic] : "Request"} ${index + 1}`, value: message.text, source: "Custom request · quotation required" })),
          ...activeRequests.pending.map((message, index) => ({ label: `Idea ${index + 1}`, value: message.text, source: "Awaiting your decision" })),
        ]} />}
    </StudioPanelRegion>
  </AtelierShell>;
}
