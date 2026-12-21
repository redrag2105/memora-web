"use client";

import { useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { emptyAtelierBrief } from "@/lib/catalog/atelier-brief";
import { recoverLegacyCreative, removeAtelierReference, setAtelierPreference, setAtelierPreferenceDraft, type AtelierCreativeState } from "@/lib/catalog/atelier-creative-state";
import { deleteAtelierReference } from "@/lib/catalog/atelier-reference-storage";
import { hasOriginalDesignWork, originalDesignWorkKey, originalDraftSnapshotKey, readOriginalDesign, saveOriginalDesign, untitledOriginalDesign, type OriginalDesignDraft } from "@/lib/catalog/original-design-draft";
import { confirmShapeReview, emptyShapeConfiguration, hasShapeConfirmation, initialShapeSession, originalStudioSteps, queueShape, recoverShapeSession, selectOriginalShape, settleShape, shapeAttemptLimit, shapeGeometry, type OriginalStudioStep, type ShapeAttempt, type ShapeConfiguration } from "@/lib/catalog/original-shape-session";
import { isShapePrompt, localShapeGuide } from "@/lib/catalog/shape-guide";
import { checkGenerationReferences, checkShapeAvailability, fixtureGenerationProvider, meshyGenerationProvider, ShapeReferenceError } from "@/lib/catalog/shape-generation-client";
import { meshyPromptLimit, referenceByteLimit, type GenerationResponse, type ShapeGenerationMode } from "@/lib/catalog/shape-generation";
import { AtelierHeader, AtelierNewDesignDialog } from "./atelier-shell";
import { OriginalDesignLoading } from "./atelier-creative";
import { AtelierConversation } from "./atelier-conversation";
import { AtelierAttachmentPreview } from "./atelier-attachments";
import { GuidedQuestion } from "./atelier-guidance";
import { AtelierArtifactImage, originalConfigurationProgress, SculpturalWorkbench, type OriginalPlacementProgress } from "./private-shape-workbench";
import { StudioProgress } from "./editorial/studio-navigation";
import { StudioOwnerContext } from "./use-studio-owner";
import { StudioLeaveDialog } from "./editorial/studio-save";
import styles from "./ivory-creation.module.css";

const initial: OriginalDesignDraft = { title: "", profile: "", material: "", gemstone: "", brief: emptyAtelierBrief };
const newDesign = () => `/design/new/${crypto.randomUUID()}`;
type CreativeScreen = { kind: "guide"; parentId?: string; from?: number; direction?: string } | { kind: "prompt" | "review" } |
  { kind: "shape"; revisionId: string } | { kind: "compare"; revisionId: string; pair: readonly [string, string] };
type Screen = CreativeScreen | { kind: "manual" | "manual-saved"; returnTo?: CreativeScreen };
type Job = { id: string; controller: AbortController };

export function OriginalDesignWorkspace({ id, generationMode }: { id: string; generationMode: ShapeGenerationMode }) {
  const session = useContext(StudioOwnerContext);
  const owner = session?.owner?.accountId ? session.owner.key : undefined;
  return owner ? <OriginalDraft key={`${owner}:${id}`} id={id} owner={owner} generationMode={generationMode} /> : <OriginalDesignLoading />;
}

function OriginalDraft({ id, owner, generationMode }: { id: string; owner: string; generationMode: ShapeGenerationMode }) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState<OriginalDesignDraft>();
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<Screen>();
  const [placementProgress, setPlacementProgress] = useState<OriginalPlacementProgress>();
  const [error, setError] = useState("");
  const [forceFailure, setForceFailure] = useState(false);
  const [generationPhase, setGenerationPhase] = useState<GenerationResponse["phase"]>();
  const [waitingPaused, setWaitingPaused] = useState(false);
  const [viewingSavedWhilePending, setViewingSavedWhilePending] = useState(false);
  const fixturesEnabled = generationMode === "fixture";
  const [leave, setLeave] = useState<LeaveIntent>();
  const [newWorkspace, setNewWorkspace] = useState(false);
  const [revealedRevision, setRevealedRevision] = useState<string>();
  const [otherQuestion, setOtherQuestion] = useState<string>();
  const [checkVersion, setCheckVersion] = useState(0);
  const [availability, setAvailability] = useState<{ key: string; available: boolean; message?: string }>();
  const pauseSave = useRef(false);
  const lastFocus = useRef<HTMLElement | null>(null);
  const jobRef = useRef<Job>(undefined);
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
  const guide = localShapeGuide.guide(creative, Boolean(draft.exploratory), refinement);
  const referenceIds = guide.references.map(({ id }) => id);
  const viewed = screen?.kind === "shape" || screen?.kind === "compare"
    ? shapes.find(({ id }) => id === screen.revisionId)
    : (!screen && shapes.find(({ id }) => id === session.candidateId)) || selected || shapes.at(-1);
  const phase = pendingOnStage ? "GENERATING" : screen?.kind === "guide" ? parent ? "REFINING" : guide.hasIdea || creative.attachments.length ? "GUIDING" : "ENTRY"
    : screen?.kind === "manual" ? "MANUAL_BRIEF" : screen?.kind === "manual-saved" ? "MANUAL_SAVED" : screen?.kind === "prompt" ? "PROMPT_REVIEW"
    : screen?.kind === "review" && selected ? "DESIGN_REVIEW" : screen?.kind === "compare" && viewed ? "REVISION_COMPARISON"
    : screen?.kind === "shape" && viewed ? "SHAPE_SELECTION"
    : !screen && session.review?.open && !viewingSavedWhilePending ? "PROMPT_REVIEW"
    : !screen && viewed && viewed.id === session.candidateId ? "SHAPE_SELECTION"
    : !screen && selected && session.configurationCursor?.showShapeStudy ? "SHAPE_SELECTION"
    : !screen && selected && configurationStep === "ready" ? "DESIGN_REVIEW"
    : selected ? "WORKBENCH" : viewed ? "SHAPE_SELECTION" : session.localBriefSaved ? "MANUAL_SAVED" : session.review ? "PROMPT_REVIEW"
    : guide.hasIdea || creative.attachments.length ? "GUIDING" : "ENTRY";
  const shapeTask = phase === "REFINING" || phase === "PROMPT_REVIEW" || phase === "GENERATING";
  const workbenchEntry = shapeTask ? selected ?? parent : viewed;
  const layout = workbenchEntry && (shapeTask || phase === "WORKBENCH" || phase === "SHAPE_SELECTION" ||
    phase === "REVISION_COMPARISON" || phase === "DESIGN_REVIEW") ? "workbench" : "creation";
  const showWorkbench = layout === "workbench" && workbenchEntry;
  const activeStep: OriginalStudioStep = phase === "WORKBENCH" || phase === "DESIGN_REVIEW" ? configurationStep : "shape";
  const configurationProgress = selected && originalConfigurationProgress(
    session.configurations[selected.id] ?? emptyShapeConfiguration, session.reviewedId === selected.id,
    placementProgress?.revisionId === selected.id ? placementProgress : undefined,
  );
  const canCompose = phase === "ENTRY" || phase === "GUIDING" || phase === "REFINING" || phase === "MANUAL_BRIEF";
  const remaining = shapeAttemptLimit - attempts.length;
  const referenceKey = referenceIds.join(",");
  const checkKey = generationMode === "meshy" && ready && phase === "PROMPT_REVIEW" && remaining > 0
    ? `${checkVersion}:${attempts.length}:${referenceKey}` : undefined;
  const availabilityResult = availability?.key === checkKey ? availability : undefined;
  const canGenerate = fixturesEnabled || availabilityResult?.available === true;
  useEffect(() => {
    if (!checkKey) return;
    const controller = new AbortController();
    void Promise.all([
      checkShapeAvailability(id, controller.signal),
      checkGenerationReferences(owner, referenceKey ? referenceKey.split(",") : []),
    ]).then(([result]) => {
      if (!controller.signal.aborted) setAvailability({ key: checkKey, ...result });
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setAvailability({ key: checkKey, available: false,
        message: cause instanceof ShapeReferenceError ? cause.message : "A reference could not be opened. Remove it and attach it again." });
    });
    return () => controller.abort();
  }, [checkKey, id, owner, referenceKey]);
  const workKey = originalDesignWorkKey(draft);
  const dirty = workKey !== originalDesignWorkKey(saved ?? initial);
  const allowNavigation = useDirtyNavigation({
    dirty, unload: dirty, storefront: true,
    onLeave(intent) {
      pauseSave.current = true;
      lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setLeave(intent);
    },
  });

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const existing = readOriginalDesign(localStorage, owner, id);
        if (existing) {
          let snapshot = existing.draft;
          if (snapshot.shapeSession?.attempts.some(({ status, engine }) => status === "pending" && !engine)) {
            snapshot = { ...snapshot, shapeSession: recoverShapeSession(snapshot.shapeSession) };
            saveOriginalDesign(localStorage, owner, id, snapshot);
          }
          setDraft(snapshot);
          setSaved(snapshot);
        }
      } catch {
        setError("The draft could not be read from this device.");
      }
      setReady(true);
    });
    return () => {
      cancelAnimationFrame(frame);
      jobRef.current?.controller.abort();
      jobRef.current = undefined;
    };
  }, [id, owner]);

  function save(snapshot = draft) {
    try {
      const persisted = readOriginalDesign(localStorage, owner, id)?.draft;
      // Detect a stale full snapshot, including ordinary choices. Storage is not a distributed lock.
      if (originalDraftSnapshotKey(persisted) !== originalDraftSnapshotKey(saved)) {
        setError("This design changed in another Studio view. Reload the draft before continuing.");
        return false;
      }
      saveOriginalDesign(localStorage, owner, id, snapshot);
      setSaved(hasOriginalDesignWork(snapshot) ? snapshot : undefined);
      setError("");
      return true;
    } catch {
      setError("The draft could not be saved. Keep Studio open to retain your work.");
      return false;
    }
  }

  const autosave = useEffectEvent(() => { if (!pauseSave.current && dirty && !jobRef.current) save(); });
  useEffect(() => {
    if (!ready || !dirty || leave || pendingOnStage) return;
    const persist = () => autosave();
    const hide = () => { if (document.visibilityState === "hidden") persist(); };
    const timer = window.setTimeout(persist, 420);
    window.addEventListener("pagehide", persist);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", persist);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [ready, dirty, workKey, leave, pendingOnStage]);

  function open(next?: Screen, focus = "creation-title", revealFocus = false) {
    setScreen(next);
    requestAnimationFrame(() => {
      const target = document.getElementById(focus);
      target?.focus({ preventScroll: true });
      if (revealFocus && window.matchMedia("(max-width: 767px), (max-height: 559px)").matches) {
        target?.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    });
  }

  function commit(snapshot: OriginalDesignDraft) {
    if (!save(snapshot)) return false;
    setDraft(snapshot);
    return true;
  }

  function changeCreative(update: (state: AtelierCreativeState) => AtelierCreativeState) {
    setDraft((current) => ({ ...current, creative: update(current.creative ?? recoverLegacyCreative(current.brief)) }));
  }

  function reviewIdea(next: AtelierCreativeState, exploratory = draft.exploratory, goToReview = true, answer?: string) {
    const context = refinement ? { ...refinement, direction: answer ?? refinement.direction } : undefined;
    const direction = localShapeGuide.guide(next, Boolean(exploratory), context);
    const review = goToReview && direction.ready;
    const shapeSession = review ? { ...session, review: { text: direction.prompt, parentId: parent?.id,
      refinementFrom: context?.from, direction: context?.direction, open: true } } : draft.shapeSession;
    if (!commit({ ...draft, creative: next, exploratory, shapeSession })) return false;
    if (review) { setOtherQuestion(undefined); setCheckVersion((version) => version + 1); }
    if (screen?.kind !== "manual") open(review ? { kind: "prompt" } : {
      kind: "guide", parentId: parent?.id, from: context?.from, direction: context?.direction,
    });
    return true;
  }

  async function generate() {
    if (!canGenerate || jobRef.current || generationMode === "meshy" && (session.review?.text.length ?? 0) > meshyPromptLimit) return;
    const queued = queueShape(session, id, crypto.randomUUID(), referenceIds, generationMode === "meshy" ? "meshy" : undefined);
    const entry = queued?.attempts.at(-1);
    if (!queued || !entry) return;
    const controller = new AbortController();
    const active = { id: entry.id, controller };
    jobRef.current = active;
    const intentions = Object.fromEntries(savedPreferences.map(([label, value]) => [label, value?.slice(0, 250) ?? ""]));
    if (!commit({ ...draft, shapeSession: { ...queued, intentions: { ...queued.intentions, [entry.id]: intentions } } })) {
      jobRef.current = undefined;
      return;
    }
    setForceFailure(false);
    await followGeneration(entry, queued.attempts.length - 1, active, true);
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
      const latest = readOriginalDesign(localStorage, owner, id)?.draft;
      const current = latest?.shapeSession;
      const settled = current && settleShape(current, id, result);
      if (!latest || !settled || settled === current) {
        if (latest) { setDraft(latest); setSaved(latest); }
        setError("This attempt is no longer active. The saved shape was preserved.");
        return;
      }
      const shapeSession = result.status === "succeeded"
        ? { ...settled, candidateId: entry.id, review: settled.review && { ...settled.review, open: false } } : settled;
      const snapshot = { ...latest, shapeSession };
      saveOriginalDesign(localStorage, owner, id, snapshot);
      setDraft(snapshot);
      setSaved(snapshot);
      if (result.status === "succeeded" && !settled.selectedId && !entry.parentId) setRevealedRevision(entry.id);
      open(result.status === "succeeded" ? { kind: "shape", revisionId: entry.id } : { kind: "prompt" });
    } catch {
      setDraft((previous) => ({ ...previous, shapeSession: recoverShapeSession(previous.shapeSession ?? session) }));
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
    setLeave(undefined);
    allowNavigation(() => { void intent.proceed(); });
  }

  function startAnother() {
    if (dirty && !save()) return;
    setNewWorkspace(false);
    allowNavigation(() => router.push(newDesign()));
  }

  function returnToSelected() {
    if (commit({ ...draft, shapeSession: { ...session, candidateId: undefined,
      review: session.review && { ...session.review, open: false } } })) open();
  }

  function selectJourneyStep(step: OriginalStudioStep) {
    if (!selected || pendingOnStage || step === activeStep) return;
    const study = step === "shape";
    setDraft((current) => {
      const existing = current.shapeSession ?? session;
      if (existing.selectedId !== selected.id) return current;
      return { ...current, shapeSession: {
        ...existing, candidateId: undefined, review: viewingSavedWhilePending ? existing.review : existing.review && { ...existing.review, open: false },
        configurationCursor: { revisionId: selected.id, step: study ? configurationStep : step, showShapeStudy: study || undefined },
      } };
    });
    open(study ? { kind: "shape", revisionId: selected.id } : step === "ready" ? { kind: "review" } : undefined,
      "atelier-step-heading", true);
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
    if (commit({ ...draft, shapeSession: { ...session, localBriefSaved: true } })) {
      open({ kind: "manual-saved", returnTo: screen?.kind === "manual" ? screen.returnTo : undefined });
    }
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
      void deleteAtelierReference(owner, referenceId).catch(() => setError("The reference was removed from the brief. Its local file could not be cleared."));
    }
  }

  if (!ready) return <OriginalDesignLoading />;

  const issue = previousAttempt?.status === "failed" ? previousAttempt.failureNote ?? "The shape study couldn’t be created." :
    previousAttempt?.status === "cancelled" ? "The shape study was cancelled." : undefined;
  const referenceGuidance = phase === "GUIDING" && Boolean(referenceIds.length || creative.attachments.length);
  const needsRefinementQuestion = phase === "REFINING" && refinement && creative.messages.length > refinement.from;
  const generationUnavailable = generationMode === "disabled" || remaining === 0;
  const heading = {
    ENTRY: "What do you imagine?", GUIDING: referenceGuidance ? "Let the reference guide you." : "Let’s find your shape.",
    REFINING: "What would you change?", MANUAL_BRIEF: generationUnavailable ? "Keep your idea for later." : "Your design notebook.",
    MANUAL_SAVED: "Your idea is safe.", PROMPT_REVIEW: issue ? "Let’s try again." : "Review your shape.",
    GENERATING: selected ? "Creating a new study." : "Your idea takes form.", SHAPE_SELECTION: "Choose your shape",
    WORKBENCH: "Original Design", REVISION_COMPARISON: "Compare your shapes", DESIGN_REVIEW: "Review your design",
  }[phase];
  const preferences = {
    Material: guide.preferences.material || draft.material,
    Gemstones: guide.preferences.stone || draft.gemstone,
    "Ring size": guide.preferences.size || draft.size,
    Engraving: guide.preferences.engraving || draft.personalization,
    "Areas of interest": guide.preferences.placement,
  };
  const savedPreferences = Object.entries(preferences).filter(([, value]) => Boolean(value));
  const confirmation = session.review && confirmShapeReview(session.review, referenceIds);
  const confirmed = hasShapeConfirmation(session.review, referenceIds);
  const mode = shapeTask ? "shape-task" : phase === "DESIGN_REVIEW" ? "review" : phase === "REVISION_COMPARISON" ? "compare" : phase === "WORKBENCH" ? "configure" : "choose";
  const comparisonPeer = workbenchEntry && [selected, ...shapes.toReversed()].find((item) =>
    item && shapeGeometry(item).assetId !== shapeGeometry(workbenchEntry).assetId);
  const pair = screen?.kind === "compare" ? screen.pair.map((id) => shapes.find((item) => item.id === id)) : [];
  const hasSelectedPlacements = selected && Boolean(session.configurations[selected.id]?.placements.length);
  function openComparison(entry: ShapeAttempt) {
    if (!comparisonPeer) return;
    setRevealedRevision(undefined);
    const ids = [comparisonPeer.id, entry.id] as const;
    open({ kind: "compare", revisionId: entry.id, pair: ids }, "atelier-step-heading", true);
  }
  const revisionName = (entry: ShapeAttempt) => `Revision ${attempts.indexOf(entry) + 1}`;
  const attemptText = `${remaining} of ${shapeAttemptLimit} ${fixturesEnabled ? "fixture " : ""}attempts remaining`;
  const promptTooLong = generationMode === "meshy" && (session.review?.text.length ?? 0) > meshyPromptLimit;
  const reconstructingReferences = generationMode === "meshy" && referenceIds.length > 0;
  const manual = phase === "MANUAL_BRIEF";
  const activeQuestion = guide.question && (phase === "GUIDING" || needsRefinementQuestion) ? guide.question : undefined;
  const answeringOther = Boolean(activeQuestion && activeQuestion === otherQuestion);
  function acceptComposer(next: AtelierCreativeState) {
    const detail = next.messages.at(-1)?.text.trim();
    if (answeringOther && activeQuestion && detail && detail.length <= 180 && isShapePrompt(`Ring shape: ${detail}`)) {
      return reviewIdea(setAtelierPreference(next, activeQuestion, { status: "confirmed", value: detail }), draft.exploratory, true, detail);
    }
    return reviewIdea(next);
  }
  const composer = (canCompose || creative.messages.length > 0 && !shapeTask && phase !== "MANUAL_SAVED") &&
    <div className={styles.composer} data-docked={!canCompose || undefined}>
      <AtelierConversation owner={owner} creative={creative} onChange={changeCreative}
        onAccept={acceptComposer}
        cinematic={{ localGuide: true, historyOnly: !canCompose, onSaveBrief: manual ? saveBrief : undefined,
          referenceByteLimit: generationMode === "meshy" && !manual ? referenceByteLimit : undefined,
          referenceCount: !manual ? guide.references.length : undefined,
          briefReferences: manual && guide.references.length > 0 && <ul className="flex flex-wrap gap-2" aria-label="Saved brief references">
            {guide.references.map((item) => <AtelierAttachmentPreview key={item.id} owner={owner} item={item} onRemove={() => removeReference(item.id)} />)}
          </ul>,
          label: manual ? "Save brief" : answeringOther ? "Send shape detail" : phase === "REFINING" ? "Send refinement" : "Send",
          placeholder: answeringOther ? "Describe your own contour or detail…" : phase === "REFINING" ? "Add curves, alter the outline…" : "Describe a shape, a creature, a memory…",
          secondary: <div className={styles.quietActions}>
            {phase === "ENTRY" && <button type="button" className={styles.guide} onClick={() => reviewIdea(creative, true, false)}>I’m not sure yet · Guide me</button>}
            {phase === "ENTRY" || phase === "GUIDING" ? <button type="button" className={styles.quietLink} onClick={openManual}>Save an idea instead</button> : null}
            {manual && <button type="button" className={styles.quietLink} onClick={backToGuide}>← Back to shape guide</button>}
            {phase === "REFINING" && selected && <button type="button" className={styles.quietLink} onClick={returnToSelected}>Cancel refinement</button>}
          </div>,
        }} />
    </div>;
  const guidePanel = <>
        {activeQuestion && <div key={activeQuestion} className={styles.question}>
          <GuidedQuestion questionKey={activeQuestion} demo={false} guidanceLabel="Local rule-based shape guide"
            answer={creative.preferenceDrafts?.[activeQuestion] ?? ""}
            choices={activeQuestion === "motif" ? ["Wraparound", "Sculptural signet", "Open band"] : ["Rounded silhouette", "Angular silhouette", "Twisted band"]}
            onOther={() => {
              setOtherQuestion(activeQuestion);
              document.getElementById("atelier-prompt")?.focus();
            }}
            prompt={guide.novelMotif ? "Which contour or detail should carry that motif?" :
              phase === "REFINING" ? "What should change about this outline?" :
              guide.references.length ? "Which part of your reference should shape the ring?" :
              guide.question === "motif" ? "How should this idea take shape around the finger?" : "Which silhouette feels closest to your idea?"}
            onDraft={(key, value) => changeCreative((state) => setAtelierPreferenceDraft(state, key, value))}
            onAnswer={(key, value) => reviewIdea(setAtelierPreference(creative, key, value), draft.exploratory,
              true, value.status === "confirmed" ? value.value : undefined)} />
          {guide.references.length > 0 && <>
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Private references">
              {guide.references.map((item) => <AtelierAttachmentPreview key={item.id} owner={owner} item={item} onRemove={() => removeReference(item.id)} />)}
            </ul>
            <button type="button" className={styles.link} onClick={() => reviewIdea(
              setAtelierPreference(creative, "motif", { status: "confirmed", value: "Reference outline" }), draft.exploratory, true, "Reference outline")}>Use the reference outline</button>
          </>}
          {creative.preferences?.[activeQuestion]?.status === "undecided" && <p className="mt-3 text-sm">You can leave the shape open and continue with the manual brief.</p>}
        </div>}
        {(phase === "GUIDING" || phase === "REFINING") && guide.ready && <div className={styles.actions}>
          <Button type="button" variant="customer-secondary" size="customer" onClick={() => reviewIdea(creative)}>Review shape prompt</Button>
        </div>}
    </>;
  const promptPanel = phase === "PROMPT_REVIEW" && session.review && <section className={styles.brief} aria-label="Shape prompt">
          {issue && <p role="status" className={styles.statusNote}>{issue} {selected && `${revisionName(selected)} remains selected.`}</p>}
          <label className="grid gap-2 font-semibold">{reconstructingReferences ? "Shape brief (saved locally)" : "Shape-only prompt"}
            <textarea className={styles.prompt} rows={4} maxLength={1200} spellCheck value={session.review.text}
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
          {savedPreferences.length > 0 && <details className={styles.preferences}><summary>Saved for configuration</summary>
            <dl className={styles.briefFields}>{savedPreferences.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </details>}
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
            <div className={styles.reviewDecision}>
              <label className={styles.confirmation}>
                <input type="checkbox" checked={confirmed} disabled={!confirmation || !remaining || promptTooLong || !canGenerate}
                  onChange={(event) => {
                    if (!confirmation) return;
                    const review = event.target.checked ? confirmation : { ...confirmation, confirmed: undefined, confirmedContext: undefined };
                    commit({ ...draft, shapeSession: { ...session, review } });
                  }} />
                <span>{reconstructingReferences ? "I approve these images for reconstruction." : "I approve this shape prompt."}</span>
              </label>
              <div className={styles.promptActions}>
                <p aria-live="polite" className={styles.note}>{attemptText}</p>
                <Button type="button" variant="sculptural-studio" size="customer" disabled={!confirmed || !remaining || promptTooLong || !canGenerate}
                  onClick={() => void generate()}>{reconstructingReferences ? "Reconstruct 3D shape" : "Generate 3D shape"}</Button>
              </div>
            </div>
            {fixturesEnabled && <details><summary>Development fixture controls</summary>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={forceFailure} onChange={(event) => setForceFailure(event.target.checked)} /> Simulate a failed attempt
              </label>
            </details>}
          </> : <p role="status">Shape generation is currently unavailable.</p>}
          <div className={styles.quietActions}>
            <button type="button" className={styles.quietLink} onClick={() => open({ kind: "guide", parentId,
              from: refinement?.from, direction: refinement?.direction })}>← Edit idea</button>
            <button type="button" className={styles.quietLink} onClick={openManual}>Open manual brief</button>
            {selected && <button type="button" className={styles.quietLink} onClick={returnToSelected}>Return to selected shape</button>}
          </div>
        </section>;
  const waiting = canCheckPending && !waitingPaused;
  const generationStatus = !pending?.engine ? "Preparing a fixture shape"
    : !canCheckPending ? "Open this draft in its generation environment to check the attempt"
      : waitingPaused ? "Waiting paused" : generationPhase === "submitting" ? "Submitting confirmed study"
        : generationPhase === "generating" ? "Creating the ring body" : generationPhase === "retrieving" ? "Validating the model file" : "Checking the provider queue";
  const generationPanel = phase === "GENERATING" && <section className={styles.generation} aria-label="Generation status">
    <div className={styles.generationSeal} data-waiting={waiting || undefined} aria-hidden><span /></div>
    <div className={styles.generationStatus} role="status">
      <strong key={generationStatus}>{generationStatus}</strong>
      <p>{pending?.engine && waitingPaused && "The provider may continue working. Check this attempt when you’re ready. "}
        {selected && "Your previous revision remains selected. "} {attemptText}.</p>
    </div>
    {canCheckPending && (waitingPaused ? <Button type="button" variant="customer-secondary" size="customer"
      onClick={() => setWaitingPaused(false)}>Check existing attempt</Button> :
      <Button type="button" variant="customer-secondary" size="customer" onClick={() => jobRef.current?.controller.abort()}>
        {pending?.engine ? "Pause waiting" : "Cancel attempt"}
      </Button>)}
    {selected && pending?.engine && (waitingPaused || !canCheckPending) && <button type="button" className={styles.quietLink}
      onClick={() => { setViewingSavedWhilePending(true); open({ kind: "shape", revisionId: selected.id }); }}>Return to selected shape</button>}
  </section>;
  const lead = phase === "ENTRY" ? "Start with the form of a ring. We’ll guide the shape, then you’ll make it yours."
    : phase === "GUIDING" ? referenceGuidance ? "Which part of this reference should inspire the ring?" : "One question at a time, only about the shape."
    : phase === "REFINING" ? "Describe a new contour or motif. Your selected study stays in place."
    : phase === "PROMPT_REVIEW" ? "This study creates the ring body only. Metal, stones, size and personalization come next."
    : manual ? generationUnavailable ? remaining === 0 ? "This design has used its three shape studies. Keep your idea in a private brief."
      : "Shape generation is unavailable right now. You can still save your idea privately." : "Capture a shape or inspiration to revisit later."
    : phase === "MANUAL_SAVED" ? "Your brief is saved on this device. It stays private until you choose to share it." : undefined;
  const shapeNeedsAttention = phase === "PROMPT_REVIEW" && previousAttempt?.status === "failed" && previousAttempt.prompt === session.review?.text;
  const shapeSummary = shapeNeedsAttention ? remaining ? "Study failed · retry available" : "No attempts remaining"
    : selected ? `${revisionName(selected)} selected`
    : viewed ? "Choose a revision" : pending ? "Creating your shape" : undefined;

  return <main data-luminous-atelier="" data-design-origin="CREATE_FROM_SCRATCH" data-creation-state={phase}
    data-atelier-scene={layout} className={styles.root}>
    <AtelierHeader back={{ href: "/design", label: "Studio entry" }}
      status={hasOriginalDesignWork(draft) ? dirty ? "Unsaved changes" : "Saved on this device" : undefined}
      onSave={phase === "ENTRY" || pendingOnStage || manual || phase === "MANUAL_SAVED" ? undefined : () => {
        if (save() && hasOriginalDesignWork(draft)) toast.success("Draft saved on this device.");
      }}
      onNew={phase === "ENTRY" || pending || manual ? undefined : () => hasOriginalDesignWork(draft) ? setNewWorkspace(true) : startAnother()} />
    <div className={styles.journey}>
    <StudioProgress current={activeStep} steps={originalStudioSteps}
      variant={showWorkbench ? "workbench" : "immersive"}
      values={{ ...configurationProgress?.values, shape: shapeSummary }}
      statuses={{ ...configurationProgress?.statuses, shape: shapeNeedsAttention ? "attention" : selected ? "completed" : "pending" }}
      onSelect={selectJourneyStep} disabled={(step) => Boolean(pendingOnStage) || (!selected && step !== "shape")} />
    <div className={styles.workspace} data-immersive={layout === "creation"} data-entry={phase === "ENTRY"} data-workbench={layout === "workbench"}>
      <div className={styles.content}>
        <h1 id="creation-title" tabIndex={-1} className={showWorkbench ? "sr-only" : undefined}>{heading}</h1>
        {error && <p role="alert" className="text-sm text-customer-error">{error}</p>}
        {!showWorkbench && <>
          {lead && <p className={styles.intro} data-atelier-subtitle>{lead}</p>}
          {guidePanel}{promptPanel}{generationPanel}{composer}
          {phase === "MANUAL_SAVED" && <div className={styles.actions}>
            <Button type="button" variant="sculptural-studio" size="customer" onClick={openManual}>Open brief</Button>
            <button type="button" className={styles.quietLink} onClick={backToGuide}>Back to shape guide</button>
          </div>}
        </>}
        {showWorkbench && <SculpturalWorkbench entry={workbenchEntry} mode={mode}
          name={draft.title.trim() || untitledOriginalDesign}
          revisionCaption={`${revisionName(workbenchEntry)} · ${workbenchEntry === selected ? "Selected shape" : selected ? `Viewing · ${revisionName(selected)} selected` : "Shape study"}`}
          configuration={session.configurations[workbenchEntry.id] ?? emptyShapeConfiguration}
          intentions={session.intentions?.[workbenchEntry.id]}
          update={changeConfiguration}
          step={configurationStep}
          onStep={selectJourneyStep}
          onPlacementProgress={setPlacementProgress}
          onSaveReview={() => commit({ ...draft, shapeSession: { ...session, reviewedId: workbenchEntry.id } })}
          reviewSaved={session.reviewedId === workbenchEntry.id}
          reveal={revealedRevision === workbenchEntry.id}
          shapeTaskTitle={heading}
          shapePanel={mode === "shape-task" && <>
            {lead && <p data-atelier-subtitle>{lead}</p>}
            {guidePanel}{promptPanel}{generationPanel}{composer}
          </>}
          revisions={mode === "compare" && screen?.kind === "compare" ? <div className={styles.comparison}>
            <p className={styles.note}>Rotate or zoom either study. The other opens at the same angle and relative zoom.</p>
            <div role="group" aria-label="Compare revisions A and B" className={styles.revisions}>
              {pair.map((item, index) => item && <button key={item.id} type="button" aria-pressed={workbenchEntry.id === item.id}
                onClick={() => setScreen({ ...screen, revisionId: item.id })}>
                <b>{index === 0 ? "A" : "B"}</b> {revisionName(item)}{item === selected ? " · Selected" : ""}
              </button>)}
            </div>
          </div> : mode === "choose" && shapes.length > 1 && <div role="group" aria-label="Shape revisions" className={styles.revisions}>
              {shapes.map((item) => <button key={item.id} type="button" aria-pressed={workbenchEntry.id === item.id}
                onClick={() => { setRevealedRevision(undefined); setScreen({ kind: "shape", revisionId: item.id }); }}>
                {revisionName(item)}{item === selected ? " · Selected" : ""}
              </button>)}
            </div>}
          stageActions={(mode === "choose" || workbenchEntry === selected && (mode === "configure" || mode === "review")) && <div className={styles.quietActions}>
            {viewingSavedWhilePending && <button type="button" className={styles.quietLink} onClick={() => {
              if (dirty && !save()) return;
              setViewingSavedWhilePending(false);
              setWaitingPaused(!canCheckPending);
              open();
            }}>Check pending study</button>}
            {!pending && remaining > 0 && <button type="button" className={styles.quietLink} onClick={() =>
              open({ kind: "guide", parentId: workbenchEntry.id, from: creative.messages.length }, "atelier-prompt")}>Refine shape</button>}
            {comparisonPeer && mode !== "choose" && <button type="button" className={styles.quietLink}
              onClick={() => openComparison(workbenchEntry)}>Compare revisions</button>}
            {mode === "choose" && <p className={styles.note}>{attemptText}</p>}
          </div>}
          footer={(mode === "choose" || mode === "compare") ? (previewReady) => <div className={styles.shapeActions}>
            {hasSelectedPlacements && workbenchEntry !== selected && <p className={styles.statusNote}>
              Gemstone placements stay with the revision where you saved them. Review placement separately for {revisionName(workbenchEntry)}.
            </p>}
            <div className={styles.actions}>
              {workbenchEntry === selected ? <Button type="button" size="customer" variant="sculptural-studio"
                onClick={() => selectJourneyStep(configurationStep)}>Continue configuration</Button>
                : <Button type="button" size="customer" variant="sculptural-studio" disabled={!previewReady} onClick={() => {
                  const next = selectOriginalShape(session, workbenchEntry.id);
                  if (next !== session && commit({ ...draft, shapeSession: next })) {
                    setRevealedRevision(undefined);
                    open(undefined, "atelier-step-heading", true);
                  }
                }}>Use this shape</Button>}
              {comparisonPeer && mode !== "compare" && <button type="button" className={styles.link}
                onClick={() => openComparison(workbenchEntry)}>Compare revisions</button>}
              {mode === "compare" && <button type="button" className={styles.link} onClick={() => open({ kind: "shape", revisionId: workbenchEntry.id })}>Close comparison</button>}
              {selected && selected !== workbenchEntry && <button type="button" className={styles.quietLink}
                onClick={() => open({ kind: "shape", revisionId: selected.id }, "atelier-step-heading", true)}>Return to selected shape</button>}
            </div>
          </div> : undefined} />}
      </div>
      {draft.previews?.revisions.length && !pending ? <details className={styles.history}>
        <summary>Earlier illustrative studies</summary>
        <div className={styles.artifacts}><AtelierArtifactImage artifact={{ kind: "concept-image", id: "legacy", src: "/showcase/atelier/original-sketch.webp" }}
          label={`${draft.previews.revisions.length} archived revisions share this sample sketch`} /></div>
      </details> : null}
    </div>
    </div>
    <AtelierNewDesignDialog open={newWorkspace} onClose={() => setNewWorkspace(false)} onContinue={startAnother} />
    <StudioLeaveDialog open={Boolean(leave)} mode="unfinished" busy={false} canSave={false} canKeepDraft error={error || undefined}
      onClose={() => { pauseSave.current = false; setLeave(undefined); }} onCart={() => {}} onCheckCart={() => {}}
      onDraft={() => { if (leave && save()) depart(leave); }} onDiscard={() => {
        if (!leave) return;
        setDraft(saved ?? initial);
        depart(leave);
      }} restoreFocus={() => lastFocus.current?.focus({ preventScroll: true })} />
  </main>;

  function changeConfiguration(configuration: ShapeConfiguration) {
    if (!viewed || viewed !== selected || mode !== "configure") return;
    setDraft((current) => {
      const existing = current.shapeSession ?? initialShapeSession;
      if (existing.selectedId !== viewed.id) return current;
      return { ...current, shapeSession: { ...existing, reviewedId: undefined, configurations: { ...existing.configurations, [viewed.id]: configuration } } };
    });
  }
}
