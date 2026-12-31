"use client";

import { myDesignsPath, myDesignsHref } from "@/lib/my-designs-location";
import { StudioActionButton, StudioActionRow } from "./editorial/studio-action-row";
import { distinctCertifiedUnits, presetStoneOption } from "@/lib/catalog/configuration-validation";

import { useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { accountSignInHref } from "@/lib/account-destination";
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
import { studioGemstonePositions } from "@/lib/catalog/studio-gemstones";
import { publicRingPackageNames, storefrontTemplateCodeSchema } from "@/lib/catalog/public-catalog";
import { presetProductHref, presetStudioHref, presetStudioSignInLimit, type PresetStudioTool } from "@/lib/catalog/preset-studio-handoff";
import { storePresetStudioSignIn } from "@/lib/catalog/preset-studio-session";
import { signatureDemoHref } from "@/lib/catalog/signature-demo-route";
import { changeAtelierTopic, presetDesignRequests, creativeTopics, emptyCreative, hasCreativeWork, recordAtelierMessage, restoreCreativeByRing, setAtelierRequestApplied, atelierMessageLimit, retainPresetRequests, revisePresetRequest,
  type AtelierCreativeState, type AtelierPreferenceKey } from "@/lib/catalog/atelier-creative-state";
import { handoffFieldValue, needsHandoffReview } from "@/lib/catalog/studio-handoff-review";
import { PublicRingEstimate, type PublicRingStudioStep, type StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { SignatureDemoEstimate } from "@/components/collection/product/personalization-section";
import { SignatureAtelier } from "@/components/collection/product/signature-atelier";
import { useSignatureAtelier } from "@/components/collection/product/use-signature-atelier";
import { useSignatureDemo } from "@/components/collection/product/use-signature-demo";
import { demoCatalogReturnPackage, demoMemoryEligible, serviceNames, signatureDemoEstimate } from "@/lib/catalog/signature-demo";
import { studioCartHref, studioReturnDestination, type StudioRing } from "@/lib/catalog/studio-retail";
import { cartDraftReturnDestination } from "@/lib/catalog/order-selection";
import { AtelierContext, AtelierNewDesignDialog, AtelierPanel, AtelierShell, type AtelierMode } from "./atelier-shell";
import { AtelierDesignBrief, LockedPresetReference } from "./atelier-creative";
import { customerToast } from "@/lib/ui/customer-toast";
import { AtelierConversation } from "./atelier-conversation";
import { folioPreferences } from "./atelier-guidance";
import { StudioActions, StudioCustomReview, StudioEstimate, StudioReview, type StudioQuoteRequest, type StudioReviewRing } from "./editorial/studio-review";
import { StudioProductStage } from "./editorial/studio-product-stage";
import { StudioNavigation, StudioProgress, type StudioStepStatus } from "./editorial/studio-navigation";
import { StudioPanelRegion, studioSteps } from "./editorial/studio-layout";
import { useStudioPendingEdit, type PendingSurfaceEdit } from "./editorial/studio-pending-edit";
import { originalStudioSteps as presetChapters } from "@/lib/catalog/original-shape-session";
import { newOriginalDesignPath } from "@/components/ui/design-from-scratch-link";
import { StudioRemoveRing, type StudioRemoval } from "./editorial/studio-remove-ring";
import { flyToStudioCart, waitForStudioCart, type StudioCartReceipt } from "./studio-cart-add";
import { StudioFreshDialog, StudioLeaveDialog, StudioMutationNotice, StudioResumeNotice, acknowledgeStudioDraft, type StudioDraftState } from "./editorial/studio-save";
import { Button } from "@/components/ui/button";
import { OperationalDialog, StandardConfirmation } from "@/components/ui/folio-dialogs";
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
  signatureDemo?: boolean; demoExitHref?: string; savedDesign?: string; startFresh?: boolean;
  quoteForWorkspace?: (workspace: StudioDraftWorkspace, openTracking: (href: string) => void) => StudioQuoteRequest | undefined;
  presetHandoff?: { scope: string; initialChapter: PresetChapter; openShapeDialogue?: boolean;
    issues: { tool: PresetStudioTool; text: string }[]; carried?: boolean } };

type PresetChapter = typeof presetChapters[number]["id"];
const chapterHeading = {
  material: "Choose your metal.", gemstone: "Set your gemstones.",
  size: "Find your perfect fit.", package: "Make it personal.", ready: "Your design folio.",
};

const customChapters = {
  material: { topic: "material", label: "a metal or metal combination outside this preset" },
  gemstone: { topic: "stone", label: "a stone or placement outside the listed options" },
  size: { topic: "size", label: "a size outside the listed range" },
  package: { topic: "engraving", label: "an engraving area outside the listed options" },
} as const;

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
  signatureDemo, demoExitHref, savedDesign, startFresh, quoteForWorkspace }: DesignerProps & {
  owner: StudioOwner | null; suspended?: boolean;
  edit?: { scope: "guest" | "account"; seed: CartDesignSeed };
  onReloadSavedDesign?: () => void;
}) {
  const demoEngraving = useSignatureDemo(signatureDemo ? initialRing.templateId : "");
  const [items, setItems] = useState<StudioRingItem[]>([{ id: initialId, ring: initialRing }]);
  const liveIds = useRef(new Set([initialId]));
  const [activeId, setActiveId] = useState(initialId);
  const initialChapter = signatureDemo ? "package" : edit ? "material" : presetHandoff?.initialChapter ?? "shape";
  const [stepsByRing, setStepsByRing] = useState<Record<string, PresetChapter>>(() => ({ [initialId]: initialChapter }));
  const [savedTitle, setSavedTitle] = useState<string>();
  const [confirmedHandoff, setConfirmedHandoff] = useState<StudioDraftWorkspace["confirmedHandoff"]>();
  const [creativeByRing, setCreativeByRing] = useState<Record<string, AtelierCreativeState>>({});
  const [catalogConfirmation, setCatalogConfirmation] = useState<{ proceed: () => void }>();
  const catalogConfirmationTrigger = useRef<HTMLElement>(null);
  const [newWorkspace, setNewWorkspace] = useState<"original" | "preset">();
  const [shapeDialogue, setShapeDialogue] = useState<string | undefined>(() =>
    owner?.accountId && presetHandoff?.openShapeDialogue ? initialId : undefined);
  const { pending: pendingEdit, request: guardEdit, register, editRef, dialog: pendingEditDialog } = useStudioPendingEdit();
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
  const [removal, setRemoval] = useState<StudioRemoval>();
  const [localFeedback, setLocalFeedback] = useState<{ text: string; error?: boolean } | undefined>(
    handoffNotice ? { text: handoffNotice, error: true } : undefined,
  );
  useEffect(() => {
    if (!localFeedback || localFeedback.error) return;
    const timer = window.setTimeout(() => setLocalFeedback(current => current === localFeedback ? undefined : current), 3200);
    return () => window.clearTimeout(timer);
  }, [localFeedback]);
  const [intent, setIntent] = useState<LeaveIntent>();
  const [leaveError, setLeaveError] = useState<string>();
  const openedSavedDesign = useRef(false);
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
  const ringActionsTrigger = useRef<HTMLElement | null>(null);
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
      packageLabel: saved?.packageLabel ?? (config?.configuration.textEngraving
        ? [config.configuration.package !== "NONE" && config.packageLabel, "Text engraving · Atelier review"].filter(Boolean).join(" · ")
        : config?.packageLabel),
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
  const chapter = activeReview.locked ? "ready" : storedStep ?? initialChapter;
  const current: PublicRingStudioStep = chapter === "shape" ? "ready" : chapter;
  const editingShape = chapter === "shape" && shapeDialogue === active.id;
  const mode: AtelierMode = chapter === "shape" ? "customize" : "configure";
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
  const editRevision = confirmedEdit?.revision ?? edit?.seed.revision;
  const workspace: StudioDraftWorkspace = {
    templateId: initialRing.templateId,
    title: savedTitle ?? (initialRing.name.trim().slice(0, 160) || undefined),
    mode,
    confirmedHandoff,
    creativeByRing: Object.keys(creativeByRing).length ? creativeByRing : undefined,
    editing: edit && editRevision ? { draftId: edit.seed.draftId, revision: editRevision } : undefined,
    active: active.id,
    rings: items.map((item): StudioDraftRing => {
      const catalog = studioItemCatalog(item);
      const receipt = receipts[item.id] ?? item.saved;
      if (receipt) return { kind: "cart", id: item.id, keepsakeDesignId: item.keepsakeDesignId, ...catalog,
        templateCode: catalog?.templateCode ?? storefrontTemplateCodeSchema.safeParse(item.saved?.templateCode).data, draftId: receipt.draftId,
        configuration: catalog && (progress[item.id]?.configuration ?? item.purchasedConfiguration ?? item.restored) };
      const ring = item.ring ?? initialRing;
      return { kind: "design", id: item.id, keepsakeDesignId: item.keepsakeDesignId, templateId: ring.templateId, templateCode: ring.templateCode, chapter: ring.chapter,
        configuration: progress[item.id]?.configuration ?? item.restored ?? initialStudioConfiguration(ring, edit?.seed),
        step: stepsByRing[item.id] ?? initialChapter, checkCart: uncertain.includes(item.id) || undefined };
    }),
  };
  const hasCreative = Object.values(creativeByRing).some(hasCreativeWork);
  const isDirty = hasCreative || hasStudioChanges(workspace, initialRing, edit?.seed, false, confirmedEdit?.configuration);
  const commerceDirty = edit ? hasStudioChanges(workspace, initialRing, edit.seed, true, confirmedEdit?.configuration) : isDirty;
  const hasDraftProgress = Boolean(presetHandoff?.carried || confirmedHandoff ||
    items.some(({ keepsakeDesignId }) => keepsakeDesignId) ||
    Boolean(savedTitle && savedTitle !== initialRing.name.trim().slice(0, 160)));
  const meaningful = !allSaved && (isDirty || hasDraftProgress || unknownMutationOutcome);
  const recovery = useStudioRecovery({ owner, workspace, dirty: meaningful,
    writing: saving || Boolean(intent) || suspended || recovering, handoff: presetHandoff?.scope, savedDesign, startFresh });
  const draftDirty = !allSaved && recovery.changed;
  const candidate = recovery.recovery.record?.workspace;
  const previousPreset = Boolean(presetHandoff && recovery.recovery.previous);
  const missingSavedDesign = Boolean(savedDesign && !startFresh && !candidate && recovery.recovery.state !== "reading" && !openedSavedDesign.current);
  const waitingForDraft = missingSavedDesign || suspended || recovery.recovery.state === "reading" || Boolean(candidate) || recovering;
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
    const requests = presetDesignRequests(state ?? emptyCreative);
    return [{ id, name, ...requests }];
  });
  const requiresFabricationReview = creativeReviews.some(({ applied }) => applied.length > 0);
  const textRing = workspace.rings.find((ring) => ring.kind === "design" && ring.configuration.textEngraving);
  const audioRing = workspace.rings.find(ring => ring.kind === "design" && ring.configuration.package === "SOUNDWAVE");
  const textCheckoutBlock = audioRing ? "SoundWave needs a verified recording and consent. Save a draft or change Personalization before adding to cart." : textRing ? "Online checkout can’t carry text engraving for this preset. Save your design to keep the text, or edit personalization to continue." : undefined;
  const missingQuoteDetails = requiresFabricationReview && reviewItems.some(({ id, locked }) =>
    !locked && (!progress[id]?.materialValid || !progress[id]?.sizeValid));
  const commerce = requiresFabricationReview ? "quotation" : complete && !textCheckoutBlock ? "standard" : "incomplete";
  const needsCustomQuote = commerce === "quotation";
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
  const customQuote = needsCustomQuote ? "This design requires a custom quotation." : undefined;
  const saveBlockReason = !owner ? "Confirm your session to save to cart."
    : waitingForDraft ? "Choose how to continue with your device draft first."
      : unknownMutationOutcome ? "Check your cart before another save."
        : revisionConflict ? "Reload the saved design before another update."
          : customQuote ? customQuote : edit && !commerceDirty ? "There are no cart changes to save."
            : !edit && allSaved ? "All rings in this Studio are saved in cart." : textCheckoutBlock ?? blocker;
  const checkoutBlockReason = !edit && allSaved && commerce === "standard" && owner && !waitingForDraft &&
    !unknownMutationOutcome && !revisionConflict ? blocker : saveBlockReason;
  const canSaveLocalDraft = Boolean(owner && !waitingForDraft && !saving && (workspace.rings.some((ring) => ring.configuration) ||
    hasCreative || items.some(({ keepsakeDesignId }) => keepsakeDesignId)));
  const canCommitToCart = !saveBlockReason && !saving;

  const protectWorkspace = !signatureDemo && (saving || unknownMutationOutcome || (draftDirty && !waitingForDraft));
  const atelier = useSignatureAtelier({ studioOwnsNavigation: !signatureDemo });
  const signatureSessionId = atelier.session?.id;
  const onSignaturePending = useCallback((pending?: PendingSurfaceEdit) =>
    register(pending, `${active.id}:signature:${signatureSessionId}`), [register, active.id, signatureSessionId]);
  const [conversion, setConversion] = useState<{ ringId: string; noteId: string; apply: () => void }>();
  const [customRequest, setCustomRequest] = useState<{ ringId: string; field?: keyof typeof customChapters; noteId?: string; text: string }>();
  const [revertCustom, setRevertCustom] = useState<{ ringId: string; noteId?: string }>();
  const latestDraftActions = useRef<{ save: typeof persistDraft; leave: typeof confirmWorkspaceDeparture; start: typeof newDesign;
    startPreset: typeof newPresetDesign; prepareNew: typeof prepareNewDesign; add: typeof saveDesign;
    checkout: typeof continueToCheckout; purchase: typeof requestCatalogPurchase }>(undefined);
  useLayoutEffect(() => {
    latestDraftActions.current = { save: persistDraft, leave: confirmWorkspaceDeparture, start: newDesign, startPreset: newPresetDesign,
      prepareNew: prepareNewDesign, add: saveDesign, checkout: continueToCheckout, purchase: requestCatalogPurchase };
    return () => { latestDraftActions.current = undefined; };
  });

  function requestStudioAction(proceed: () => void, destination?: string) {
    guardEdit(() => {
      if (atelier.active) atelier.close(false);
      proceed();
    }, destination);
  }

  function confirmWorkspaceDeparture(next: LeaveIntent) {
    if (!protectWorkspace) { depart(next); return; }

    leaveFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLeaveError(undefined);
    setIntent((previous) => previous ?? next);
  }
  function requestDeparture(next: LeaveIntent) {
    requestStudioAction(() => latestDraftActions.current?.leave(next));
  }
  const allowNavigation = useDirtyNavigation({
    dirty: !signatureDemo && (protectWorkspace || pendingEdit),
    unload: !signatureDemo && (pendingEdit || saving || unknownMutationOutcome ||
      (draftDirty && !waitingForDraft && (!recovery.preserved || recovery.storageConflict || recovery.storageFailed))),
    storefront: true,
    onLeave: requestDeparture,
  });

  const updateProgress = useCallback((id: string, state: StudioRingProgress) => {
    setProgress((previous) => !liveIds.current.has(id) ? previous : { ...previous, [id]: state });
  }, []);

  function goTo(step: PresetChapter, id = active.id, focusPanel: boolean | "preserve" = false, afterEditor = false, focusId?: string) {
    if (waitingForDraft || savingRef.current || step === chapter && id === active.id && (!focusPanel || Boolean(stonePreview))) return;
    if (!afterEditor && (step !== chapter || id !== active.id || atelier.active)) {
      requestStudioAction(() => goTo(step, id, focusPanel, true, focusId));
      return;
    }
    if (step !== "ready" && items.some((item) => item.id === id && (item.saved || receipts[id]))) return;
    setActiveId(id);
    if (step === "shape" && id === active.id && creativeByRing[id]?.topic && creativeByRing[id]?.topic !== "shape") {
      setCreativeByRing((previous) => ({ ...previous, [id]: changeAtelierTopic(previous[id] ?? emptyCreative, "shape") }));
    }
    setStepsByRing((previous) => ({ ...previous, [id]: step }));
    cancelAnimationFrame(panelFocusFrame.current);
    if (focusPanel) {
      panelFocusFrame.current = requestAnimationFrame(() => {
        const heading = document.getElementById(focusId ?? (step === "shape" ? "atelier-creative-title" : step === "ready" ? "studio-step-title" : `studio-field-${step}`))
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
    if (!needsCustomQuote && !allSaved) {
      const revision = purchaseRevision;
      catalogConfirmationTrigger.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      setCatalogConfirmation({ proceed: () => {
        if (latestPurchaseRevision.current === revision) proceed();
        else setLocalFeedback({ text: "The design changed. Review the latest configuration and try again.", error: true });
      } });
    }
    else proceed();
  }

  async function saveDesign(target?: LeaveIntent, button?: HTMLElement) {
    if (signatureDemo) return;
    if (savingRef.current) return;
    if (!canCommitToCart || !owner) {
      setLocalFeedback({ text: saveBlockReason ?? "Review your ring configuration before adding it to your bag.", error: true });
      return;
    }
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
    if (saved && !target) customerToast.success("Added to your shopping bag.", {
      action: { label: "View bag", onClick: () => openRoute("/cart") },
    });
    if (saved && target) depart(target);
  }

  async function continueToCheckout() {
    if (signatureDemo) return;
    if (savingRef.current) return;
    if (!owner || checkoutBlockReason) {
      setLocalFeedback({ text: actionBlocker ?? "Review your ring configuration before checking out.", error: true });
      return;
    }
    const href = await mutation.checkout([activeReview], owner, purchaseCheckpoint());
    if (href) depart({ href, proceed: () => openRoute(href) });
  }

  function requestCatalogPurchase(action: "add" | "checkout", button?: HTMLElement) {
    if (edit) { confirmCatalogAction(() => void latestDraftActions.current?.add(), button); return; }
    if (needsPurchaseAccount) { signInToStudio("package"); return; }
    const blocked = action === "add" ? saveBlockReason : checkoutBlockReason;
    if (blocked || savingRef.current) {
      setLocalFeedback({ text: blocked ?? "Wait for the current operation to finish.", error: true });
      return;
    }
    confirmCatalogAction(() => {
      if (action === "add") void latestDraftActions.current?.add(undefined, button);
      else void latestDraftActions.current?.checkout();
    }, button);
  }

  function saveDraft(target?: LeaveIntent) {
    const closeEditor = Boolean(editRef.current) || Boolean(target);
    guardEdit(() => {
      if (closeEditor && atelier.active) atelier.close(!target);
      latestDraftActions.current?.save(target);
    }, "saving your draft");
  }

  function persistDraft(target?: LeaveIntent) {
    if (signatureDemo || savingRef.current) {
      setLeaveError("Wait for the current operation to finish before saving.");
      return false;
    }
    if (!canSaveLocalDraft) {
      setLocalFeedback({ text: !owner ? "Confirm your session before saving this design."
        : waitingForDraft ? "Choose which design to open before saving." : "There is no editable ring to save in this workspace.", error: true });
      return false;
    }
    mutation.setStatus(undefined);
    if (!recovery.persist(workspace, true, true)) {
      const text = recovery.storageConflict ? "This draft changed in another Studio tab. Keep this workspace open to retain your current edits."
        : "This device could not store the draft. Keep Studio open to retain your work.";
      setLocalFeedback({ text, error: true });
      setLeaveError(text);
      return false;
    } else if (target) {
      acknowledgeStudioDraft("preset-studio-device-draft", edit ? undefined : () => openRoute(myDesignsPath));
      depart(target);
    }
    else {
      setLocalFeedback(undefined);
      acknowledgeStudioDraft("preset-studio-device-draft", edit ? undefined : () => {
        requestDeparture({ href: myDesignsPath, proceed: () => openRoute(myDesignsPath) });
      });
    }
    return true;
  }

  async function resumeDraft(restoreSaved = false) {
    const candidate = restoreSaved ? recovery.readCheckpoint() : recovery.recovery.record?.workspace;
    if (!candidate || !owner || resumeRequest.current) return false;
    const previousDesign = recovery.recovery.previous;
    if (previousDesign) {
      const params = new URLSearchParams(query);
      params.set("design", previousDesign);
      params.set("preset", "1");
      params.delete("fresh");
      params.delete("resume");
      const href = `${pathname}?${params}`;
      depart({ href, proceed: () => router.replace(href) });
      return true;
    }
    const controller = new AbortController();
    resumeRequest.current = controller;
    setRecovering(true);
    setResumeError(undefined);
    try {
      const restored = await restoreStudioWorkspace(candidate, owner, AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]),
        presetHandoff ? initialRing : undefined);
      if (controller.signal.aborted) return false;
      if (restoreSaved && (!recovery.readCheckpoint() || !recovery.persist())) return false;
      openedSavedDesign.current = true;
      const approvedEdit = edit && candidate.editing?.revision !== editRevision;
      const savedEdit = approvedEdit && candidate.rings[0].kind === "design" && candidate.rings[0].checkCart &&
        studioConfigurationKey(candidate.rings[0].configuration, true) === studioConfigurationKey(initialStudioConfiguration(initialRing, edit.seed), true);
      liveIds.current = new Set(restored.items.map(({ id }) => id));
      setItems(restored.items);
      setSavedTitle(candidate.title);
      setActiveId(restored.active);
      const restoredCreative = restoreCreativeByRing(candidate, initialId);
      const topic = restoredCreative[restored.active]?.topic;
      setStepsByRing(Object.fromEntries(candidate.rings.flatMap((ring) => {
        if (ring.kind !== "design") return [];
        const step = edit && ring.step === "shape" ? "material" : ring.step;
        if (ring.id !== restored.active || candidate.mode !== "customize" || edit) return [[ring.id, step]];
        return [[ring.id, topic === "stone" ? "gemstone" : topic === "engraving" ? "package" : "shape"]];
      })));
      setShapeDialogue(restoredCreative[restored.active]?.messages.some(({ topic }) => topic === "shape") ||
        restoredCreative[restored.active]?.draft ? restored.active : undefined);
      setProgress({});
      setReceipts({});
      setConfirmedHandoff(candidate.confirmedHandoff);
      setCreativeByRing(Object.fromEntries(Object.entries(restoredCreative).filter(([id]) => restored.items.some((item) => item.id === id))));
      mutation.setUncertain(savedEdit ? [] : candidate.rings.flatMap((ring) => ring.kind === "design" && ring.checkCart ? [ring.id] : []));
      recovery.accept();
      setLocalFeedback(restored.missingCartRing
        ? { text: "A ring in this draft is no longer in your shopping bag. Review the remaining configuration.", error: true }
        : { text: restoreSaved ? "Saved draft restored." : recovery.restored ? "Progress restored." : savedEdit ? "Already in your bag." : "Draft opened." });
      return true;
    } catch (cause) {
      if (!restoreSaved && !controller.signal.aborted) setResumeError(cause instanceof Error ? cause.message : "Could not resume this draft.");
      return false;
    } finally {
      if (!controller.signal.aborted) setRecovering(false);
      resumeRequest.current = null;
    }
  }
  const previousRing = candidate?.rings.find(({ id }) => id === initialId) ?? candidate?.rings[0];
  const equivalentDraft = !edit && candidate?.rings.length === 1 && previousRing?.kind === "design" &&
    previousRing.templateId === initialRing.templateId && previousRing.chapter === initialRing.chapter &&
    studioConfigurationKey(previousRing.configuration, true) === studioConfigurationKey(initialStudioConfiguration(initialRing), true);
  const autoResume = Boolean(candidate && (savedDesign || recovery.restored && !edit || equivalentDraft || returningFromEdit && !previousPreset));
  const unresolvedCartSave = candidate?.rings.some((ring) => ring.kind === "design" && ring.checkCart);
  const resumeMatchingDraft = useEffectEvent(() => { void resumeDraft(); });
  useEffect(() => {
    if (!autoResume) return;
    const timer = window.setTimeout(() => resumeMatchingDraft(), 0);
    return () => window.clearTimeout(timer);
  }, [candidate, autoResume]);

  function selectionSummary(configuration?: StudioConfigurationSnapshot) {
    if (!configuration) return "Saved cart design";
    const material = initialRing.variants.find(({ id }) => id === configuration.variantId)?.materialName
      ?? (configuration.variantId ? "Material to review" : "Material unselected");
    const positions = studioGemstonePositions(initialRing, configuration.variantId);
    const stones = configuration.stones.map((choice) => presetStoneOption(positions, choice)?.name ?? "Gemstone to review");
    return [material, configuration.size ? `Size ${configuration.size}` : "Size unselected",
      stones.length ? stones.join(", ") : "No gemstones",
      configuration.package && publicRingPackageNames[configuration.package],
      configuration.includeMemory && "Digital Memory"].filter(Boolean).join(" · ");
  }

  const issueStatus = mutation.status?.error ? mutation.status : localFeedback?.error ? localFeedback : undefined;
  const headerStatus = saving || pendingEdit ? undefined
    : localFeedback && !localFeedback.error ? localFeedback.text
    : draftDirty ? undefined
    : mutation.status?.error ? undefined : mutation.status?.text;
  const canManage = !edit && !saving && !unknownMutationOutcome && !waitingForDraft;
  const needsPurchaseAccount = !edit && owner?.key === "guest" &&
    reviewItems.some(({ selection }) => selection && selection.personalizationPackage !== "NONE");
  const actionLabel = openingCheckout ? "Checking availability…" : edit ? "Save changes" :
    needsPurchaseAccount ? "Sign in to continue" : "Buy now";
  const actionBlocker = missingQuoteDetails ? "Choose a starting metal and ring size for each ring."
    : edit ? saveBlockReason : checkoutBlockReason;
  const issue = activeProgress?.configurationIssue;
  const incompleteRing = reviewItems.find(({ id, locked }) => !locked &&
    (!progress[id]?.materialValid || !progress[id]?.sizeValid));
  const repair = missingQuoteDetails && incompleteRing ? {
    run: () => goTo(progress[incompleteRing.id]?.materialValid ? "size" : "material", incompleteRing.id, true),
    label: "Continue editing",
  } : textCheckoutBlock && (audioRing || textRing) ? { label: "Edit personalization", run: () => goTo("package", (audioRing ?? textRing)!.id, true) }
    : handoffBlocker ? { run: () => goTo(handoffBlocker.tool, initialId, true) }
    : issue ? { label: issue.action, run: () => goTo(issue.step, active.id, true), movesFocus: true }
    : activeProgress?.retryEstimate ? { label: "Retry estimate", run: activeProgress.retryEstimate }
      : activeProgress?.estimateError ? { label: "Review personalization", run: () => goTo("package", active.id, true), movesFocus: true } : undefined;
  function restoreHeaderFocus() {
    const pressed = ringActionsTrigger.current;
    if (pressed?.isConnected) pressed.focus();
    else document.querySelector<HTMLButtonElement>('[aria-label="Rings in Studio"] button[aria-pressed="true"], [data-atelier-save-draft]')?.focus();
  }

  const contextStatus = signatureDemo ? "Engraving demo" : saving ? mutation.status?.text : recovering ? "Restoring design…"
    : recovery.storageConflict ? "Draft changed in another tab" : recovery.storageFailed ? "Device save unavailable"
      : allSaved ? "Saved in bag" : headerStatus;
  const draftState: StudioDraftState | undefined = signatureDemo || waitingForDraft ? undefined : saving ? "saving"
    : draftDirty && (recovery.storageFailed || recovery.storageConflict) ? "failed"
      : draftDirty || pendingEdit ? "unsaved" : recovery.hasCheckpoint ? "saved" : undefined;
  const showConfigure = mode === "configure" || unknownMutationOutcome || revisionConflict;
  const activeStonePreview = showConfigure && current === "gemstone" && stonePreview?.id === active.id ? stonePreview.preview : undefined;
  const handoffNeedsReview = (step: PresetStudioTool) => active.id === initialId && handoffIssues.some(({ tool }) => tool === step);
  const packageCode = activeProgress?.configuration.package;
  const validating = current === "ready";
  const gemstoneIssue = activeProgress?.stoneIssue || (validating || current === "gemstone") &&
    activeProgress?.configurationIssue?.step === "gemstone" && activeProgress.gemstoneCatalog !== "loading";
  const stepStatuses: Record<Exclude<PublicRingStudioStep, "shape">, StudioStepStatus> = {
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
    ready: activeReview.locked ? "completed" : needsCustomQuote ? "assessment" : complete ? "completed" : validating && !activeProgress?.estimating &&
      (activeProgress?.issue || duplicateCertificate || handoffBlocker) ? "attention" : "pending",
  };
  function startAnother(kind: "original" | "preset") {
    requestStudioAction(() => latestDraftActions.current?.prepareNew(kind), "starting a separate design");
  }
  function prepareNewDesign(kind: "original" | "preset") {
    if (draftDirty && canSaveLocalDraft) setNewWorkspace(kind);
    else if (kind === "original") newDesign();
    else newPresetDesign();
  }
  function newDesign() {
    if (waitingForDraft || savingRef.current) return false;
    const href = newOriginalDesignPath();
    const target = { href, proceed: () => openRoute(href) };
    if (draftDirty && canSaveLocalDraft) return persistDraft(target);
    if (unknownMutationOutcome || (draftDirty && !allSaved)) return false;
    depart(target);
    return true;
  }

  function newPresetDesign(fromInitialSelections = false) {
    if (savingRef.current || unknownMutationOutcome || waitingForDraft && !fromInitialSelections) return false;
    const params = new URLSearchParams(query);
    params.set("preset", "1");
    params.set("design", crypto.randomUUID());
    params.set("fresh", "1");
    params.delete("resume");
    const href = `${pathname}?${params}`;
    const target = { href, proceed: () => openRoute(href) };
    if (!fromInitialSelections && draftDirty) return canSaveLocalDraft && persistDraft(target);
    depart(target);
    return true;
  }
  const creative = creativeByRing[active.id] ?? emptyCreative;
  const activeRequests = presetDesignRequests(creative);
  const canRefine = Boolean(owner?.accountId && active.ring) && !activeReview.locked && !edit;
  const customField = current === "material" || current === "size" || current === "gemstone" || current === "package" ? current : undefined;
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
  function saveCustomRequests(ringId: string, next: AtelierCreativeState) {
    if (!owner?.accountId || edit || waitingForDraft || savingRef.current || revisionConflict || unknownMutationOutcome ||
        !reviewItems.some(({ id, locked }) => id === ringId && !locked)) return false;
    const updated = { ...creativeByRing, [ringId]: next };
    if (!recovery.persist({ ...workspace, creativeByRing: updated })) return false;
    setCreativeByRing(updated);
    return true;
  }
  function openShapeDialogue() {
    if (canRefine) requestStudioAction(showShapeDialogue);
  }
  function showShapeDialogue() {
    changeCreative((previous) => changeAtelierTopic(previous, "shape"));
    setStepsByRing((previous) => ({ ...previous, [active.id]: "shape" }));
    setShapeDialogue(active.id);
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
  function signInToStudio(intent: "customize" | "package") {
    const destination = `${presetStudioHref({ ...workingPreset, intent })}${savedDesign
      ? `&design=${savedDesign}${startFresh ? "&fresh=1" : ""}` : ""}`;
    let next: string | undefined = destination;
    if (destination.length > presetStudioSignInLimit) {
      try { next = storePresetStudioSignIn(sessionStorage, destination, crypto.randomUUID()); }
      catch { next = undefined; }
    }
    if (!next) {
      setLocalFeedback({ text: "This tab couldn’t keep your selections through sign-in. Keep Studio open and allow browser storage to continue.", error: true });
      return;
    }
    const href = accountSignInHref(next);
    const target = { href, proceed: () => openRoute(href) };
    requestDeparture(target);
  }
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
    { label: "Material", value: activeReview.material, edit: activeReview.locked ? undefined : () => goTo("material", active.id, true) },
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
  const stepIndex = studioSteps.findIndex(({ id }) => id === current);
  const nextStep = edit && showConfigure ? studioSteps[stepIndex + 1] : undefined;
  const previousStep = showConfigure && nextStep ? studioSteps[stepIndex - 1] : undefined;
  const actions = <>
    <div>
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
        : <StudioActions
        secondaryReview={!showConfigure}
        step={showConfigure ? current : "material"} price={activeReview.estimate} total={total} showTotal={showConfigure && current === "ready" && items.length > 1}
        updatingTotal={reviewItems.some(({ estimating }) => estimating)} customQuote={customQuote} incompleteQuote={missingQuoteDetails}
        quoteRequest={current === "ready" && needsCustomQuote && !missingQuoteDetails && !suspended && owner?.accountId
          ? quoteForWorkspace?.(workspace, href => depart({ href, proceed: () => openRoute(href) })) : undefined}
        pendingNotes={hasPendingRequests} onSaveBrief={canSaveLocalDraft ? () => saveDraft() : undefined}
        saveBriefDisabled={!canSaveLocalDraft || !draftDirty}
        addingToBag={!edit && saving && !openingCheckout}
        progress={!activeReview.locked ? activeProgress : undefined} busy={saving} blocker={actionBlocker}
        checkCart={unknownMutationOutcome} actionLabel={actionLabel} edit={Boolean(edit)} quietBlocker={cleanEdit}
        onContinue={() => goTo(nextStep?.id ?? "ready", active.id, "preserve")}
        onBack={previousStep ? () => goTo(previousStep.id, active.id, "preserve") : undefined}
        continueLabel={nextStep && nextStep.id !== "ready" ? `Continue to ${nextStep.id === "gemstone" ? "gemstones" : nextStep.label.toLowerCase()}` : undefined}
        navigationDisabled={waitingForDraft || unknownMutationOutcome || revisionConflict} onRepair={repair?.run ?? (!complete || needsCustomQuote ? () => goTo("material", active.id, true) : undefined)} repairLabel={repair?.label}
        onAdd={!edit && !allSaved && !needsPurchaseAccount ? (event) => {
          const button = event.currentTarget;
          requestStudioAction(() => latestDraftActions.current?.purchase("add", button), "adding this design to your bag");
        } : undefined}
        onPrimary={() => {
          const button = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
          requestStudioAction(() => latestDraftActions.current?.purchase("checkout", button), edit ? "saving your changes" : "checking out");
        }} />}
    </div>
    {appliedHref && <Button type="button" variant="customer-tertiary" size="customer" disabled={saving}
      onClick={() => saveDraft({ href: appliedHref, proceed: () => openRoute(appliedHref) })}>Return with catalog selections</Button>}
  </>;
  const nextChapter = presetChapters[presetChapters.findIndex(({ id }) => id === chapter) + 1];
  const chapterActions = nextChapter && !stonePreview && !atelier.active && !editingShape && <div className="grid gap-2 px-[var(--studio-panel-inset)] py-3">
    <StudioEstimate price={activeReview.estimate} progress={activeProgress} customQuote={customQuote} />
    <StudioActionRow>
      {nextChapter.id !== "ready" && <StudioActionButton intent="secondary" back={chapter === "size"}
        disabled={saving || unknownMutationOutcome || revisionConflict}
        onClick={() => goTo(chapter === "size" ? "gemstone" : "ready", active.id, true)}>
        {chapter === "size" ? "Gemstones" : "Review design"}
      </StudioActionButton>}
      <StudioActionButton type={chapter === "size" ? "submit" : "button"} form={chapter === "size" ? "studio-field-size" : undefined}
        disabled={saving || unknownMutationOutcome || revisionConflict || chapter === "size" && !activeProgress?.materialValid}
        onClick={chapter === "size" ? undefined : () => goTo(nextChapter.id, active.id, true)}>
        {chapter === "shape" ? "Keep original shape" : nextChapter.id === "ready" ? "Review design" : `Continue to ${nextChapter.label.toLowerCase()}`}
      </StudioActionButton>
    </StudioActionRow>
  </div>;
  const panelScrollScope = owner ? JSON.stringify([owner.key, initialRing.templateId, workspace.editing?.draftId ?? savedDesign ?? presetHandoff?.scope]) : undefined;
  if (missingSavedDesign) return <main className="grid min-h-dvh place-content-center justify-items-center gap-4 bg-customer-page px-5 text-center text-customer-ink">
    <h1 className="font-serif text-3xl">Draft unavailable</h1>
    <p className="text-customer-muted">This saved design couldn’t be found on this device for your account.</p>
    <Button asChild variant="customer-primary" size="customer"><StorefrontLink href={myDesignsPath}>My Designs</StorefrontLink></Button>
  </main>;

  return <AtelierShell chapters={!edit} origin={edit ? undefined : "PRESET_REFINEMENT"}
    designTitle={!edit ? activeReview.name : undefined}
    designStep={chapter} back={{
    href: !edit && searchParams.get("entry") === "designs" ? myDesignsHref({ resume: true })
      : signatureDemo && demoProductHref ? signatureDemoHref(demoProductHref) : collectionHref,
    label: !edit && searchParams.get("entry") === "designs" ? "My Designs" : backLabel ?? (edit ? "Back to cart" : "Collection"),
  }}
    cart={signatureDemo ? undefined : cartHref} cartRef={cartIconRef}
    ruler={!edit ? <StudioProgress architectural chapters variant="workbench" steps={presetChapters} current={chapter}
      statuses={{ ...stepStatuses, shape: activeRequests.applied.some(({ topic }) => topic === "shape") ? "assessment" : "optional" }}
      values={{ shape: activeRequests.applied.some(({ topic }) => topic === "shape") ? "Refinement brief" : "Original preset",
        material: activeReview.material, size: activeReview.size,
        gemstone: gemstoneIssue ? "Review selection" : activeReview.gemstone, package: activeReview.packageLabel,
        ready: activeReview.locked ? "Saved in bag" : needsCustomQuote ? "Quotation required" : undefined }}
      disabled={(chapter) => saving || waitingForDraft || unknownMutationOutcome || revisionConflict || activeReview.locked && chapter !== "ready"}
      onSelect={(step) => goTo(step, active.id, true)} /> : <StudioNavigation current={showConfigure ? current : undefined} locked={activeReview.locked}
      busy={saving || waitingForDraft || unknownMutationOutcome || revisionConflict}
      statuses={stepStatuses} values={{ material: activeReview.material, gemstone: activeReview.gemstone,
        size: activeReview.size, package: activeReview.packageLabel, ready: activeReview.locked ? "Saved in bag" : undefined }}
      onSelect={(step) => goTo(step)} />}
    stage={<>
      <StudioProductStage atelier architectural={!edit} ringId={active.id} ring={active.ring} saved={Boolean(active.saved)} savedPreview={active.saved?.preview}
        productHref={active.id === initialId && presetHandoff ? collectionHref : undefined}
        fitting={Boolean(activeProgress?.materialValid && (active.id !== initialId || !handoffIssues.some(({ tool }) => tool === "material")) &&
          (!activeProgress.configuration.stones.length || (activeProgress.gemstoneCatalog === "ready" && !activeProgress.stoneIssue)))}
        name={activeReview.name} material={activeReview.material} gemstones={activeStonePreview ?? activeProgress?.gemstonePreviews} engraving={previewEngraving}
        pauseRotation={atelier.active || keepsakeOpen || editingShape || Boolean(activeStonePreview)} engravingEditing={atelier.active}
        shapeEditing={editingShape}
        gemstoneEditing={Boolean(activeStonePreview)} onDraftGemstoneResults={onDraftGemstoneResults} engravingFocus={atelier.active ? atelier.focus : undefined}
        clearMissingArtwork engravingLabel={previewEngraving?.status === "ready"
          ? `Sample engraving · ${previewEngraving.artwork.name}` : "Sample engraving"} />
    </>}
    header={{ status: contextStatus, draftState, onSave: signatureDemo ? undefined : () => saveDraft(),
      onRestore: recovery.hasCheckpoint && draftDirty && !pendingEdit && !recovery.storageConflict && !revisionConflict &&
        !signatureDemo && !reviewItems.some(item => item.receipt) ? () => resumeDraft(true) : undefined,
      onNew: edit || signatureDemo ? undefined : () => startAnother("original"),
      onNewPreset: !edit && !signatureDemo && owner?.accountId
        ? () => startAnother("preset") : undefined,
      busy: saving || waitingForDraft || unknownMutationOutcome || (draftDirty && !canSaveLocalDraft),
      saveDisabled: !canSaveLocalDraft || !(draftDirty || pendingEdit) }}
    context={<AtelierContext name={activeReview.name}
      collection={active.ring?.chapter ? getCollectionChapterById(active.ring.chapter)?.title : undefined}
      source={edit ? "Editing a bag item" : "Preset Design"}
      status={contextStatus} activeId={active.id} disabled={saving || !canManage}
      rings={reviewItems.map(({ id, name, locked, issue }) => ({
        id, name, saved: locked, status: locked ? "saved in bag" : issue ? "needs review" : "in progress",
      }))}
      onSwitch={(id) => {
        if (id === active.id) return;
        requestStudioAction(() => setActiveId(id));
      }}
      onRemove={!edit && items.length === 2 ? (id) => requestStudioAction(() => {
        const index = reviewItems.findIndex((review) => review.id === id);
        const ring = reviewItems[index];
        if (!ring || savingRef.current) return;
        ringActionsTrigger.current = document.querySelector('[aria-label="Manage rings"]');
        setRemoval({ id, number: index + 1, name: ring.name, saved: ring.locked,
          hasCreativeBrief: hasCreativeWork(creativeByRing[id]) });
      }, "opening ring removal") : undefined} />}
    overlays={<>
    {pendingEditDialog}
    {!edit && <OperationalDialog atelierMotion open={Boolean(candidate && (!autoResume || resumeError) && !suspended)}
      dismissible={false} pending={recovering} title="Continue your ring design"
      description={previousPreset ? "Your saved design stays on this device. Resuming uses that design in Studio. Your current selections remain available on the product page."
        : "Resume the saved design or start a separate draft with your current selections."}
      actions={<>
        <Button type="button" variant="customer-secondary" size="customer" disabled={recovering || unresolvedCartSave}
          onClick={() => {
            if (savedDesign) {
              depart({ href: myDesignsPath, proceed: () => openRoute(myDesignsPath) });
              return;
            }
            newPresetDesign(true);
          }}>{savedDesign ? "My Designs" : "Start a separate design"}</Button>
        <Button type="button" variant="customer-primary" size="customer" pending={recovering}
          pendingLabel="Opening design…" onClick={() => void resumeDraft()}>Resume saved design</Button>
        <Button asChild variant="customer-tertiary" size="customer">
          <StorefrontLink href={collectionHref}>{backLabel ?? "Leave Studio"}</StorefrontLink>
        </Button>
      </>}>
      <dl className="grid gap-3 text-sm">
        <div><dt className="font-semibold">Current selections</dt><dd className="text-shop-muted">{selectionSummary(initialStudioConfiguration(initialRing))}</dd></div>
        <div><dt className="font-semibold">Saved design</dt><dd className="text-shop-muted">
          {selectionSummary(previousRing?.kind === "design" ? previousRing.configuration : undefined)}
          {candidate && candidate.rings.length > 1 ? " · 2 rings" : ""}
        </dd></div>
      </dl>
      {unresolvedCartSave && <p className="mt-3 text-sm text-shop-muted">Resume the saved design to check its last bag update.</p>}
      {resumeError && <p role="alert" data-studio-danger="" className="mt-3 text-sm text-customer-error">{resumeError}</p>}
    </OperationalDialog>}
    <AtelierNewDesignDialog open={Boolean(newWorkspace)} preset={newWorkspace === "preset"} onClose={() => setNewWorkspace(undefined)}
      onContinue={() => (newWorkspace === "preset" ? latestDraftActions.current?.startPreset() : latestDraftActions.current?.start()) ?? false} />
    <StudioRemoveRing target={suspended ? undefined : removal} disabled={!canManage} onConfirm={removeRing} onClose={() => setRemoval(undefined)} restoreFocus={restoreHeaderFocus} />
    <StandardConfirmation atelierMotion open={Boolean(conversion)} onOpenChange={(open) => { if (!open) setConversion(undefined); }}
      title="Continue as a custom design?" description="Your preset stays linked to this design. A jeweler must assess the requested change before a quotation can be issued."
      cancelLabel="Keep preset" confirmLabel="Use custom direction" onConfirm={() => {
        if (!conversion || conversion.ringId !== active.id || !creative.messages.some(({ id }) => id === conversion.noteId) ||
            !canRefine || waitingForDraft || savingRef.current) return false;
        conversion.apply();
        setConversion(undefined);
        return true;
      }} />
    <StandardConfirmation atelierMotion open={Boolean(customRequest)} onOpenChange={(open) => { if (!open) setCustomRequest(undefined); }}
      title={customRequest?.noteId ? "Edit custom request" : "Add a custom request"}
      description="Describe the change you want the jeweler to assess. Your catalog choices remain as the reference."
      cancelLabel="Cancel" confirmLabel={customRequest?.noteId ? "Save request" : "Add to custom brief"}
      failureMessage={customRequest && !customRequest.noteId && (creativeByRing[customRequest.ringId]?.messages.length ?? 0) >= atelierMessageLimit
        ? "This design has reached its request history limit. You can still edit active requests or start a separate design."
        : "This request couldn’t be saved. Check that the draft is current and try again."}
      disabled={!customRequest?.text.trim() || (!customRequest.noteId && !customRequest.field)}
      onConfirm={() => {
        if (!customRequest) return false;
        const { ringId, noteId, field } = customRequest;
        const text = customRequest.text.trim();
        const previous = creativeByRing[ringId] ?? emptyCreative;
        const ring = items.find(({ id }) => id === ringId)?.ring;
        if (!text || !ring) return false;
        if (noteId) {
          const existing = presetDesignRequests(previous).applied.find(({ id }) => id === noteId);
          if (!existing || (existing.text !== text && !saveCustomRequests(ringId, revisePresetRequest(previous, noteId, text)))) return false;
        } else {
          if (!field || previous.messages.length >= atelierMessageLimit) return false;
          const snapshot = workspace.rings.find(({ id }) => id === ringId)?.configuration;
          const variantId = ring.variants.find(({ id }) => id === snapshot?.variantId)?.id;
          const id = crypto.randomUUID();
          const recorded = recordAtelierMessage({ ...emptyCreative, messages: previous.messages, proposals: previous.proposals,
            applied: previous.applied, draft: text, topic: customChapters[field].topic }, id, {
            id: ring.templateId, photos: ring.templateId === initialRing.templateId ? photos ?? [] : [], revision: ring.mappingVersion,
            change: { scope: field, variantId },
          });
          if (!saveCustomRequests(ringId, setAtelierRequestApplied({ ...previous, messages: recorded.messages, proposals: recorded.proposals }, id, true))) return false;
        }
        setCustomRequest(undefined);
        return true;
      }}>
      {customRequest && !customRequest.noteId && <label className="mb-4 grid gap-2 text-left text-sm font-medium">Category
        <select value={customRequest.field ?? ""} className="min-h-11 rounded-md border border-customer-border bg-customer-surface px-2"
          onChange={(event) => {
            const field = (Object.keys(customChapters) as (keyof typeof customChapters)[]).find((key) => key === event.target.value);
            setCustomRequest({ ...customRequest, field });
          }}>
          <option value="" disabled>Choose a category</option>
          <option value="material">Material</option><option value="gemstone">Gemstones</option>
          <option value="size">Ring size</option><option value="package">Engraving</option>
        </select>
      </label>}
      <label className="grid gap-2 text-left text-sm font-medium">Requested change
        <textarea rows={3} maxLength={1200} value={customRequest?.text ?? ""} className="w-full rounded-md border border-customer-border bg-customer-surface p-2"
          onChange={(event) => setCustomRequest((current) => current && { ...current, text: event.target.value })} />
      </label>
    </StandardConfirmation>
    <StandardConfirmation atelierMotion destructive={Boolean(revertCustom?.noteId)} open={Boolean(revertCustom)} onOpenChange={(open) => { if (!open) setRevertCustom(undefined); }}
      title={revertCustom?.noteId ? "Remove this custom request?" : "Return this ring to the catalog preset?"}
      description="Removed requests stay in your design notes. If no active custom requests remain, the design returns to the catalog path with your current selections."
      cancelLabel="Keep requests" confirmLabel={revertCustom?.noteId ? "Remove request" : "Return to preset"} onConfirm={() => {
        if (!revertCustom) return false;
        const { ringId, noteId } = revertCustom;
        const state = creativeByRing[ringId];
        if (!state) return false;
        const next = retainPresetRequests(state, noteId ? [noteId] : state.applied);
        if (next === state || !saveCustomRequests(ringId, next)) return false;
        setRevertCustom(undefined);
        return true;
      }} />
    <OperationalDialog atelierMotion open={Boolean(catalogConfirmation)} onOpenChange={(open) => { if (!open) setCatalogConfirmation(undefined); }}
      title={edit ? "Update this cart item?" : "Confirm this configuration?"} description={hasPendingRequests ? "Only the catalog options shown in Review will be used. Your design notes are excluded." : "Only the configuration shown in Review will be sent to your cart."}
      onCloseAutoFocus={(event) => { event.preventDefault(); catalogConfirmationTrigger.current?.focus(); }}
      actions={<>
        <Button type="button" variant="customer-primary" size="customer" onClick={() => {
          const proceed = catalogConfirmation?.proceed;
          setCatalogConfirmation(undefined);
          proceed?.();
        }}>{edit ? "Update cart item" : "Confirm and continue"}</Button>
        <Button type="button" variant="customer-tertiary" size="customer" onClick={() => setCatalogConfirmation(undefined)}>Keep reviewing</Button>
      </>} />
    <StudioLeaveDialog open={Boolean(intent) && !suspended && !catalogConfirmation} mode={unknownMutationOutcome ? "unknown" : edit ? "edit" : recovery.hasCheckpoint ? "saved" : "unfinished"}
      busy={saving} error={leaveError ?? (mutation.status?.error ? mutation.status.text : undefined)}
      canKeepDraft={canSaveLocalDraft} onClose={() => setIntent(undefined)}
      onDraft={() => { if (intent) saveDraft(intent); }}
      onDiscard={() => {
        if (!intent || savingRef.current || unknownMutationOutcome) return;
        if (!recovery.discard()) { setLeaveError("Couldn’t clear the backup. Check this tab’s storage and retry."); return; }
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
    <StudioPanelRegion scrollScope={panelScrollScope}
      stepKey={`${active.id}:${chapter}${editingShape ? ":dialogue" : ""}`} scrollRevision={workspace.editing?.revision} restoring={waitingForDraft}
      contentFit={showConfigure && !waitingForDraft && (chapter === "material" || chapter === "size" || chapter === "gemstone" && !stonePreview)}
      actions={waitingForDraft ? null : edit || showConfigure && chapter === "ready" ? actions : signatureDemo ? <>{chapterActions}{actions}</> : chapterActions}
      editor={<SignatureAtelier atelier={atelier} onPendingEdit={signatureDemo ? undefined : onSignaturePending}
        onRequestClose={signatureDemo ? undefined : () => guardEdit(() => atelier.close(), "closing the engraving editor")} studioScroll={{ scope: panelScrollScope && `${panelScrollScope}:signature`,
        ring: active.id, revision: workspace.editing?.revision }} />} editing={atelier.active}>
      {!edit && chapter === "shape" && !editingShape && !waitingForDraft && <AtelierPanel title="Refine the silhouette." headingId="atelier-creative-title" editorial eyebrow="Shape design">
        <LockedPresetReference name={activeReview.name} photos={photos ?? []} />
        <p className="my-4 text-sm text-shop-muted">Keep the original shape or write a shape refinement for your jeweler. This preset has no live shape generation.</p>
        {canRefine ? <Button type="button" variant="customer-secondary" size="customer" onClick={openShapeDialogue}>
          Write a refinement request
        </Button> : <Button type="button" variant="customer-secondary" size="customer" onClick={() => signInToStudio("customize")}>
          Sign in to refine
        </Button>}
      </AtelierPanel>}
      {editingShape && <Button type="button" variant="customer-tertiary" size="customer" className="mx-4 mt-3"
        onClick={() => { setShapeDialogue(undefined); requestAnimationFrame(() => document.getElementById("atelier-creative-title")?.focus()); }}>
        Return to original shape
      </Button>}
      {!edit && editingShape && owner?.accountId &&
        <AtelierConversation key={active.id} owner={owner.key} hidden={showConfigure || waitingForDraft} creative={creative} onChange={changeCreative} onAccept={acceptCreative}
          onConfirmCustomDirection={(noteId, apply) => requestStudioAction(() => setConversion({ ringId: active.id, noteId, apply }), "changing this preset")}
          disabled={!canRefine || saving || showConfigure || waitingForDraft} known={catalogKnown} reference={{ name: activeReview.name, photos: active.ring?.templateId === initialRing.templateId ? photos : undefined,
            templateId: active.ring?.templateId, revision: active.ring?.mappingVersion }}
          lockPresetSpecifications presetShape
          onCatalogMaterial={() => goTo("material", active.id, true)} onCatalogSize={() => goTo("size", active.id, true)}
          onCatalogStones={() => goTo("gemstone", active.id, true)} onCatalogEngraving={() => goTo("package", active.id, true)}
          onNewDesign={() => startAnother("original")} />}
      {!showConfigure && handoffBlocker && <p role="status" data-studio-feedback="info" className="rounded-lg border border-ring-primary/12 bg-customer-surface px-4 py-2 text-sm">
        {handoffBlocker.text} <button type="button" className="min-h-11 font-bold underline" onClick={() => goTo(handoffBlocker.tool, initialId, true)}>Review selection</button>
      </p>}
      {!showConfigure && !handoffBlocker && issue && <div className="flex flex-wrap items-baseline gap-x-3 border-t border-ring-primary/12 px-4 text-sm text-(--luminous-muted)">
        <p>{issue.message}</p>
        <button type="button" className="min-h-11 font-semibold text-(--luminous-ocean) underline underline-offset-4"
          onClick={() => goTo(issue.step, active.id, true)}>{issue.action}</button>
      </div>}
      <AtelierPanel title={current === "ready" && needsCustomQuote ? "Review custom brief"
        : edit ? studioSteps.find(({ id }) => id === current)?.label ?? "Review your ring" : chapterHeading[current]}
        editorial eyebrow={presetChapters.find(({ id }) => id === chapter)?.label}
        quietHeading={Boolean(edit && current === "size")} hidden={!showConfigure || waitingForDraft && !edit}>
        {!edit && current === "package" && owner?.key === "guest" && isDigitalSignatureService(packageCode) &&
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-shop-muted">
            <p>Sign in to prepare your engraving or design its Digital Memory.</p>
            <Button type="button" variant="customer-tertiary" size="customer" onClick={() => signInToStudio("package")}>Sign in</Button>
          </div>}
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
        {edit && candidate && <StudioResumeNotice busy={recovering} error={resumeError}
          changedRevision={Boolean(edit && candidate.editing?.revision !== editRevision)}
          onResume={() => void resumeDraft()} onFresh={() => {
            freshFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            setConfirmFresh(true);
          }} />}
        {!waitingForDraft && handoffIssues.length > 0 && <div aria-label="Selections to review" className="mb-3 grid gap-2 rounded-lg bg-(--luminous-porcelain) px-3 py-2 text-sm text-shop-muted">
          {handoffIssues.map(({ tool, text }) => <div key={text} className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span>{text}</span>
            {current !== tool || active.id !== initialId ? <button type="button" className="min-h-11 font-semibold underline underline-offset-4"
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
            lockedPreset={!edit}
            step={active.id === item.id && !waitingForDraft && (edit || showConfigure) ? current : undefined} saved={Boolean(receipts[item.id])} seed={edit?.seed}
            onGemstoneDraft={onGemstoneDraft} gemstoneDraftResults={active.id === item.id ? stonePreviewResults : undefined}
            restored={item.restored} freshness={item.freshness}
            onConfiguration={updateProgress} onChangeMaterial={() => goTo("material", active.id, true)}
            onReviewGemstone={() => goTo("gemstone", active.id, true)}
            registerPending={register} onSizeContinue={() => goTo("package", active.id, true)} />
        </fieldset>)}
        {customField && canRefine && !signatureDemo && !waitingForDraft && showConfigure && !atelier.active && !activeStonePreview &&
          <Button type="button" variant="customer-tertiary" size="customer" disabled={saving || revisionConflict || unknownMutationOutcome}
            onClick={() => requestStudioAction(() => setCustomRequest({ ringId: active.id, field: customField, text: "" }), "opening a custom request")}>
            Request {customChapters[customField].label}
          </Button>}
        {current === "ready" && !waitingForDraft && showConfigure && <>
          {creativeReviews.some(({ applied }) => applied.length) && <StudioCustomReview rings={creativeReviews}
            onAdd={(ringId) => requestStudioAction(() => setCustomRequest({ ringId, text: "" }), "opening a custom request")}
            onRevert={(ringId) => requestStudioAction(() => setRevertCustom({ ringId }), "returning to the catalog preset")}
            onRemove={(ringId, note) => requestStudioAction(() => setRevertCustom({ ringId, noteId: note.id }), "removing a custom request")}
            onEdit={(ringId, note) => requestStudioAction(() => setCustomRequest({ ringId, noteId: note.id, text: note.text }), "editing a custom request")} />}
          {!edit && !signatureDemo && !needsCustomQuote && hasPendingRequests && <p className="mb-3 text-sm text-shop-muted">
            Unapplied ideas stay in your Studio draft. Checkout uses the catalog configuration below.
          </p>}
          {needsPurchaseAccount && !needsCustomQuote && <p className="mb-3 text-sm text-shop-muted">
            Sign in to purchase a ring with Fingerprint or SoundWave engraving.
          </p>}
          <StudioReview rings={signatureDemo ? [{ ...activeReview, estimate: undefined, breakdown: undefined,
            packageLabel: briefFields.find(({ label }) => label === "Engraving")?.value, engravingSetup: undefined,
            memory: demoMemoryEligible(demoEngraving.choices) && demoEngraving.memory ? "Included in demo" : "Declined",
          }] : needsCustomQuote ? reviewItems.map((ring) => ({ ...ring, estimate: undefined, breakdown: undefined })) : reviewItems}
            busy={saving || unknownMutationOutcome}
            onShape={!edit && !signatureDemo ? (id) => goTo("shape", id, true) : undefined}
            changes={!edit && !signatureDemo ? reviewChanges : undefined} onEdit={(id, step) => goTo(step, id, true)} />
        </>}
      </AtelierPanel>
      {edit && (current !== "ready" || hasCreativeWork(creative)) && <AtelierDesignBrief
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
