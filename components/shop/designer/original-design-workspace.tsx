"use client";

import { myDesignsPath, myDesignsHref } from "@/lib/my-designs-location";
import { studioBackup } from "@/lib/catalog/studio-checkpoint";

import { StudioActionButton, StudioActionRow } from "./editorial/studio-action-row";
import { useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { emptyAtelierBrief } from "@/lib/catalog/atelier-brief";
import { recoverLegacyCreative, removeAtelierReference, setAtelierPreference, type AtelierCreativeState } from "@/lib/catalog/atelier-creative-state";
import { deleteAtelierReference } from "@/lib/catalog/atelier-reference-storage";
import { hasOriginalDesignWork, originalDesignStorageKey, originalDesignWorkKey, originalDraftSnapshotKey, readOriginalDesign, saveOriginalDesign, type OriginalDesignDraft } from "@/lib/catalog/original-design-draft";
import { confirmShapeReview, emptyShapeConfiguration, initialShapeSession, originalStudioSteps, queueShape, recoverShapeSession, selectOriginalShape, selectedOriginalEngravings, settleShape, shapeAttemptLimit, shapeGeometry, updateOriginalShapeConfiguration, type OriginalStudioStep, type ShapeAttempt, type ShapeConfiguration, type ShapeConfigurationEdit } from "@/lib/catalog/original-shape-session";
import { supportsDigitalSignature } from "@/lib/catalog/mf01-configuration";
import { isSafeShapeDirection } from "@/lib/catalog/shape-guide";
import { originalShapeGuidance } from "@/lib/catalog/original-shape-guidance";
import { checkGenerationReferences, checkShapeAvailability, fixtureGenerationProvider, meshyGenerationProvider, ShapeReferenceError } from "@/lib/catalog/shape-generation-client";
import { meshyPromptLimit, originalShapeModelPath, referenceByteLimit, type GenerationResponse, type ShapeGenerationMode } from "@/lib/catalog/shape-generation";
import { motionEasing, motionTiming } from "@/lib/motion";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { AtelierHeader, AtelierNewDesignDialog } from "./atelier-shell";
import { OriginalDesignLoading, shapeRulerLabels } from "./atelier-creative";
import { newOriginalDesignPath } from "@/components/ui/design-from-scratch-link";
import { AtelierConversation } from "./atelier-conversation";
import { AtelierAttachmentPreview } from "./atelier-attachments";
import { DesignGuideMessage, FloatingDialogue, LivingBriefButton, ShapeBriefSummary, shapeDialogueQuestion } from "./studio-shape-dialogue";
import { AtelierArtifactImage, originalConfigurationProgress, SculpturalWorkbench, type OriginalPlacementProgress } from "./private-shape-workbench";
import type { StudioQuoteRequest } from "./editorial/studio-review";
import { StudioProgress } from "./editorial/studio-navigation";
import { StudioOwnerContext, verifyStudioAccount, type StudioOwner } from "./use-studio-owner";
import { StudioLeaveDialog, acknowledgeStudioDraft } from "./editorial/studio-save";
import styles from "./ivory-creation.module.css";
import { StudioPanelHeading, StudioScene, StudioShell } from "./studio/studio-shell";
import { InlineDesignTitle } from "./studio/inline-design-title";

import { useStudioPendingEdit, type ConfigurationCommit } from "./editorial/studio-pending-edit";

const initial: OriginalDesignDraft = { title: "", profile: "", material: "", gemstone: "", brief: emptyAtelierBrief };
type AfterSurfaceEdit = { kind: "continue"; run: () => void } |
  { kind: "memory"; timing: "design" | "deferred"; run: () => void } |
  { kind: "save" } | { kind: "leave"; intent: LeaveIntent };
type CreativeScreen = { kind: "guide"; parentId?: string; from?: number; direction?: string } | { kind: "prompt" | "review" | "recovery" } |
  { kind: "shape"; revisionId: string } | { kind: "compare"; revisionId: string; pair: readonly [string, string] };
type Screen = CreativeScreen | { kind: "manual" | "manual-saved"; returnTo?: CreativeScreen };
type Job = { id: string; controller: AbortController };

type OriginalDesignProps = {
  id: string; generationMode: ShapeGenerationMode; fromDesigns?: boolean;
  quoteForDraft?: (draft: OriginalDesignDraft, openTracking: (href: string) => void) => StudioQuoteRequest | undefined;
};

export function OriginalDesignWorkspace({ id, generationMode, fromDesigns, quoteForDraft }: OriginalDesignProps) {
  const session = useContext(StudioOwnerContext);
  const account = session?.owner?.accountId ? session.owner : undefined;
  return account ? <OriginalDraft key={`${account.key}:${id}`} id={id} account={account} generationMode={generationMode} fromDesigns={fromDesigns} quoteForDraft={quoteForDraft} /> : <OriginalDesignLoading />;
}

function OriginalDraft({ id, account, generationMode, fromDesigns, quoteForDraft }: OriginalDesignProps & { account: StudioOwner }) {
  const owner = account.key;
  const router = useRouter();
  const [draft, renderDraft] = useState(initial);
  const currentDraft = useRef(initial);
  const lastSaved = useRef<OriginalDesignDraft>(undefined);
  const storedRecord = useRef<string | null>(undefined);
  const [saved, setSaved] = useState<OriginalDesignDraft>();
  const [saveFailed, setSaveFailed] = useState(false);
  const setDraft = useCallback((update: OriginalDesignDraft | ((draft: OriginalDesignDraft) => OriginalDesignDraft)) => {
    const next = typeof update === "function" ? update(currentDraft.current) : update;
    currentDraft.current = next;
    renderDraft(next);
  }, []);
  const [ready, setReady] = useState(false);
  const [missingDesign, setMissingDesign] = useState(false);
  const [screen, setScreen] = useState<Screen>();
  const [visitedSteps, setVisitedSteps] = useState<Record<string, OriginalStudioStep[]>>({});
  const [placementProgress, setPlacementProgress] = useState<OriginalPlacementProgress>();
  const [error, setError] = useState("");
  const [forceFailure, setForceFailure] = useState(false);
  const [showDemoControls, setShowDemoControls] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).get("studioQA") === "1") {
      const frame = requestAnimationFrame(() => setShowDemoControls(true));
      return () => cancelAnimationFrame(frame);
    }
  }, []);
  const [generationPhase, setGenerationPhase] = useState<GenerationResponse["phase"]>();
  const [waitingPaused, setWaitingPaused] = useState(false);
  const [viewingSavedWhilePending, setViewingSavedWhilePending] = useState(false);
  const fixturesEnabled = generationMode === "fixture";
  const [leave, setLeave] = useState<LeaveIntent>();
  const { pending: surfacePending, register: registerPendingSurface, request: requestPendingEdit,
    editRef: pendingSurfaceRef, dialog: pendingEditDialog } = useStudioPendingEdit();
  const [newWorkspace, setNewWorkspace] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [editingIdea, setEditingIdea] = useState<{ id: string; text: string }>();
  const [preview, setPreview] = useState<{ id: string; assetId: string; state: "ready" | "failed" }>();
  const [revealingRevision, setRevealingRevision] = useState<string>();
  const [previewRetry, setPreviewRetry] = useState(0);
  const [checkVersion, setCheckVersion] = useState(0);
  const [availability, setAvailability] = useState<{ key: string; available: boolean; message?: string }>();
  const [backedUp, setBackedUp] = useState<string>();
  const [restoredKey, setRestoredKey] = useState<string>();
  const [usedAttempts, setUsedAttempts] = useState(0);
  const quotaKey = "memora:studio-attempts:" + originalDesignStorageKey(owner, id);
  function backup() {
    return studioBackup(sessionStorage, originalDesignStorageKey(owner, id), storedRecord.current ?? null);
  }
  const pauseSave = useRef(false);
  const screenFocusFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(screenFocusFrame.current), []);
  const lastFocus = useRef<HTMLElement | null>(null);
  const jobRef = useRef<Job>(undefined);
  const promptSheet = useRef<HTMLDivElement>(null);
  const creative = useMemo(() => draft.creative ?? recoverLegacyCreative(draft.brief), [draft.creative, draft.brief]);
  const session = draft.shapeSession ?? initialShapeSession;
  const attempts = session.attempts;
  const previousAttempt = attempts.at(-1);
  const pending = attempts.find((entry) => entry.status === "pending");
  const canCheckPending = !pending?.engine || generationMode === "meshy";
  const pendingOnStage = pending && !viewingSavedWhilePending;
  const shapes = generationMode === "disabled" ? [] : attempts.filter((entry) =>
    entry.status === "succeeded" && (!entry.engine || generationMode === "meshy"));
  const selected = shapes.find(({ id }) => id === session.selectedId);
  const configurationStep = session.configurationCursor?.step ?? (selected && session.reviewedId === selected.id ? "ready" : "material");
  const parentId = screen?.kind === "guide" ? screen.parentId : session.review?.parentId;
  const parent = shapes.find(({ id }) => id === parentId);
  const refinement = parent ? {
    base: parent.prompt,
    from: (screen?.kind === "guide" ? screen.from : session.review?.refinementFrom) ?? Math.max(0, creative.messages.length - 1),
    direction: screen?.kind === "guide" ? screen.direction : session.review?.direction,
  } : undefined;
  const guide = originalShapeGuidance.guide(creative, Boolean(draft.exploratory), refinement);
  const referenceIds = guide.references.map(({ id }) => id);
  const viewed = screen?.kind === "shape" || screen?.kind === "compare"
    ? shapes.find(({ id }) => id === screen.revisionId)
    : (!screen && shapes.find(({ id }) => id === session.candidateId)) || selected || shapes.at(-1);
  const failedAttempt = previousAttempt?.status === "failed" || previousAttempt?.status === "cancelled";
  const failedReview = failedAttempt && session.review?.confirmed === previousAttempt.prompt &&
    session.review.parentId === previousAttempt.parentId &&
    referenceIds.join(",") === previousAttempt.referenceIds.join(",");
  const requestedPhase = pendingOnStage ? (waitingPaused || !canCheckPending ? "GENERATION_RECOVERY" : "GENERATING")
    : screen?.kind === "recovery" || !screen && session.review?.open && failedReview && !viewingSavedWhilePending ? "GENERATION_RECOVERY"
    : screen?.kind === "guide" ? parent ? "REFINING" : guide.hasIdea || creative.attachments.length ? "GUIDING" : "ENTRY"
    : screen?.kind === "manual" ? "MANUAL_BRIEF" : screen?.kind === "manual-saved" ? "MANUAL_SAVED" : screen?.kind === "prompt" ? "PROMPT_REVIEW"
    : screen?.kind === "review" && selected ? "DESIGN_REVIEW" : screen?.kind === "compare" && viewed ? "REVISION_COMPARISON"
    : screen?.kind === "shape" && viewed ? "SHAPE_SELECTION"
    : !screen && session.review?.open && !viewingSavedWhilePending ? "PROMPT_REVIEW"
    : !screen && viewed && viewed.id === session.candidateId ? "SHAPE_SELECTION"
    : !screen && selected && session.configurationCursor?.showShapeStudy ? "SHAPE_SELECTION"
    : !screen && selected && configurationStep === "ready" ? "DESIGN_REVIEW"
    : selected ? "WORKBENCH" : viewed ? "SHAPE_SELECTION" : session.localBriefSaved ? "MANUAL_SAVED" : session.review && session.review.open !== false ? "PROMPT_REVIEW"
    : guide.hasIdea || creative.attachments.length ? "GUIDING" : "ENTRY";
  const refinementEntry = requestedPhase === "REFINING" || requestedPhase === "PROMPT_REVIEW"
    ? parent
    : requestedPhase === "GENERATING" || requestedPhase === "GENERATION_RECOVERY"
      ? shapes.find(({ id }) => id === (pendingOnStage ? pending?.parentId : failedReview ? previousAttempt?.parentId : undefined))
      : undefined;
  const workbenchEntry = requestedPhase === "WORKBENCH" || requestedPhase === "SHAPE_SELECTION" ||
    requestedPhase === "REVISION_COMPARISON" || requestedPhase === "DESIGN_REVIEW" ? viewed : refinementEntry;
  const assetId = workbenchEntry && shapeGeometry(workbenchEntry).assetId;
  const previewState = workbenchEntry && preview?.id === workbenchEntry.id && preview.assetId === assetId ? preview.state : undefined;
  const preparingPreview = Boolean(workbenchEntry && !previewState);
  const preparingId = preparingPreview ? workbenchEntry?.id : undefined;
  const failedPreview = previewState === "failed";
  const showWorkbench = Boolean(workbenchEntry && previewState === "ready");
  const phase = preparingPreview ? "GENERATION_PREPARATION" : failedPreview ? "GENERATION_RECOVERY" : requestedPhase;
  const visibleWorkbench = showWorkbench && (!refinementEntry || phase === "REFINING");
  const layout = visibleWorkbench ? "workbench" : "creation";
  const activeStep: OriginalStudioStep = showWorkbench && (phase === "WORKBENCH" || phase === "DESIGN_REVIEW") ? configurationStep : "shape";
  const configurationProgress = selected && originalConfigurationProgress(
    session.configurations[selected.id] ?? emptyShapeConfiguration, session.reviewedId === selected.id,
    placementProgress?.revisionId === selected.id ? placementProgress : undefined,
  );
  const canCompose = phase === "ENTRY" || phase === "GUIDING" || phase === "REFINING" || phase === "MANUAL_BRIEF";
  const remaining = Math.max(0, shapeAttemptLimit - Math.max(usedAttempts, attempts.length));
  const referenceKey = referenceIds.join(",");
  const checksRequired = generationMode === "meshy" || fixturesEnabled && referenceIds.length > 0;
  const checkKey = checksRequired && ready && phase === "PROMPT_REVIEW" && remaining > 0
    ? `${checkVersion}:${attempts.length}:${referenceKey}` : undefined;
  const availabilityResult = availability?.key === checkKey ? availability : undefined;
  const canGenerate = fixturesEnabled && !checksRequired || availabilityResult?.available === true;
  useEffect(() => {
    if (!preparingId || assetId === undefined) return;
    const deadline = window.setTimeout(() => setPreview((current) =>
      current?.id === preparingId && current.assetId === assetId ? current : { id: preparingId, assetId, state: "failed" }), 40_000);
    return () => window.clearTimeout(deadline);
  }, [preparingId, assetId, previewRetry]);
  useEffect(() => {
    if (!checkKey) return;
    const controller = new AbortController();
    void Promise.all([
      generationMode === "meshy" ? checkShapeAvailability(id, controller.signal) : Promise.resolve({ available: true }),
      checkGenerationReferences(owner, referenceKey ? referenceKey.split(",") : []),
    ]).then(([result]) => {
      if (!controller.signal.aborted) setAvailability({ key: checkKey, ...result });
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setAvailability({ key: checkKey, available: false,
        message: cause instanceof ShapeReferenceError ? cause.message : "A reference could not be opened. Remove it and attach it again." });
    });
    return () => controller.abort();
  }, [checkKey, generationMode, id, owner, referenceKey]);
  const workKey = originalDesignWorkKey(draft);
  const recoveryKey = JSON.stringify(draft);
  const moved = Boolean(saved && JSON.stringify(draft.shapeSession?.configurationCursor) !== JSON.stringify(saved.shapeSession?.configurationCursor));
  const dirty = Boolean(saved || hasOriginalDesignWork(draft)) && workKey !== originalDesignWorkKey(saved ?? initial);
  const draftToastId = `studio-device-draft:${id}`;
  const allowNavigation = useDirtyNavigation({
    dirty: dirty || surfacePending, unload: (dirty && (saveFailed || backedUp !== recoveryKey)) || surfacePending, storefront: true,
    onLeave(intent) {
      requestSurfaceAction({ kind: "leave", intent });
    },
  });

  function requestSurfaceAction(action: AfterSurfaceEdit) {
    if (leave) return;
    requestPendingEdit(() => runSurfaceAction(action), action.kind === "memory"
      ? action.timing === "design" ? "opening your letter" : "saving your Memory timing preference"
      : action.kind === "save" ? "saving your draft" : "continuing");
  }

  function runSurfaceAction(action: AfterSurfaceEdit) {
    if (action.kind === "continue" || action.kind === "memory") action.run();
    else if (action.kind === "save") {
      const snapshot = currentDraft.current;
      if (!hasOriginalDesignWork(snapshot)) {
        setError("Add a shape idea before saving your design.");
      } else if (save(snapshot, true)) acknowledgeStudioDraft(draftToastId, viewDesigns);
    } else if (originalDesignWorkKey(currentDraft.current) === originalDesignWorkKey(lastSaved.current ?? initial)) depart(action.intent);
    else {
      pauseSave.current = true;
      lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setLeave(action.intent);
    }
  }

  function allowsKeepsake(session: OriginalDesignDraft["shapeSession"], entry: ShapeAttempt) {
    if (session?.selectedId !== entry.id) return false;
    const active = session.attempts.find(({ id }) => id === entry.id);
    const configuration = session.configurations[entry.id];
    return Boolean(active && shapeGeometry(active).assetId === shapeGeometry(entry).assetId && configuration?.memoryPreview &&
      supportsDigitalSignature(selectedOriginalEngravings(configuration) ?? []));
  }

  async function verifyKeepsakeRevision(entry: ShapeAttempt, signal: AbortSignal, persisted = false) {
    await verifyStudioAccount(account, signal);
    signal.throwIfAborted();
    if (pendingOnStage || pendingSurfaceRef.current || !allowsKeepsake(currentDraft.current.shapeSession, entry) ||
      persisted && !allowsKeepsake((readOriginalDesign(backup(), owner, id) ?? readOriginalDesign(localStorage, owner, id))?.draft.shapeSession, entry)) {
      throw new Error("Open the selected design to continue with your Memory.");
    }
  }

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        storedRecord.current = localStorage.getItem(originalDesignStorageKey(owner, id));
        const existing = readOriginalDesign(localStorage, owner, id);
        lastSaved.current = existing?.draft;
        setSaved(existing?.draft);
        const count = Number(localStorage.getItem(quotaKey) ?? 0);
        setUsedAttempts(Math.max(existing?.draft.shapeSession?.attempts.length ?? 0, Number.isInteger(count) ? count : shapeAttemptLimit));
        const recovered = readOriginalDesign(studioBackup(sessionStorage, originalDesignStorageKey(owner, id), storedRecord.current), owner, id);
        if (existing || recovered) {
          let snapshot = (recovered ?? existing)!.draft;
          if (recovered) {
            setRestoredKey(originalDesignWorkKey(snapshot));
            setBackedUp(JSON.stringify(snapshot));
          }
          if (snapshot.shapeSession?.attempts.some(({ status, engine }) => status === "pending" && !engine)) {
            snapshot = { ...snapshot, shapeSession: recoverShapeSession(snapshot.shapeSession) };
          }
          setDraft(snapshot);
        } else if (fromDesigns) setMissingDesign(true);
      } catch {
        setError("The draft could not be read from this device.");
        if (fromDesigns) setMissingDesign(true);
      }
      setReady(true);
    });
    return () => {
      cancelAnimationFrame(frame);
      jobRef.current?.controller.abort();
      jobRef.current = undefined;
    };
  }, [id, owner, setDraft, fromDesigns, quotaKey]);

  function reportConflict(deleted: boolean) {
    setSaveFailed(true);
    setError(deleted ? "This design was deleted on this device. Open My Designs to start a separate design."
      : "This design changed in another Studio view. Open the latest version from My Designs before editing it again.");
  }

  function save(snapshot = currentDraft.current, explicitlySaved = false) {
    if (explicitlySaved && !hasOriginalDesignWork(snapshot) && !lastSaved.current) return false;
    try {
      const storageKey = originalDesignStorageKey(owner, id);
      const raw = localStorage.getItem(storageKey);
      const persisted = readOriginalDesign(localStorage, owner, id);
      // Detect a stale full snapshot, including ordinary choices. Storage is not a distributed lock.
      const storedKey = originalDraftSnapshotKey(persisted?.draft);
      if (raw !== (storedRecord.current ?? null) || storedKey !== originalDraftSnapshotKey(lastSaved.current)) {
        reportConflict(raw === null);
        return false;
      }
      const recovery = backup();
      if (explicitlySaved) {
        saveOriginalDesign(localStorage, owner, id, snapshot, Date.now(), true);
        storedRecord.current = localStorage.getItem(storageKey);
        const checkpoint = readOriginalDesign(localStorage, owner, id);
        if (!checkpoint || originalDraftSnapshotKey(checkpoint.draft) !== originalDraftSnapshotKey(snapshot)) throw new Error();
        lastSaved.current = checkpoint.draft;
        setSaved(checkpoint.draft);
        recovery.removeItem(storageKey);
        setBackedUp(undefined);
        setRestoredKey(undefined);
      } else if (originalDesignWorkKey(snapshot) === originalDesignWorkKey(lastSaved.current ?? initial) &&
        JSON.stringify(snapshot.shapeSession?.configurationCursor) === JSON.stringify(lastSaved.current?.shapeSession?.configurationCursor)) {
        recovery.removeItem(storageKey);
        setBackedUp(undefined);
      } else {
        saveOriginalDesign(recovery, owner, id, snapshot);
        setBackedUp(JSON.stringify(snapshot));
      }
      setSaveFailed(false);
      setError("");
      return true;
    } catch {
      setSaveFailed(true);
      setError("The draft could not be saved. Keep Studio open, free up device storage and try Save draft again.");
      return false;
    }
  }

  const autosave = useEffectEvent(() => {
    if (!pauseSave.current && !jobRef.current && (dirty || moved ? recoveryKey !== backedUp : Boolean(backedUp))) save();
  });
  useEffect(() => {
    if (!ready || leave || pendingOnStage || (!dirty && !moved && !backedUp)) return;
    const timer = window.setTimeout(autosave, 800);
    return () => clearTimeout(timer);
  }, [ready, dirty, moved, recoveryKey, leave, pendingOnStage, backedUp]);

  useEffect(() => {
    if (!ready) return;
    // Save committed draft state only. The workbench still owns unconfirmed edits.
    const href = location.href;
    const persist = () => autosave();
    const hide = () => { if (document.visibilityState === "hidden") persist(); };
    const checkpoint = () => { if (location.href !== href) autosave(); };
    const storage = (event: StorageEvent) => {
      if (event.storageArea === localStorage && (event.key === originalDesignStorageKey(owner, id) || event.key === null)
        && event.newValue !== storedRecord.current) reportConflict(event.newValue === null);
    };
    window.addEventListener("storage", storage);
    window.addEventListener("pagehide", persist);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("popstate", checkpoint);
    return () => {
      window.removeEventListener("pagehide", persist);
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("popstate", checkpoint);
    };
  }, [ready, id, owner]);

  function open(next?: Screen, focus = "creation-title", revealFocus = false) {
    setRevealingRevision(undefined);
    setScreen(next);
    cancelAnimationFrame(screenFocusFrame.current);
    screenFocusFrame.current = requestAnimationFrame(() => {
      const target = document.getElementById(focus);
      target?.focus({ preventScroll: true });
      if (revealFocus && window.matchMedia("(max-width: 999px), (max-height: 639px)").matches) {
        target?.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    });
  }

  function commit(snapshot: OriginalDesignDraft, explicitlySaved = false) {
    if (!save(snapshot, explicitlySaved)) return false;
    setDraft(snapshot);
    return true;
  }

  function changeCreative(update: (state: AtelierCreativeState) => AtelierCreativeState) {
    setDraft((current) => ({ ...current, creative: update(current.creative ?? recoverLegacyCreative(current.brief)) }));
  }

  function reviewIdea(next: AtelierCreativeState, exploratory = draft.exploratory, goToReview = true, answer?: string) {
    const context = refinement ? { ...refinement, direction: answer ?? refinement.direction } : undefined;
    const direction = originalShapeGuidance.guide(next, Boolean(exploratory), context);
    const review = goToReview && direction.ready;
    const shapeSession = review && direction.decision?.status === "READY" ? { ...session, review: { text: direction.decision.prompt, parentId: parent?.id,
      refinementFrom: context?.from, direction: context?.direction, open: true } }
      : session.review ? { ...session, review: { ...session.review, open: false, confirmed: undefined, confirmedContext: undefined } }
        : draft.shapeSession;
    if (!commit({ ...draft, creative: next, exploratory, shapeSession })) return false;
    if (review) {
      setCheckVersion((version) => version + 1);
      open({ kind: "prompt" });
    } else if (screen?.kind !== "manual") {
      setScreen({ kind: "guide", parentId: parent?.id, from: context?.from, direction: context?.direction });
    }
    return true;
  }

  async function generate() {
    if (pauseSave.current || !remaining || !canGenerate || jobRef.current || generationMode === "meshy" && (session.review?.text.length ?? 0) > meshyPromptLimit) return;
    const approvedReview = session.review && confirmShapeReview(session.review, referenceIds);
    if (!approvedReview) return;
    const queued = queueShape({ ...session, review: approvedReview }, id, crypto.randomUUID(), referenceIds,
      generationMode === "meshy" ? "meshy" : undefined);
    const entry = queued?.attempts.at(-1);
    if (!queued || !entry) return;
    const controller = new AbortController();
    const active = { id: entry.id, controller };
    jobRef.current = active;
    const sheet = promptSheet.current;
    if (sheet && typeof sheet.animate === "function" && !prefersReducedMotion()) {
      sheet.inert = true;
      const exit = sheet.animate([{ opacity: 1, transform: "none" }, { opacity: .08, transform: "translateY(8px)" }],
        { duration: motionTiming.fast, easing: motionEasing.exit, fill: "forwards" });
      const cancel = () => exit.cancel();
      controller.signal.addEventListener("abort", cancel, { once: true });
      await exit.finished.catch(() => undefined);
      controller.signal.removeEventListener("abort", cancel);
      sheet.inert = false;
      requestAnimationFrame(cancel);
      if (controller.signal.aborted || jobRef.current !== active) return;
    }
    let nextCount: number;
    try {
      const count = Math.max(Number(localStorage.getItem(quotaKey)), attempts.length, usedAttempts);
      if (!Number.isInteger(count) || count >= shapeAttemptLimit) throw new Error();
      nextCount = count + 1;
    } catch {
      jobRef.current = undefined;
      setError("Couldn’t verify remaining generations. Check device storage and reopen Studio.");
      return;
    }
    const intentions = Object.fromEntries(savedPreferences.map(([label, value]) => [label, value?.slice(0, 250) ?? ""]));
    if (!commit({ ...draft, shapeSession: { ...queued, intentions: { ...queued.intentions, [entry.id]: intentions } } })) {
      jobRef.current = undefined;
      sheet?.querySelector<HTMLElement>("textarea")?.focus({ preventScroll: true });
      return;
    }
    setUsedAttempts(nextCount);
    try { localStorage.setItem(quotaKey, String(nextCount)); }
    catch {
      jobRef.current = undefined;
      setWaitingPaused(true);
      setError("Couldn’t record the generation. Keep Studio open and check device storage.");
      return;
    }
    setForceFailure(false);
    open(undefined);
    await followGeneration(entry, shapes.length, active, true);
  }

  async function followGeneration(entry: ShapeAttempt, index: number, active: Job, submit: boolean) {
    setWaitingPaused(false);
    setGenerationPhase(submit ? "submitting" : "queued");
    const { controller } = active;
    let result: ShapeAttempt;
    try {
      const provider = entry.engine ? meshyGenerationProvider(owner) : fixtureGenerationProvider;
      result = await provider.run(entry, index, controller.signal, forceFailure, submit, (step) => {
        if (jobRef.current === active) setGenerationPhase(step);
      });
      controller.signal.throwIfAborted();
    } catch (cause) {
      if (jobRef.current !== active) return;
      if (entry.engine && !(cause instanceof ShapeReferenceError)) {
        jobRef.current = undefined;
        setWaitingPaused(true);
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "The shape is still being checked.");
        return;
      }
      result = { ...entry, status: controller.signal.aborted ? "cancelled" : "failed",
        ...(cause instanceof ShapeReferenceError && { failureNote: cause.message }) };
    }
    if (jobRef.current !== active) return;
    jobRef.current = undefined;
    try {
      const latest = currentDraft.current;
      const current = latest.shapeSession;
      const settled = current && settleShape(current, id, result);
      if (!settled || settled === current) {
        setError("This attempt is no longer active. The saved shape was preserved.");
        return;
      }
      const shapeSession = result.status === "succeeded"
        ? { ...settled, candidateId: entry.id, review: settled.review && { ...settled.review, open: false } } : settled;
      const snapshot = { ...latest, shapeSession };
      if (!save(snapshot)) {
        setWaitingPaused(true);
        return;
      }
      setDraft(snapshot);
      if (result.status === "succeeded") setPreview(undefined);
      open(result.status === "succeeded" ? { kind: "shape", revisionId: entry.id } : { kind: "recovery" });
      if (result.status === "succeeded") setRevealingRevision(entry.id);
    } catch {
      setWaitingPaused(true);
      setError("The attempt could not be saved. Reload the draft before trying again.");
    }
  }

  const resumeGeneration = useEffectEvent(() => {
    if (!pending?.engine || jobRef.current || generationMode !== "meshy") return;
    const active = { id: pending.id, controller: new AbortController() };
    jobRef.current = active;
    setError("");
    void followGeneration(pending, attempts.indexOf(pending), active, false);
  });
  const pendingId = pending?.id;
  useEffect(() => {
    if (ready && pendingId && !waitingPaused && !viewingSavedWhilePending) resumeGeneration();
  }, [ready, pendingId, waitingPaused, viewingSavedWhilePending, generationMode]);

  function depart(intent: LeaveIntent) {
    if (!hasOriginalDesignWork(currentDraft.current) || originalDesignWorkKey(currentDraft.current) === originalDesignWorkKey(lastSaved.current ?? initial)) {
      try { backup().removeItem(originalDesignStorageKey(owner, id)); } catch { /* No newer work to save. */ }
    }
    pauseSave.current = true;
    setLeave(undefined);
    allowNavigation(() => { void intent.proceed(); });
  }

  function viewDesigns() {
    requestSurfaceAction({ kind: "leave", intent: { href: myDesignsPath, proceed: () => router.push(myDesignsPath) } });
  }

  function restoreSavedDraft() {
    const checkpoint = lastSaved.current;
    if (!checkpoint || jobRef.current || pendingSurfaceRef.current || checkpoint.shapeSession?.attempts.some(item => item.status === "pending")) return false;
    const key = originalDesignStorageKey(owner, id);
    const raw = localStorage.getItem(key);
    if (!raw || raw !== storedRecord.current) {
      reportConflict(!raw);
      return false;
    }
    backup().removeItem(key);
    setBackedUp(undefined);
    setRestoredKey(undefined);
    setSaveFailed(false);
    setError("");
    setVisitedSteps({});
    setPlacementProgress(undefined);
    setViewingSavedWhilePending(false);
    setDraft(checkpoint);
    open(undefined);
    return true;
  }

  function startAnother() {
    const snapshot = currentDraft.current;
    if (hasOriginalDesignWork(snapshot)) {
      if (!save(snapshot, true)) return false;
      acknowledgeStudioDraft(draftToastId, viewDesigns);
    }
    allowNavigation(() => router.push(newOriginalDesignPath()));
    return true;
  }

  function returnToSelected() {
    if (commit({ ...draft, shapeSession: { ...session, candidateId: undefined,
      review: session.review && { ...session.review, open: false } } })) open();
  }

  function selectJourneyStep(step: OriginalStudioStep) {
    if (!selected || pendingOnStage || step === activeStep) return;
    requestSurfaceAction({ kind: "continue", run: () => goToJourneyStep(step) });
  }

  function goToJourneyStep(step: OriginalStudioStep) {
    if (!selected) return;
    cancelAnimationFrame(screenFocusFrame.current);
    setVisitedSteps((previous) => ({ ...previous, [selected.id]: [...new Set([...(previous[selected.id] ?? []), activeStep, step])] }));
    const study = step === "shape";
    setDraft((current) => {
      const existing = current.shapeSession ?? session;
      if (existing.selectedId !== selected.id) return current;
      return { ...current, shapeSession: {
        ...existing, candidateId: undefined, review: viewingSavedWhilePending ? existing.review : existing.review && { ...existing.review, open: false },
        configurationCursor: { revisionId: selected.id, step: study ? configurationStep : step, showShapeStudy: study || undefined },
      } };
    });
    setRevealingRevision(undefined);
    setScreen(study ? { kind: "shape", revisionId: selected.id } : step === "ready" ? { kind: "review" } : undefined);
  }

  function openManual() {
    if (screen?.kind === "manual-saved") {
      open({ kind: "manual", returnTo: screen.returnTo }, "atelier-prompt");
      return;
    }
    const returnTo = phase === "PROMPT_REVIEW" ? { kind: "prompt" as const } : phase === "REFINING" || phase === "GUIDING"
      ? { kind: "guide" as const, parentId, from: refinement?.from, direction: refinement?.direction } : undefined;
    open({ kind: "manual", returnTo }, "atelier-prompt");
  }

  function saveBrief() {
    const latest = currentDraft.current;
    if (!hasOriginalDesignWork(latest)) {
      setError("Add a design idea or reference before saving your brief.");
      return false;
    }
    if (!commit({ ...latest, shapeSession: { ...latest.shapeSession ?? session, localBriefSaved: true } }, true)) return false;
    open({ kind: "manual-saved", returnTo: screen?.kind === "manual" ? screen.returnTo : undefined });
    acknowledgeStudioDraft(draftToastId, viewDesigns);
    return true;
  }

  function backToGuide() {
    const returnTo = screen?.kind === "manual" || screen?.kind === "manual-saved" ? screen.returnTo : undefined;
    open(returnTo ?? { kind: "guide" });
  }

  function removeReference(referenceId: string) {
    const next = removeAtelierReference(creative, referenceId);
    const retained = new Set(next.messages.map(({ id }) => id));
    const indexAfterRemoval = (from?: number) => from === undefined ? undefined :
      creative.messages.slice(0, from).filter(({ id }) => retained.has(id)).length;
    if (commit({ ...draft, creative: next, shapeSession: { ...session, review: session.review &&
      { ...session.review, refinementFrom: indexAfterRemoval(session.review.refinementFrom), confirmed: undefined, confirmedContext: undefined } } })) {
      if (screen?.kind === "guide") setScreen({ ...screen, from: indexAfterRemoval(screen.from) });
      const savedCreative = lastSaved.current?.creative;
      const retainedByDesign = savedCreative?.attachments.some(item => item.id === referenceId) ||
        savedCreative?.messages.some(message => message.attachments?.some(item => item.id === referenceId)) ||
        session.attempts.some(attempt => attempt.referenceIds.includes(referenceId)) ||
        lastSaved.current?.shapeSession?.attempts.some(attempt => attempt.referenceIds.includes(referenceId));
      if (!retainedByDesign) void deleteAtelierReference(owner, referenceId).catch(() => setError("The reference was removed from the brief. Its local file could not be cleared."));
    }
  }

  useLayoutEffect(() => {
    const original = editingIdea && creative.messages.find(({ id }) => id === editingIdea.id);
    const text = editingIdea?.text.trim();
    const changed = original && text !== original.text.trim();
    registerPendingSurface(changed ? { kind: "shape", apply: text && !pending ? saveIdeaEdit : undefined,
      reason: !text ? "Enter your idea before saving." : pending ? "Wait for the active shape study to finish." : undefined,
      discard: () => setEditingIdea(undefined) } : undefined, "idea");
  });

  if (!ready) return <OriginalDesignLoading />;
  if (missingDesign) return <main className="grid min-h-dvh place-content-center justify-items-center gap-4 bg-customer-page px-5 text-center">
    <h1 className="font-serif text-3xl">Draft unavailable</h1>
    <p className="text-customer-muted">{error || "This design could not be found on this device for your account."}</p>
    <Button type="button" variant="customer-primary" size="customer" onClick={viewDesigns}>My Designs</Button>
  </main>;

  const issue = previousAttempt?.status === "failed" ? previousAttempt.failureNote ?? "The shape study couldn’t be created." :
    previousAttempt?.status === "cancelled" ? "The shape study was cancelled." : undefined;
  const needsRefinementQuestion = phase === "REFINING" && refinement && creative.messages.length > refinement.from;
  const generationUnavailable = generationMode === "disabled" || remaining === 0;
  const heading = {
    ENTRY: "What do you imagine?", GUIDING: "Shape design",
    REFINING: "What would you change?", MANUAL_BRIEF: generationUnavailable ? "Keep your idea for later." : "Your design notebook.",
    MANUAL_SAVED: "Your idea is safe.", PROMPT_REVIEW: "Give your idea a form.",
    GENERATING: "Your idea is taking shape.", GENERATION_PREPARATION: "Preparing your 3D preview.",
    GENERATION_RECOVERY: "Your idea is safe.", SHAPE_SELECTION: "Choose your shape",
    WORKBENCH: "Original Design", REVISION_COMPARISON: "Compare your shapes", DESIGN_REVIEW: "Review your design",
  }[phase];
  const preferences = {
    Material: guide.preferences.material || draft.material,
    Finish: guide.preferences.finish || draft.finish,
    Gemstones: guide.preferences.stone || draft.gemstone,
    Cut: guide.preferences.cut,
    Setting: guide.preferences.setting,
    "Stone dimensions": guide.preferences.stoneDimensions,
    "Ring size": guide.preferences.size || draft.size,
    Engraving: guide.preferences.engraving || draft.personalization,
    "Areas of interest": guide.preferences.placement,
  };
  const savedPreferences = Object.entries(preferences).filter(([, value]) => Boolean(value));
  const confirmation = session.review && confirmShapeReview(session.review, referenceIds);
  const mode = requestedPhase === "DESIGN_REVIEW" ? "review" : requestedPhase === "REVISION_COMPARISON" ? "compare" : requestedPhase === "WORKBENCH" ? "configure" : "choose";
  const comparisonPeer = workbenchEntry && [selected, ...shapes.toReversed()].find((item) =>
    item && item.id !== workbenchEntry.id);
  const pair = screen?.kind === "compare" ? screen.pair.map((id) => shapes.find((item) => item.id === id)) : [];
  const hasSelectedPlacements = selected && Boolean(session.configurations[selected.id]?.placements.length);
  function openComparison(entry: ShapeAttempt) {
    if (!comparisonPeer) return;
    const ids = [comparisonPeer.id, entry.id] as const;
    requestSurfaceAction({ kind: "continue", run: () => open({ kind: "compare", revisionId: entry.id, pair: ids }, "atelier-step-heading", true) });
  }
  async function reloadPreview() {
    const url = workbenchEntry && originalShapeModelPath(workbenchEntry);
    if (!url) return;
    try {
      const { clearStudioModelLoad } = await import("@/components/collection/public-ring-canvas");
      clearStudioModelLoad(url);
      setPreview(undefined);
      setPreviewRetry((version) => version + 1);
      setError("");
    } catch {
      setError("The preview could not be reopened. Try again when your connection is available.");
    }
  }
  const studyName = (entry: ShapeAttempt) => `Study ${attempts.indexOf(entry) + 1}`;
  const promptTooLong = generationMode === "meshy" && (session.review?.text.length ?? 0) > meshyPromptLimit;
  const reconstructingReferences = generationMode === "meshy" && referenceIds.length > 0;
  const manual = phase === "MANUAL_BRIEF";
  const activeQuestion = phase === "GUIDING" || needsRefinementQuestion ? shapeDialogueQuestion(guide) : undefined;
  const dialogueActive = Boolean(creative.messages.length || draft.exploratory || phase === "REFINING");
  const floating = canCompose && !manual && !showWorkbench;
  const initialLead = "Start with the shape. You’ll choose metal, stones and engraving later.";
  const firstIdea = creative.messages.find(({ text }) => Boolean(text));
  function editIdea(message: { id: string; text: string }) {
    setBriefOpen(false);
    setEditingIdea({ id: message.id, text: message.text });
  }
  function saveIdeaEdit(): ConfigurationCommit {
    const text = editingIdea?.text.trim();
    if (!editingIdea || !text || pending) return "rejected";
    const index = creative.messages.findIndex(({ id }) => id === editingIdea.id);
    const original = creative.messages[index];
    if (!original) return "rejected";
    if (text === original.text.trim()) { setEditingIdea(undefined); return "unchanged"; }
    const messages = [...creative.messages.slice(0, index), { ...original, text }];
    const ids = new Set(messages.map(({ id }) => id));
    const committedReferences = new Set(messages.flatMap(({ attachments }) => attachments?.map(({ id }) => id) ?? []));
    const draftReferences = [...creative.attachments, ...creative.messages.slice(index + 1).flatMap(({ attachments }) => attachments ?? [])];
    const attachments = [...new Map(draftReferences.filter(({ id }) => !committedReferences.has(id)).map((item) => [item.id, item])).values()].slice(0, 3);
    const preferences = { ...creative.preferences };
    delete preferences.motif;
    delete preferences.style;
    const next = { ...creative, preferences, confirmedRevision: undefined,
      messages, attachments, proposals: creative.proposals?.filter(({ messageId }) => ids.has(messageId)),
      applied: creative.applied.filter((id) => ids.has(id)), retainedPreset: creative.retainedPreset?.filter((id) => ids.has(id)) };
    if (!reviewIdea(next, draft.exploratory, false)) return "rejected";
    setEditingIdea(undefined);
    return "committed";
  }
  function briefSummary(editable = true) {
    return <ShapeBriefSummary idea={firstIdea?.text} referenceCount={guide.references.length}
      motifs={guide.motifs}
      form={guide.describedForm.length ? guide.describedForm : guide.privateDirection ? [guide.privateDirection] : []}
      onEdit={editable && firstIdea && !refinement ? () => editIdea(firstIdea) : undefined} />;
  }
  function acceptComposer(next: AtelierCreativeState) {
    const detail = next.messages.at(-1)?.text.trim();
    if (activeQuestion?.kind === "motif" && activeQuestion.options.find(({ value }) => value === detail)?.id === "unsure") {
      return reviewIdea(setAtelierPreference(next, activeQuestion.id, { status: "undecided" }), draft.exploratory, false);
    }
    if (activeQuestion?.kind === "motif" && detail && detail.length <= 180 && isSafeShapeDirection(detail)) {
      return reviewIdea(setAtelierPreference(next, activeQuestion.id, { status: "confirmed", value: detail }), draft.exploratory, false);
    }
    if (activeQuestion?.kind === "direction" && detail && detail.length <= 180 &&
      (activeQuestion.options.some(({ value }) => value === detail) ||
        /\b(?:silhouette|outline|contour|curve|profile|band|angular|rounded|form|thân|dáng|cong)\b/iu.test(detail) &&
        isSafeShapeDirection(detail))) {
      return reviewIdea(setAtelierPreference(next, activeQuestion.id, { status: "confirmed", value: detail }),
        draft.exploratory, Boolean(refinement), detail);
    }
    return reviewIdea(next, draft.exploratory, Boolean(refinement));
  }
  function renderComposer(inDialogue = false) {
    return <div className={inDialogue ? undefined : styles.composer}>
      <AtelierConversation owner={owner} creative={creative} onChange={changeCreative}
        onAccept={acceptComposer}
        cinematic={{ localGuide: true, floating: inDialogue, onSaveBrief: manual ? saveBrief : undefined,
          referenceByteLimit: generationMode === "meshy" && !manual ? referenceByteLimit : undefined,
          referenceCount: !manual ? guide.references.length : undefined,
          briefReferences: manual && guide.references.length > 0 && <ul className="flex flex-wrap gap-2" aria-label="Saved brief references">
            {guide.references.map((item) => <AtelierAttachmentPreview key={item.id} owner={owner} item={item} onRemove={() => removeReference(item.id)} />)}
          </ul>,
          label: manual ? "Save brief" : phase === "REFINING" ? "Send refinement" : "Send",
          placeholder: activeQuestion || phase === "GUIDING" && dialogueActive ? "Choose an option or write your own answer…" : phase === "REFINING" ? "Add curves, alter the outline…"
            : manual ? "Describe your idea…" : "I imagine a ring inspired by…",
          secondary: <div className={styles.quietActions} data-atelier-idea-actions={inDialogue && floating || undefined}>
            {!dialogueActive && !manual && <Button type="button" variant="customer-secondary" size="customer" onClick={() => reviewIdea(creative, true, false)}>Help me choose a shape</Button>}
            {!dialogueActive && !manual && !creative.draft.trim() &&
              <button type="button" className={styles.quietLink} onClick={() => fillShapeAnswer("A slender band that rises and dips like a wave.")}>Insert example</button>}
            {!dialogueActive && (phase === "ENTRY" || phase === "GUIDING") && <button type="button" className={styles.quietLink} onClick={openManual}>Save brief without 3D</button>}
            {manual && <button type="button" className={styles.quietLink} onClick={backToGuide}>← Back to shape guide</button>}
            {phase === "REFINING" && !showWorkbench && selected && <button type="button" className={styles.quietLink} onClick={returnToSelected}>Cancel refinement</button>}
          </div>,
        }} />
    </div>;
  }
  const briefDialog = Boolean(dialogueActive || firstIdea || guide.references.length || guide.motifs.length || guide.describedForm.length || guide.privateDirection || savedPreferences.length) &&
    <OperationalDialog atelierMotion open={briefOpen} onOpenChange={setBriefOpen} size="selection"
      title="Design brief" description="" contentClassName={styles.studioBriefDialog}
      trigger={<LivingBriefButton />}
      actions={<>
        <Button type="button" variant="customer-tertiary" size="customer"
          onClick={() => { setBriefOpen(false); openManual(); }}>Save brief without 3D</Button>
        <Button type="button" variant="customer-primary" size="customer" onClick={() => setBriefOpen(false)}>Done</Button>
      </>}>
      <div className={styles.studioBriefLayout}><figure className={styles.studioBriefArt}>
        {guide.references.length > 0 ? <ul aria-label="Design brief references">
        {guide.references.map((item) => <AtelierAttachmentPreview key={item.id} owner={owner} item={item} />)}
        </ul> : <Image src="/showcase/atelier/original-sketch.webp" alt="" width={840} height={840} unoptimized />}
        <figcaption>{guide.references.length ? "Reference images" : "Studio sketch · Illustration"}</figcaption>
      </figure><div className={styles.studioBriefCopy}>
      {briefSummary()}
      {savedPreferences.length > 0 && <details className="mt-3 border-t border-ring-primary/15 pt-2">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">Preferences to revisit</summary>
        <dl className={styles.briefFields}>{savedPreferences.map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </details>}
      </div></div>
    </OperationalDialog>;
  const promptPanel = phase === "PROMPT_REVIEW" && session.review && <div className={styles.promptReview} ref={promptSheet}>
          <div className={styles.shapeHeading}>
            <StudioPanelHeading id="creation-title" compact as="h1" accent="ring shape.">Review your</StudioPanelHeading>
            {reconstructingReferences && <p>Review the images used to reconstruct your shape.</p>}
          </div>
          <section className={`${styles.brief} ${styles.shapeBrief}`} aria-label="Shape prompt">
          <label className="grid gap-2 font-semibold">{reconstructingReferences ? "Shape brief (saved locally)" : "Shape description"}
            <textarea className={styles.prompt} rows={3} maxLength={1200} spellCheck value={session.review.text}
              aria-invalid={promptTooLong || !confirmation || undefined} aria-describedby="shape-prompt-limit" onChange={(event) => {
              const text = event.target.value;
              setDraft({ ...draft, shapeSession: { ...session, review: { ...session.review, text, confirmed: undefined, confirmedContext: undefined } } });
            }} />
          </label>
          <p id="shape-prompt-limit" className={styles.note} data-invalid={promptTooLong || undefined}>
            {session.review.text.length} / {generationMode === "meshy" ? meshyPromptLimit : 1200} characters
            {promptTooLong && " · Shorten the shape text before confirming."}
          </p>
          {!confirmation && <p role="status">Describe the ring shape, and add any reference the prompt requires. Keep specifications and private details in your brief.</p>}
          {guide.references.length > 0 && <div className={styles.referenceReview}><h3>Reference images for this study</h3>
            <ul className="flex flex-wrap gap-2" aria-label="References for this study">
              {guide.references.map((item) => <AtelierAttachmentPreview key={item.id} owner={owner} item={item} onRemove={() => removeReference(item.id)} />)}
            </ul>
          </div>}
          {savedPreferences.length > 0 && <>
            <p className={styles.note}>{reconstructingReferences
              ? "You’ll choose material, gemstones, size and engraving in the configuration steps."
              : "Your 3D model will show the ring’s shape. You’ll choose material, gemstones, size and engraving in the configuration steps."}</p>
            <details className={styles.preferences}><summary>Customize later</summary>
              <dl className={styles.briefFields}>{savedPreferences.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            </details>
          </>}
          {(guide.privateNote || guide.privateDirection) && <details><summary>Your private shape note</summary>
            {guide.privateNote && <p className="whitespace-pre-wrap wrap-anywhere">{guide.privateNote}</p>}
            {guide.privateDirection && <p className="mt-2 wrap-anywhere">Chosen direction · {guide.privateDirection}</p>}
            <p className="mt-2">Check the editable prompt for any artistic details you want to include.</p>
          </details>}
          {generationMode !== "disabled" ? <>
            {generationMode === "meshy" && <p className={styles.note}>
              {reconstructingReferences
                ? "This study reconstructs the approved images and may retain details shown in them. The written brief is saved locally. To generate from text, remove the references and review the prompt again. Use clear views of the same bare ring, front first, and share only images you have permission to use."
                : "Only the exact confirmed shape text is sent for this ring-body study."}
            </p>}
            {checkKey && <div className={styles.availability}>
              <p role="status">{availabilityResult?.available ? "Generation is available." : availabilityResult?.message ?? "Checking generation availability…"}</p>
              {availabilityResult?.available === false && <button type="button" className={styles.quietLink} onClick={() => setCheckVersion((version) => version + 1)}>Check again</button>}
            </div>}
            {!remaining && <p className={styles.note}>Generation limit reached.{selected && " You can continue with your selected shape."}</p>}
            {fixturesEnabled && <p className={styles.note}>This study uses a sample shape.</p>}
            {showDemoControls && fixturesEnabled && <details><summary>Demo controls</summary>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={forceFailure} onChange={(event) => setForceFailure(event.target.checked)} /> Simulate a failed attempt
              </label>
            </details>}
          </> : <p role="status">Shape generation is currently unavailable.</p>}
          <footer className={styles.promptActions}>
            <button type="button" className={styles.quietLink} onClick={() => {
              if (commit({ ...draft, shapeSession: { ...session, review: session.review &&
                { ...session.review, open: false, confirmed: undefined, confirmedContext: undefined } } })) {
                open({ kind: "guide", parentId, from: refinement?.from, direction: refinement?.direction }, "atelier-prompt", Boolean(parent));
              }
            }}>← Refine direction</button>
            {generationMode !== "disabled" && <Button type="button" variant="sculptural-studio" size="customer"
              disabled={!confirmation || !remaining || promptTooLong || !canGenerate}
              onClick={() => void generate()}>{fixturesEnabled ? "Confirm & preview sample shape"
                : reconstructingReferences ? "Approve images & reconstruct 3D shape" : "Confirm & generate 3D shape"}</Button>}
            {generationUnavailable && <button type="button" className={styles.quietLink} onClick={openManual}>Save brief without 3D</button>}
          </footer>
          {refinementEntry ? <button type="button" className={`${styles.quietLink} justify-self-start`} onClick={closeRefinement}>Back to shape study</button>
            : selected && <button type="button" className={`${styles.quietLink} justify-self-start`} onClick={returnToSelected}>Return to your design</button>}
        </section></div>;
  const waiting = phase === "GENERATING" || preparingPreview;
  const generationStatus = preparingPreview ? "Loading your preview"
    : !pending?.engine ? "Preparing your demo preview"
    : !canCheckPending ? "Reopen this draft where you started the study"
      : waitingPaused ? "Waiting paused" : generationPhase === "submitting" ? "Submitting confirmed study"
        : generationPhase === "generating" ? "Creating the ring shape" : generationPhase === "retrieving" ? "Preparing your 3D preview" : "Checking your study";
  const generationPanel = (waiting || pendingOnStage && phase === "GENERATION_RECOVERY") && <section className={styles.generation} aria-label="Generation status">
    {waiting && <div className={styles.generationSeal} aria-hidden><span /></div>}
    <div className={styles.generationStatus} role="status">
      <strong key={generationStatus}>{generationStatus}</strong>
      {pending?.engine && waitingPaused && <p>Your study may still be running. Check again when you’re ready.</p>}
    </div>
    {pending && canCheckPending && (waitingPaused ? <Button type="button" variant="customer-secondary" size="customer"
      onClick={() => setWaitingPaused(false)}>Check existing attempt</Button> :
      <Button type="button" variant="customer-secondary" size="customer" onClick={() => jobRef.current?.controller.abort()}>
        {pending?.engine ? "Pause waiting" : "Cancel attempt"}
      </Button>)}
    {selected && pending?.engine && (waitingPaused || !canCheckPending) && <button type="button" className={styles.quietLink}
      onClick={() => { setViewingSavedWhilePending(true); open({ kind: "shape", revisionId: selected.id }); }}>Return to selected shape</button>}
  </section>;
  const recovery = phase === "GENERATION_RECOVERY" && !pendingOnStage && <section className={`${styles.brief} ${styles.recovery}`} aria-label="Shape recovery">
    <p role="status">{failedPreview ? "This model couldn’t be displayed." : issue ?? "The study couldn’t be completed."}</p>
    {(!remaining || selected) && <p className={styles.note}>
      {!remaining && "Generation limit reached. "}{selected && "You can continue with your selected shape."}
    </p>}
    <footer className={styles.promptActions}>
      {session.review && <button type="button" className={styles.quietLink} onClick={() => open({ kind: "prompt" })}>Review shape direction</button>}
      {failedPreview && <Button type="button" variant="sculptural-studio" size="customer" onClick={() => void reloadPreview()}>Load this model again</Button>}
      {refinementEntry && showWorkbench && <button type="button" className={styles.quietLink} onClick={closeRefinement}>Back to shape study</button>}
      {selected && selected.id !== workbenchEntry?.id && <button type="button" className={styles.quietLink} onClick={returnToSelected}>Return to your design</button>}
      {!remaining && <button type="button" className={styles.quietLink} onClick={openManual}>Save brief without 3D</button>}
    </footer>
  </section>;
  const lead = phase === "REFINING" ? "Describe a new contour or motif."
    : manual ? generationUnavailable ? remaining === 0 ? "This design has used its three shape studies. Keep your idea in a private brief."
      : "Shape generation is unavailable right now. You can still save your idea privately." : "Capture a shape or inspiration to revisit later."
    : phase === "MANUAL_SAVED" ? "Your brief is saved on this device. It stays private until you choose to share it." : undefined;
  const shapeNeedsAttention = phase === "GENERATION_RECOVERY";
  const shapeSummary = shapeNeedsAttention ? remaining ? "Study needs attention" : "Generation limit reached"
    : selected ? "Shape selected"
    : waiting ? "Preparing your study" : viewed ? "Choose a shape" : undefined;
  const inStageRefinement = showWorkbench && refinementEntry;
  const refinementPanel = inStageRefinement && phase === "REFINING" ? {
    view: phase,
    title: "Refine this shape.",
    content: <FloatingDialogue owner={owner} messages={creative.messages.slice(refinement?.from ?? creative.messages.length)}
      active compact guide={<DesignGuideMessage question={activeQuestion} ready={false} value={creative.draft}
        onAnswer={fillShapeAnswer} onReview={() => reviewIdea(creative)} />}>
      {renderComposer(true)}
    </FloatingDialogue>,
  } : undefined;
  const shapeError = error && <p role="alert" data-studio-feedback="error">{error}</p>;
  const dialoguePanel = !floating && <div className={styles.shapePhase}>
    {phase !== "PROMPT_REVIEW" && <StudioPanelHeading id="creation-title" compact as="h1" eyebrow="Shape design">{heading}</StudioPanelHeading>}
    {shapeError}
    {lead && <p data-atelier-subtitle>{lead}</p>}
    {promptPanel}{generationPanel}{recovery}{manual && renderComposer()}
    {phase === "MANUAL_SAVED" && <div className={styles.actions}>
      <Button type="button" variant="sculptural-studio" size="customer" onClick={openManual}>Open brief</Button>
      <button type="button" className={styles.quietLink} onClick={viewDesigns}>View My Designs</button>
      <button type="button" className={styles.quietLink} onClick={backToGuide}>Back to shape guide</button>
    </div>}
  </div>;

  function fillShapeAnswer(value: string) {
    changeCreative((state) => ({ ...state, draft: value }));
    document.getElementById("atelier-prompt")?.focus({ preventScroll: true });
  }

  function closeRefinement() {
    if (!inStageRefinement || pendingOnStage) return;
    const review = session.review;
    if (review?.open && review.parentId === inStageRefinement.id &&
      !commit({ ...draft, shapeSession: { ...session, review: { ...review, open: false } } })) return;
    open({ kind: "shape", revisionId: inStageRefinement.id }, phase === "REFINING" ? "refine-visible-shape" : "atelier-step-heading", true);
  }

  return <StudioShell data-luminous-atelier="" data-design-origin="CREATE_FROM_SCRATCH" data-creation-state={phase}
    data-design-step={activeStep} data-shape-station="" data-atelier-scene={layout} className={styles.root}
    header={<AtelierHeader back={fromDesigns ? { href: myDesignsHref({ resume: true }), label: "My Designs" } : { href: "/design", label: "Studio entry" }}
      designTitle={<InlineDesignTitle key={pending ? "generating" : "editing"} title={draft.title} onRename={pending ? undefined : (title) => {
        setDraft((current) => ({ ...current, title }));
      }} />}
      draftState={saveFailed ? "failed" : dirty || surfacePending ? "unsaved" : saved ? "saved" : undefined}
      status={dirty && backedUp === recoveryKey && !saveFailed && !surfacePending && restoredKey === workKey ? "Progress restored" : undefined}
      saveDisabled={!dirty && !surfacePending}
      onRestore={saved && dirty && !surfacePending && !pending && !saved.shapeSession?.attempts.some(item => item.status === "pending")
        ? restoreSavedDraft : undefined}
      onSave={() => requestSurfaceAction({ kind: "save" })}
      onNew={phase === "ENTRY" || pending || manual ? undefined : () => requestSurfaceAction({
        kind: "continue", run: () => hasOriginalDesignWork(currentDraft.current) ? setNewWorkspace(true) : startAnother(),
      })} />}
    progress={<StudioProgress architectural current={activeStep} steps={originalStudioSteps}
      variant="workbench"
      mobileLabels={shapeRulerLabels}
      values={{ ...configurationProgress?.values, shape: shapeSummary }}
      visited={selected && visitedSteps[selected.id]}
      statuses={{ ...configurationProgress?.statuses, shape: shapeNeedsAttention ? "attention" : selected ? "completed" : "pending" }}
      onSelect={selectJourneyStep} disabled={(step) => !visibleWorkbench || Boolean(pendingOnStage) || (!selected && step !== "shape")} />}>
    <StudioScene scene={visibleWorkbench ? "workbench" : "dialogue"}>
      {visibleWorkbench ? <h1 id="creation-title" className="sr-only" tabIndex={-1}>{heading}</h1>
        : <FloatingDialogue owner={owner} messages={creative.messages} active={dialogueActive || !floating} compact={false}
          view={floating ? "dialogue" : phase} panel={dialoguePanel} notice={shapeError}
          onEdit={refinement ? undefined : editIdea} briefPreview={briefSummary(false)} brief={briefDialog}
          introduction={<div className={styles.shapeHeading}>
            <StudioPanelHeading id="creation-title" accent="imagine?">What do you</StudioPanelHeading>
            <p>{initialLead}</p>
          </div>}
          guide={<DesignGuideMessage key={`${creative.messages.at(-1)?.id}:${activeQuestion?.id ?? guide.ready}`}
            question={activeQuestion} ready={guide.ready && !activeQuestion} value={creative.draft}
            form={guide.references.length || refinement ? undefined : guide.describedForm}
            onAnswer={fillShapeAnswer} onReview={() => reviewIdea(creative)} />}>
          {floating && renderComposer(true)}
        </FloatingDialogue>}
      <div hidden={!visibleWorkbench && !preparingPreview} className={visibleWorkbench ? "flex min-h-0 min-w-0 flex-1 flex-col" : undefined}>
        {workbenchEntry && !failedPreview && <SculpturalWorkbench key={previewRetry} entry={workbenchEntry} ownerScope={owner} mode={mode}
          quoteRequest={mode === "review" ? quoteForDraft?.(draft, href => depart({ href, proceed: () => router.push(href) })) : undefined}
          keepsake={selected === workbenchEntry ? { owner, design: id, revision: `${workbenchEntry.id}:${assetId}`,
            guardAction: (timing, run) => requestSurfaceAction({ kind: "memory", timing, run }),
            verify: (signal) => verifyKeepsakeRevision(workbenchEntry, signal, true),
            ensureDesign: async (signal) => {
              await verifyKeepsakeRevision(workbenchEntry, signal);
              return save() ? id : undefined;
            },
          } : undefined}
          title={draft.title}
          workspaceError={error || undefined}
          configuration={session.configurations[workbenchEntry.id] ?? emptyShapeConfiguration}
          intentions={session.intentions?.[workbenchEntry.id]}
          update={changeConfiguration}
          onPendingEdit={registerPendingSurface}
          guardSurfaceChange={(run) => requestSurfaceAction({ kind: "continue", run })}
          step={configurationStep}
          onStep={selectJourneyStep}
          onPlacementProgress={setPlacementProgress}
          onPreviewState={setPreview}
          preparing={preparingPreview}
          onSaveReview={!dirty && !surfacePending ? undefined : () => requestSurfaceAction({ kind: "continue", run: () => {
            const latest = currentDraft.current;
            const current = latest.shapeSession;
            if (current?.selectedId !== workbenchEntry.id) {
              setError("The selected shape changed. Open Shape design and select the shape you want to save.");
              return false;
            }
            const snapshot = { ...latest, shapeSession: { ...current, reviewedId: workbenchEntry.id } };
            if (!commit(snapshot, true)) return false;
            acknowledgeStudioDraft(draftToastId, viewDesigns);
            return true;
          } })}
          reveal={mode === "choose" && revealingRevision === workbenchEntry.id}
          shapePanel={refinementPanel}
          studyBrief={<OperationalDialog key={workbenchEntry.id} atelierMotion size="selection" contentClassName={styles.studioBriefDialog}
            trigger={<button type="button" className={styles.quietLink}>View design brief</button>}
            title={`${studyName(workbenchEntry)} · Design brief`} description="">
            <div className={styles.studioBriefLayout}><figure className={styles.studioBriefArt}>
            {workbenchEntry.referenceIds.length > 0 ? <ul aria-label="Study references">
              {workbenchEntry.referenceIds.map((referenceId, index) => {
                const reference = guide.references.find((item) => item.id === referenceId);
                return reference ? <AtelierAttachmentPreview key={referenceId} owner={owner} item={reference} />
                  : <li key={referenceId}>Reference {index + 1} unavailable on this device</li>;
              })}
            </ul> : <Image src="/showcase/atelier/original-sketch.webp" alt="" width={840} height={840} unoptimized />}
            <figcaption>{workbenchEntry.referenceIds.length ? "Reference images" : "Studio sketch · Illustration"}</figcaption>
            </figure><div className={styles.studioBriefCopy}>
            <h3>Shape description</h3>
            {workbenchEntry.prompt.trim() ? <p className="whitespace-pre-wrap wrap-anywhere">{workbenchEntry.prompt}</p> : <p>No description was saved for this study.</p>}
            </div></div>
          </OperationalDialog>}
          generationsLeft={generationMode === "disabled" ? undefined : remaining}
          revisions={mode === "compare" && screen?.kind === "compare" ? <div className={styles.comparison}>
            <p className={styles.note}>Rotate or zoom either study. The other opens at the same angle and relative zoom.</p>
            {pair[0] && pair[1] && shapeGeometry(pair[0]).assetId === shapeGeometry(pair[1]).assetId &&
              <p className={styles.note}>These studies use the same preview model.</p>}
            <div role="group" aria-label="Compare shape studies A and B" className={styles.revisions}>
              {pair.map((item, index) => item && <button key={item.id} type="button" aria-pressed={workbenchEntry.id === item.id}
                onClick={() => setScreen({ ...screen, revisionId: item.id })}>
                <b>{index === 0 ? "A" : "B"}</b> {studyName(item)}{item === selected ? " · Selected" : ""}
              </button>)}
            </div>
          </div> : mode === "choose" && shapes.length > 1 && <div role="group" aria-label="Previous shape studies" className={styles.revisions}>
              {shapes.map((item) => <button key={item.id} type="button" aria-pressed={workbenchEntry.id === item.id}
                onClick={() => {
                  setRevealingRevision(undefined);
                  setScreen({ kind: "shape", revisionId: item.id });
                }}>
                {studyName(item)}{item === selected ? " · Selected" : ""}
              </button>)}
            </div>}
          stageActions={viewingSavedWhilePending && <button type="button" className={styles.quietLink} onClick={() => requestSurfaceAction({ kind: "continue", run: () => {
              if (dirty && !save()) return;
              setViewingSavedWhilePending(false);
              setWaitingPaused(!canCheckPending);
              open();
            } })}>Check pending study</button>}
          footer={refinementPanel ? (!pendingOnStage ? () => <StudioActionRow><StudioActionButton intent="secondary" back
            onClick={closeRefinement}>Back to shape study</StudioActionButton></StudioActionRow> : undefined)
            : (mode === "choose" || mode === "compare") ? (previewReady) => <div className={styles.shapeActions}>
            {hasSelectedPlacements && workbenchEntry !== selected && <p className={styles.statusNote}>
              Gemstones stay with the shape you placed them on. Review their positions if you choose this shape.
            </p>}
            <StudioActionRow className={styles.shapeStudyActions}>
              {mode === "choose" && generationMode !== "disabled" && !pending && remaining > 0 &&
                <StudioActionButton id="refine-visible-shape" intent="secondary" back disabled={!previewReady}
                  onClick={() => requestSurfaceAction({ kind: "continue", run: () => {
                    open({ kind: "guide", parentId: workbenchEntry.id, from: creative.messages.length }, "atelier-prompt", true);
                  } })}>Refine shape</StudioActionButton>}
              {workbenchEntry === selected ? <StudioActionButton
                onClick={() => selectJourneyStep(configurationStep)}>Continue configuration</StudioActionButton>
                : <StudioActionButton disabled={!previewReady} onClick={() => {
                  const next = selectOriginalShape(session, workbenchEntry.id);
                  if (next !== session && commit({ ...draft, shapeSession: next })) {
                    open(undefined, "atelier-step-heading", true);
                  }
                }}>Use this shape</StudioActionButton>}
              {comparisonPeer && mode !== "compare" && <button type="button" className={styles.link}
                onClick={() => openComparison(workbenchEntry)}>Compare shapes</button>}
              {mode === "compare" && <button type="button" className={styles.link} onClick={() => open({ kind: "shape", revisionId: workbenchEntry.id })}>Close comparison</button>}
              {selected && selected !== workbenchEntry && <button type="button" className={styles.quietLink}
                onClick={() => open({ kind: "shape", revisionId: selected.id }, "atelier-step-heading", true)}>Return to selected shape</button>}
            </StudioActionRow>
          </div> : undefined} />}
      {visibleWorkbench && draft.previews?.revisions.length && !pending ? <details className={styles.history}>
        <summary>Earlier illustrative studies</summary>
        <div className={styles.artifacts}><AtelierArtifactImage artifact={{ kind: "concept-image", id: "legacy", src: "/showcase/atelier/original-sketch.webp" }}
          label={`${draft.previews.revisions.length} earlier studies share this sample sketch`} /></div>
      </details> : null}
      </div>
    </StudioScene>
    <AtelierNewDesignDialog open={newWorkspace} onClose={() => setNewWorkspace(false)} onContinue={startAnother} />
    <OperationalDialog atelierMotion open={Boolean(editingIdea)} onOpenChange={(shown) => { if (!shown) setEditingIdea(undefined); }}
      size="input" title="Edit your idea"
      description="Later answers will reopen in this dialogue. Your uploaded references and selected shape stay available."
      actions={<>
        <Button type="button" variant="customer-primary" size="customer" disabled={!editingIdea?.text.trim()} onClick={saveIdeaEdit}>Save changes</Button>
        <Button type="button" variant="customer-tertiary" size="customer" onClick={() => setEditingIdea(undefined)}>Cancel</Button>
      </>}>
      <label className="grid gap-2 text-sm font-semibold">Your idea
        <textarea className={styles.prompt} rows={4} maxLength={1200} value={editingIdea?.text ?? ""}
          onChange={(event) => setEditingIdea((current) => current && { ...current, text: event.target.value })} />
      </label>
    </OperationalDialog>
    {pendingEditDialog}
    <StudioLeaveDialog open={Boolean(leave)} mode={saved ? "saved" : "unfinished"} busy={false} canKeepDraft error={error || (pending ? "A shape is still processing. Leaving may interrupt it. Used generations won’t be restored." : undefined)}
      onClose={() => { pauseSave.current = false; setLeave(undefined); }} onCheckCart={() => {}}
      onDraft={() => {
        if (!leave || !save(currentDraft.current, true)) return;
        acknowledgeStudioDraft(draftToastId, viewDesigns);
        depart(leave);
      }} onDiscard={() => {
        if (!leave) return;
        try { backup().removeItem(originalDesignStorageKey(owner, id)); }
        catch { setError("Couldn’t clear this tab’s backup. Keep editing and retry."); return; }
        jobRef.current?.controller.abort();
        jobRef.current = undefined;
        setDraft(saved ?? initial);
        depart(leave);
      }} restoreFocus={() => lastFocus.current?.focus({ preventScroll: true })} />
  </StudioShell>;

  function changeConfiguration(edit: ShapeConfigurationEdit, expected?: ShapeConfiguration): ConfigurationCommit {
    if (!viewed || viewed !== selected || mode !== "configure") return "rejected";
    const latest = currentDraft.current;
    const activeSession = latest.shapeSession ?? initialShapeSession;
    const currentRevision = activeSession.attempts.find(({ id }) => id === viewed.id);
    if (activeSession.selectedId !== viewed.id || !currentRevision ||
      shapeGeometry(currentRevision).assetId !== shapeGeometry(viewed).assetId) return "rejected";
    const current = activeSession.configurations[viewed.id] ?? emptyShapeConfiguration;
    if (expected && current !== expected) return "rejected";
    const proposed = edit(current);
    if (proposed === current || JSON.stringify(proposed) === JSON.stringify(current)) return "unchanged";
    const updated = updateOriginalShapeConfiguration(activeSession, viewed.id, () => proposed);
    if (updated === activeSession) return "rejected";
    const snapshot = { ...latest, shapeSession: updated };
    setDraft(snapshot);
    return "committed";
  }

}
