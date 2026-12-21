"use client";

import { useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { emptyAtelierBrief } from "@/lib/catalog/atelier-brief";
import { recoverLegacyCreative, removeAtelierReference, setAtelierPreference, setAtelierPreferenceDraft, type AtelierCreativeState } from "@/lib/catalog/atelier-creative-state";
import { deleteAtelierReference } from "@/lib/catalog/atelier-reference-storage";
import { hasOriginalDesignWork, originalDesignWorkKey, readOriginalDesign, saveOriginalDesign, untitledOriginalDesign, type OriginalDesignDraft } from "@/lib/catalog/original-design-draft";
import { confirmShapeReview, emptyShapeConfiguration, hasShapeConfirmation, initialShapeSession, queueShape, recoverShapeSession, runShapeFixture, settleShape, shapeAttemptLimit, type ShapeAttempt, type ShapeConfiguration } from "@/lib/catalog/original-shape-session";
import { localShapeGuide } from "@/lib/catalog/shape-guide";
import { AtelierHeader, AtelierNewDesignDialog } from "./atelier-shell";
import { OriginalDesignLoading } from "./atelier-creative";
import { AtelierConversation } from "./atelier-conversation";
import { AtelierAttachmentPreview } from "./atelier-attachments";
import { GuidedQuestion } from "./atelier-guidance";
import { AtelierArtifactImage, SculpturalWorkbench } from "./private-shape-workbench";
import { StudioOwnerContext } from "./use-studio-owner";
import { StudioLeaveDialog } from "./editorial/studio-save";
import styles from "./ivory-creation.module.css";

const initial: OriginalDesignDraft = { title: "", profile: "", material: "", gemstone: "", brief: emptyAtelierBrief };
const fixturesEnabled = process.env.NODE_ENV === "development";
const newDesign = () => `/design/new/${crypto.randomUUID()}`;
type CreativeScreen = { kind: "guide"; parentId?: string; from?: number; direction?: string } | { kind: "prompt" | "review" } |
  { kind: "shape" | "compare"; revisionId: string };
type Screen = CreativeScreen | { kind: "manual" | "manual-saved"; returnTo?: CreativeScreen };
type Job = { id: string; controller: AbortController };

export function OriginalDesignWorkspace({ id }: { id: string }) {
  const session = useContext(StudioOwnerContext);
  const owner = session?.owner?.accountId ? session.owner.key : undefined;
  return owner ? <OriginalDraft key={`${owner}:${id}`} id={id} owner={owner} /> : <OriginalDesignLoading />;
}

function OriginalDraft({ id, owner }: { id: string; owner: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState<OriginalDesignDraft>();
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<Screen>();
  const [error, setError] = useState("");
  const [forceFailure, setForceFailure] = useState(false);
  const [leave, setLeave] = useState<LeaveIntent>();
  const [newWorkspace, setNewWorkspace] = useState(false);
  const pauseSave = useRef(false);
  const lastFocus = useRef<HTMLElement | null>(null);
  const jobRef = useRef<Job>(undefined);
  const creative = useMemo(() => draft.creative ?? recoverLegacyCreative(draft.brief), [draft.creative, draft.brief]);
  const session = draft.shapeSession ?? initialShapeSession;
  const attempts = session.attempts;
  const previousAttempt = attempts.at(-1);
  const pending = attempts.find((entry) => entry.status === "pending");
  const shapes = fixturesEnabled ? attempts.filter((entry) => entry.status === "succeeded") : [];
  const selected = shapes.find(({ id }) => id === session.selectedId);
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
    ? shapes.find(({ id }) => id === screen.revisionId) : selected ?? shapes.at(-1);
  const phase = pending ? "GENERATING" : screen?.kind === "guide" ? parent ? "REFINING" : guide.hasIdea || creative.attachments.length ? "GUIDING" : "ENTRY"
    : screen?.kind === "manual" ? "MANUAL_BRIEF" : screen?.kind === "manual-saved" ? "MANUAL_SAVED" : screen?.kind === "prompt" ? "PROMPT_REVIEW"
    : screen?.kind === "review" && selected ? "DESIGN_REVIEW" : screen?.kind === "compare" && viewed ? "REVISION_COMPARISON"
    : screen?.kind === "shape" && viewed && viewed !== selected ? "SHAPE_SELECTION"
    : !screen && session.review?.open ? "PROMPT_REVIEW" : !screen && selected && session.reviewedId === selected.id ? "DESIGN_REVIEW"
    : selected ? "WORKBENCH" : viewed ? "SHAPE_SELECTION" : session.localBriefSaved ? "MANUAL_SAVED" : session.review ? "PROMPT_REVIEW"
    : guide.hasIdea || creative.attachments.length ? "GUIDING" : "ENTRY";
  const shapeTask = phase === "REFINING" || phase === "PROMPT_REVIEW" || phase === "GENERATING";
  const workbenchEntry = shapeTask ? selected : viewed;
  const layout = workbenchEntry && (shapeTask || phase === "WORKBENCH" || phase === "SHAPE_SELECTION" ||
    phase === "REVISION_COMPARISON" || phase === "DESIGN_REVIEW") ? "workbench" : "creation";
  const showWorkbench = layout === "workbench" && workbenchEntry;
  const canCompose = phase === "ENTRY" || phase === "GUIDING" || phase === "REFINING" || phase === "MANUAL_BRIEF";
  const remaining = shapeAttemptLimit - attempts.length;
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
          if (snapshot.shapeSession?.attempts.some(({ status }) => status === "pending")) {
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
      // A second tab or a recovered job can advance the persisted ledger independently.
      if (JSON.stringify(persisted?.shapeSession?.attempts ?? []) !== JSON.stringify(saved?.shapeSession?.attempts ?? [])) {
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
    if (!ready || !dirty || leave || pending) return;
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
  }, [ready, dirty, workKey, leave, pending]);

  function open(next?: Screen, focus = "creation-title") {
    setScreen(next);
    requestAnimationFrame(() => document.getElementById(focus)?.focus({ preventScroll: true }));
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
    if (screen?.kind !== "manual") open(review ? { kind: "prompt" } : {
      kind: "guide", parentId: parent?.id, from: context?.from, direction: context?.direction,
    });
    return true;
  }

  async function generate() {
    if (!fixturesEnabled || jobRef.current) return;
    const queued = queueShape(session, id, crypto.randomUUID(), referenceIds);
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
    let result: ShapeAttempt;
    try {
      result = await runShapeFixture(entry, queued.attempts.length - 1, controller.signal, forceFailure);
      controller.signal.throwIfAborted();
    } catch {
      result = { ...entry, status: controller.signal.aborted ? "cancelled" : "failed" };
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
      const shapeSession = result.status === "succeeded" && settled.review
        ? { ...settled, review: { ...settled.review, open: false } } : settled;
      const snapshot = { ...latest, shapeSession };
      saveOriginalDesign(localStorage, owner, id, snapshot);
      setDraft(snapshot);
      setSaved(snapshot);
      open(result.status === "succeeded" ? { kind: "shape", revisionId: entry.id } : { kind: "prompt" });
    } catch {
      setDraft((previous) => ({ ...previous, shapeSession: recoverShapeSession(previous.shapeSession ?? session) }));
      setError("The attempt could not be saved. Reload the draft before trying again.");
    }
  }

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
    if (commit({ ...draft, shapeSession: { ...session, reviewedId: undefined,
      review: session.review && { ...session.review, open: false } } })) open();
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

  const issue = previousAttempt?.status === "failed" ? "The shape study couldn’t be created." :
    previousAttempt?.status === "cancelled" ? "The shape study was cancelled." : undefined;
  const referenceGuidance = phase === "GUIDING" && Boolean(referenceIds.length || creative.attachments.length);
  const needsRefinementQuestion = phase === "REFINING" && refinement && creative.messages.length > refinement.from;
  const generationUnavailable = !fixturesEnabled || remaining === 0;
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
  const distinctShapes = new Set(shapes.map((item) => item.artifact?.fixture)).size > 1;
  const revisionName = (entry: ShapeAttempt) => `Revision ${attempts.indexOf(entry) + 1}`;
  const attemptText = `${remaining} of ${shapeAttemptLimit} fixture attempts remaining`;
  const manual = phase === "MANUAL_BRIEF";
  const composer = (canCompose || creative.messages.length > 0 && !shapeTask && phase !== "MANUAL_SAVED") &&
    <div className={styles.composer} data-docked={!canCompose || undefined}>
      <AtelierConversation owner={owner} creative={creative} onChange={changeCreative}
        onAccept={(next) => reviewIdea(next)}
        cinematic={{ localGuide: true, historyOnly: !canCompose, onSaveBrief: manual ? saveBrief : undefined,
          briefReferences: manual && guide.references.length > 0 && <ul className="flex flex-wrap gap-2" aria-label="Saved brief references">
            {guide.references.map((item) => <AtelierAttachmentPreview key={item.id} owner={owner} item={item} onRemove={() => removeReference(item.id)} />)}
          </ul>,
          label: manual ? "Save brief" : phase === "REFINING" ? "Send refinement" : "Send",
          placeholder: phase === "REFINING" ? "Add curves, alter the outline…" : "Describe a shape, a creature, a memory…",
          secondary: <div className={styles.quietActions}>
            {phase === "ENTRY" && <button type="button" className={styles.guide} onClick={() => reviewIdea(creative, true, false)}>I’m not sure yet · Guide me</button>}
            {phase === "ENTRY" || phase === "GUIDING" ? <button type="button" className={styles.quietLink} onClick={openManual}>Save an idea instead</button> : null}
            {manual && <button type="button" className={styles.quietLink} onClick={backToGuide}>← Back to shape guide</button>}
            {phase === "REFINING" && selected && <button type="button" className={styles.quietLink} onClick={returnToSelected}>Cancel refinement</button>}
          </div>,
        }} />
    </div>;
  const guidePanel = <>
        {(phase === "GUIDING" || needsRefinementQuestion) && guide.question && <div key={guide.question} className={styles.question}>
          <GuidedQuestion questionKey={guide.question} demo={false} guidanceLabel="Local shape guide"
            answer={creative.preferenceDrafts?.[guide.question] ?? ""} exploration={guide.question === "style"}
            choices={guide.question === "motif" ? ["Wraparound", "Sculptural signet", "Open band"] : undefined}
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
          {creative.preferences?.[guide.question]?.status === "undecided" && <p className="mt-3 text-sm">You can leave the shape open and continue with the manual brief.</p>}
        </div>}
        {(phase === "GUIDING" || phase === "REFINING") && guide.ready && <div className={styles.actions}>
          <Button type="button" variant="customer-secondary" size="customer" onClick={() => reviewIdea(creative)}>Review shape prompt</Button>
        </div>}
    </>;
  const promptPanel = phase === "PROMPT_REVIEW" && session.review && <section className={styles.brief} aria-label="Shape prompt">
          {issue && <p role="status" className={styles.statusNote}>{issue} {selected && `${revisionName(selected)} remains selected.`}</p>}
          {guide.references.length > 0 && <ul className="flex flex-wrap gap-2" aria-label="Private references">
            {guide.references.map((item) => <AtelierAttachmentPreview key={item.id} owner={owner} item={item} onRemove={() => removeReference(item.id)} />)}
          </ul>}
          {(guide.privateNote || guide.privateDirection) && <details><summary>Your private shape note</summary>
            {guide.privateNote && <p className="whitespace-pre-wrap wrap-anywhere">{guide.privateNote}</p>}
            {guide.privateDirection && <p className="mt-2 wrap-anywhere">Chosen direction · {guide.privateDirection}</p>}
            <p className="mt-2">Add any missing artistic detail to the shape prompt below. The original note stays in your brief.</p>
          </details>}
          <label className="grid gap-2 font-semibold">Shape-only prompt
            <textarea className={styles.prompt} rows={5} maxLength={1200} spellCheck value={session.review.text} onChange={(event) => {
              const text = event.target.value;
              setDraft({ ...draft, shapeSession: { ...session, review: { ...session.review, text, confirmed: undefined, confirmedContext: undefined } } });
            }} />
          </label>
          {!confirmation && <p role="status">Describe the ring shape, and add any reference the prompt requires. Keep specifications and private details in your brief.</p>}
          {savedPreferences.length > 0 && <details className={styles.preferences}><summary>Saved for configuration</summary>
            <dl className={styles.briefFields}>{savedPreferences.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </details>}
          {fixturesEnabled ? <>
            <div className={styles.promptActions}>
              <Button type="button" size="customer" variant="customer-secondary" disabled={!confirmation || confirmed || !remaining} onClick={() => {
                if (confirmation) commit({ ...draft, shapeSession: { ...session, review: confirmation } });
              }}>{confirmed ? "Prompt confirmed" : "Confirm shape prompt"}</Button>
              <Button type="button" variant="sculptural-studio" size="customer" disabled={!confirmed || !remaining}
                onClick={() => void generate()}>{issue && previousAttempt?.prompt === session.review.text ? "Retry shape" : "Create ring shape"}</Button>
            </div>
            <p aria-live="polite" className={styles.note}>{attemptText}. Every started attempt counts.</p>
            <details><summary>Development fixture controls</summary>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={forceFailure} onChange={(event) => setForceFailure(event.target.checked)} /> Simulate a failed attempt
              </label>
            </details>
          </> : <p role="status">Shape generation is currently unavailable.</p>}
          <div className={styles.quietActions}>
            <button type="button" className={styles.quietLink} onClick={() => open({ kind: "guide", parentId,
              from: refinement?.from, direction: refinement?.direction })}>← Edit idea</button>
            <button type="button" className={styles.quietLink} onClick={openManual}>Open manual brief</button>
            {selected && <button type="button" className={styles.quietLink} onClick={returnToSelected}>Return to selected shape</button>}
          </div>
        </section>;
  const generationPanel = phase === "GENERATING" && <div className={styles.generation}>
    <span className={styles.spinner} aria-hidden />
    <p role="status">{selected ? "Your previous revision remains selected." : "Preparing a simulated ring body."} {remaining} attempts left.</p>
    <Button type="button" variant="customer-secondary" size="customer" onClick={() => jobRef.current?.controller.abort()}>Cancel attempt</Button>
  </div>;
  const lead = phase === "ENTRY" ? "Start with the form of a ring. We’ll guide the shape, then you’ll make it yours."
    : phase === "GUIDING" ? referenceGuidance ? "Which part of this reference should inspire the ring?" : "One question at a time, only about the shape."
    : phase === "REFINING" ? "Describe a new contour or motif. Your selected study stays in place."
    : phase === "PROMPT_REVIEW" ? "This study creates the ring body only. Metal, stones, size and personalization come next."
    : manual ? generationUnavailable ? remaining === 0 ? "This design has used its three shape studies. Keep your idea in a private brief."
      : "Shape generation is unavailable right now. You can still save your idea privately." : "Capture a shape or inspiration to revisit later."
    : phase === "MANUAL_SAVED" ? "Your brief is saved on this device. It stays private until you choose to share it." : undefined;

  return <main data-luminous-atelier="" data-design-origin="CREATE_FROM_SCRATCH" data-creation-state={phase}
    data-atelier-scene={layout} className={styles.root}>
    <AtelierHeader back={{ href: "/design", label: "Studio entry" }} onSave={phase === "ENTRY" || pending || manual || phase === "MANUAL_SAVED" ? undefined : () => save()}
      onNew={phase === "ENTRY" || pending || manual ? undefined : () => hasOriginalDesignWork(draft) ? setNewWorkspace(true) : startAnother()} />
    <div className={styles.workspace} data-immersive={layout === "creation"} data-entry={phase === "ENTRY"} data-workbench={layout === "workbench"}>
      <div className={styles.content}>
        <h1 id="creation-title" tabIndex={-1} className={showWorkbench ? "sr-only" : undefined}>{heading}</h1>
        {error && <p role="alert" className="text-sm text-customer-error">{error}</p>}
        {!showWorkbench && <>
          {lead && <p className={styles.intro}>{lead}</p>}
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
          onReview={() => open({ kind: "review" }, "atelier-step-heading")}
          onConfigure={returnToSelected}
          onSaveReview={() => commit({ ...draft, shapeSession: { ...session, reviewedId: workbenchEntry.id } })}
          reviewSaved={session.reviewedId === workbenchEntry.id && !dirty}
          shapeTaskTitle={heading}
          shapePanel={mode === "shape-task" && <>
            {lead && <p>{lead}</p>}
            {guidePanel}{promptPanel}{generationPanel}{composer}
          </>}
          revisions={mode !== "shape-task" && shapes.length > 1 && <div role="group" aria-label="Shape revisions" className={styles.revisions}>
              {shapes.map((item) => <button key={item.id} type="button" aria-pressed={workbenchEntry.id === item.id}
                onClick={() => open({ kind: mode === "compare" ? "compare" : "shape", revisionId: item.id })}>
                {revisionName(item)}{item === selected ? " · Selected" : ""}
              </button>)}
            </div>}
          stageActions={(mode === "configure" || mode === "review") && <div className={styles.quietActions}>
            {remaining > 0 && <button type="button" className={styles.quietLink} onClick={() =>
              open({ kind: "guide", parentId: workbenchEntry.id, from: creative.messages.length }, "atelier-prompt")}>Refine shape</button>}
            {distinctShapes && <button type="button" className={styles.quietLink}
              onClick={() => open({ kind: "compare", revisionId: workbenchEntry.id })}>Compare shapes</button>}
          </div>}
          footer={(mode === "choose" || mode === "compare") && <div className={styles.shapeActions}>
            <div className={styles.actions}>
              {workbenchEntry !== selected && <Button type="button" size="customer" variant="sculptural-studio" onClick={() => {
                if (commit({ ...draft, shapeSession: { ...session, selectedId: workbenchEntry.id, reviewedId: undefined } })) open();
              }}>Use this shape</Button>}
              {distinctShapes && mode !== "compare" && <button type="button" className={styles.link}
                onClick={() => open({ kind: "compare", revisionId: workbenchEntry.id })}>Compare shapes</button>}
              {mode === "compare" && <button type="button" className={styles.link} onClick={() => open({ kind: "shape", revisionId: workbenchEntry.id })}>Close comparison</button>}
              {selected && <button type="button" className={styles.quietLink} onClick={returnToSelected}>Return to selected shape</button>}
            </div>
          </div>} />}
      </div>
      {draft.previews?.revisions.length && !pending ? <details className={styles.history}>
        <summary>Earlier illustrative studies</summary>
        <div className={styles.artifacts}><AtelierArtifactImage artifact={{ kind: "concept-image", id: "legacy", src: "/showcase/atelier/original-sketch.webp" }}
          label={`${draft.previews.revisions.length} archived revisions share this sample sketch`} /></div>
      </details> : null}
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
      return { ...current, shapeSession: { ...existing, configurations: { ...existing.configurations, [viewed.id]: configuration } } };
    });
  }
}
