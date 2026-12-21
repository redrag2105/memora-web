"use client";

import { useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { useDirtyNavigation } from "@/components/ui/use-dirty-navigation";
import { emptyAtelierBrief } from "@/lib/catalog/atelier-brief";
import { recoverLegacyCreative, setAtelierPreference, setAtelierPreferenceDraft, toggleAtelierInspiration, type AtelierCreativeState, type AtelierPreferenceKey } from "@/lib/catalog/atelier-creative-state";
import { originalPreferences, preferenceKeys, readOriginalDirection } from "@/lib/catalog/atelier-guidance";
import { hasOriginalDesignWork, originalDesignWorkKey, readOriginalDesign, saveOriginalDesign, untitledOriginalDesign, type OriginalDesignDraft } from "@/lib/catalog/original-design-draft";
import { AtelierHeader, AtelierNewDesignDialog } from "./atelier-shell";
import { AtelierBoutiqueBackground, AtelierDesignBrief, AtelierInspiration, OriginalDesignLoading } from "./atelier-creative";
import { AtelierConversation } from "./atelier-conversation";
import { useAtelierReferenceUrl } from "./atelier-attachments";
import { folioPreferences, GuidedQuestion } from "./atelier-guidance";
import styles from "./ivory-creation.module.css";
import { finishPreview, previewRevisionLimit, simulateDesignPreview, type AtelierArtifact, type OriginalPreview, type PreviewJob, type PreviewRevision } from "@/lib/catalog/original-design-preview";
import { StudioOwnerContext } from "./use-studio-owner";
import { StudioLeaveDialog } from "./editorial/studio-save";
import type { LeaveIntent } from "@/components/ui/use-dirty-navigation";

const initial: OriginalDesignDraft = { title: "", profile: "", material: "", gemstone: "", brief: emptyAtelierBrief };
const newDesign = () => `/design/new/${crypto.randomUUID()}`;
const demo = process.env.NODE_ENV === "development";
const emptyPreviews: OriginalPreview = { revisions: [] };
type WorkspaceState = "ENTRY" | "GUIDING" | "BRIEF_REVIEW" | "GENERATING" | "ARTIFACT_WORKSPACE" | "REFINING" | "REVISION_REVIEW";
type Generation = { job: PreviewJob; status: "pending" | "failed" | "cancelled"; controller: AbortController };
export function OriginalDesignWorkspace({ id }: { id: string }) {
  const session = useContext(StudioOwnerContext);
  const key = session?.owner?.accountId ? session.owner.key : undefined;
  return key ? <OriginalDraft key={`${key}:${id}`} id={id} owner={key} /> : <OriginalDesignLoading />;
}

function OriginalDraft({ id, owner }: { id: string; owner: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState<OriginalDesignDraft>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [surface, setSurface] = useState<"conversation" | "review" | "compare">("conversation");
  const [generation, setGeneration] = useState<Generation>();
  const [compareId, setCompareId] = useState<string>();
  const [referenceId, setReferenceId] = useState<string>();
  const referenceUrl = useAtelierReferenceUrl(owner, referenceId);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [editing, setEditing] = useState<AtelierPreferenceKey>();
  const [leave, setLeave] = useState<LeaveIntent>();
  const [newWorkspace, setNewWorkspace] = useState(false);
  const lastFocus = useRef<HTMLElement | null>(null);
  const pauseSave = useRef(false);
  const jobRef = useRef<Generation>(undefined);
  useEffect(() => () => { jobRef.current?.controller.abort(); jobRef.current = undefined; }, []);
  const creative = useMemo(() => draft.creative ?? recoverLegacyCreative(draft.brief), [draft.creative, draft.brief]);
  const hasWork = hasOriginalDesignWork(draft);
  const workKey = originalDesignWorkKey(draft);
  const dirty = workKey !== originalDesignWorkKey(saved ?? initial);
  const allowNavigation = useDirtyNavigation({
    dirty, unload: dirty, storefront: true,
    onLeave(intent) { pauseSave.current = true; lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setLeave(intent); },
  });

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const existing = readOriginalDesign(localStorage, owner, id);
        if (existing) { setDraft(existing.draft); setSaved(existing.draft); }
      } catch { setError("The draft could not be read from this device."); }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [id, owner]);

  function save(snapshot = draft) {
    try {
      saveOriginalDesign(localStorage, owner, id, snapshot);
      setSaved(hasOriginalDesignWork(snapshot) ? snapshot : undefined);
      setError("");
      return true;
    } catch {
      setError("The draft could not be saved. Keep Studio open to retain your work.");
      return false;
    }
  }

  const autosave = useEffectEvent(() => { if (!pauseSave.current && dirty) save(); });
  useEffect(() => {
    if (!ready || !dirty || leave) return;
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
  }, [ready, dirty, workKey, leave]);

  function changeCreative(update: (state: AtelierCreativeState) => AtelierCreativeState) {
    setDraft((current) => ({ ...current, brief: emptyAtelierBrief, creative: update(current.creative ?? recoverLegacyCreative(current.brief)) }));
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

  if (!ready) return <OriginalDesignLoading />;
  const title = draft.title.trim() || untitledOriginalDesign;
  const legacy = originalPreferences(draft);
  const previews = demo ? draft.previews ?? emptyPreviews : emptyPreviews;
  const selected = previews.revisions.find(({ id }) => id === previews.selectedId);
  const refining = selected?.id === draft.refinement?.parentId ? draft.refinement : undefined;
  const compared = previews.revisions.find(({ id }) => id === compareId && id !== selected?.id);
  const activeJob = generation?.status === "pending";
  const basis = refining ? selected?.brief.creative : undefined;
  const workingCreative = basis && refining ? {
    ...basis,
    messages: [...basis.messages, ...creative.messages.slice(refining.from)].slice(-16),
    preferences: refining.preferences,
    preferenceDrafts: creative.preferenceDrafts,
    proposals: undefined,
    applied: [],
    retainedPreset: undefined,
    confirmedRevision: undefined,
  } : creative;
  const known = preferenceKeys.filter((key) => key in legacy && legacy[key as keyof typeof legacy]?.trim());
  const direction = readOriginalDirection(workingCreative, known, Boolean(draft.exploratory));
  const references = [...new Map((selected?.brief.creative ?? workingCreative).messages.flatMap(({ attachments }) =>
    (attachments ?? []).map((item) => [item.id, item] as const))).values()];
  const phase: WorkspaceState = activeJob ? "GENERATING" : surface === "review" ? "BRIEF_REVIEW" : surface === "compare" ? "REVISION_REVIEW"
    : refining ? "REFINING" : selected || generation ? "ARTIFACT_WORKSPACE"
      : draft.exploratory || workingCreative.messages.length > 0 || known.length > 0 ? "GUIDING" : "ENTRY";
  const immersive = phase === "ENTRY" || phase === "GUIDING" && !selected;
  const fields = folioPreferences(workingCreative, legacy, true);
  const snapshotFields = selected && !refining && surface !== "review"
    ? folioPreferences(selected.brief.creative, selected.brief.legacy, true) : fields;
  const question = phase === "GUIDING" || phase === "REFINING" ? editing ?? direction.question : undefined;
  const canPreview = direction.ready && previews.revisions.length < previewRevisionLimit && !activeJob
    && (!selected || Boolean(refining && (creative.messages.length > refining.from ||
      JSON.stringify(refining.preferences) !== JSON.stringify(basis?.preferences))));
  const hasUnsent = Boolean(creative.draft.trim() || creative.attachments.length || Object.keys(creative.preferenceDrafts ?? {}).length);

  function focusHeading() {
    requestAnimationFrame(() => document.getElementById("creation-title")?.focus());
  }

  function chooseRevision(revision: PreviewRevision) {
    if (!draft.previews || activeJob) return;
    const snapshot = { ...draft, refinement: undefined, previews: { ...draft.previews, selectedId: revision.id } };
    if (!save(snapshot)) return;
    setDraft(snapshot);
    setGeneration(undefined);
    setSurface("conversation");
    setCompareId(undefined);
    setReferenceId(undefined);
    focusHeading();
  }

  function beginRefinement(revision: PreviewRevision) {
    setDraft((current) => ({ ...current, refinement: { parentId: revision.id, from: creative.messages.length,
      preferences: revision.brief.creative.preferences } }));
    setGeneration(undefined);
    setSurface("conversation");
    setEditing(undefined);
    setReferenceId(undefined);
    requestAnimationFrame(() => document.getElementById("atelier-prompt")?.focus());
  }

  async function generate(job: PreviewJob) {
    if (!demo || jobRef.current || job.designId !== id || job.parentId !== previews.selectedId) return;
    const controller = new AbortController();
    const attempt = { job, status: "pending" as const, controller };
    jobRef.current = attempt;
    setGeneration(attempt);
    setSimulateFailure(false);
    setSurface("conversation");
    try {
      const response = await simulateDesignPreview(job, controller.signal, simulateFailure);
      controller.signal.throwIfAborted();
      if (jobRef.current !== attempt) return;
      const updated = finishPreview(previews, job, response, id);
      if (updated === previews) throw new Error("The preview no longer matches this design.");
      const snapshot = { ...draft, refinement: undefined, previews: updated };
      if (!save(snapshot)) throw new Error("The preview could not be saved.");
      setDraft(snapshot);
      setEditing(undefined);
      setGeneration(undefined);
      focusHeading();
    } catch {
      if (jobRef.current === attempt) setGeneration({ ...attempt, status: controller.signal.aborted ? "cancelled" : "failed" });
    } finally {
      if (jobRef.current === attempt) jobRef.current = undefined;
    }
  }

  function requestPreview() {
    if (!canPreview || hasUnsent) return;
    const brief = {
      creative: { ...workingCreative, draft: "", size: undefined, placement: undefined, topic: undefined, attachments: [],
        inspiration: undefined, preferenceDrafts: undefined },
      legacy: Object.fromEntries(Object.entries(legacy).filter((entry): entry is [string, string] => Boolean(entry[1]))),
    };
    void generate({ designId: id, id: crypto.randomUUID(), parentId: selected?.id, brief,
      refinements: refining ? creative.messages.slice(refining.from).map(({ id }) => id) : undefined });
  }

  function reviewDirection() {
    setEditing(undefined);
    setSurface("review");
    focusHeading();
  }

  function editPreference(key: AtelierPreferenceKey) {
    if (selected && !refining) beginRefinement(selected);
    setSurface("conversation");
    setEditing(key);
    requestAnimationFrame(() => document.getElementById("creation-question")?.focus());
  }

  function acceptIdea(state: AtelierCreativeState) {
    const refinement = selected && !refining ? { parentId: selected.id, from: creative.messages.length,
      preferences: selected.brief.creative.preferences } : refining;
    const snapshot = { ...draft, brief: emptyAtelierBrief, creative: state, refinement };
    if (!save(snapshot)) return false;
    if (selected && !refining) {
      setGeneration(undefined);
      setSurface("conversation");
      setEditing(undefined);
    }
    setDraft(snapshot);
    return true;
  }

  function confirmLocally() {
    const snapshot = { ...draft, creative: { ...creative, confirmedRevision: {
      id: selected?.id ?? crypto.randomUUID(), confirmedAt: new Date().toISOString(),
    } } };
    if (save(snapshot)) setDraft(snapshot);
  }

  const heading = phase === "ENTRY" ? "What do you imagine?" : phase === "GUIDING" ? "Let’s find your direction."
    : phase === "BRIEF_REVIEW" ? "Review your creative direction" : phase === "REVISION_REVIEW" ? "Compare revisions"
      : phase === "REFINING" ? "Refine this direction" : phase === "GENERATING" ? "Preparing your design preview" : "Your design preview";

  return <main data-luminous-atelier="" data-design-origin="CREATE_FROM_SCRATCH" data-creation-state={phase} className={styles.root}>
    {immersive && <AtelierBoutiqueBackground />}
    <AtelierHeader back={{ href: "/design", label: "Studio entry" }} onSave={phase === "ENTRY" || activeJob ? undefined : () => save()}
      onNew={phase === "ENTRY" || activeJob ? undefined : () => hasWork ? setNewWorkspace(true) : startAnother()} />
    <div className={styles.workspace} data-immersive={immersive} data-entry={phase === "ENTRY"}>
      <div className={styles.content}>
        <h1 id="creation-title" tabIndex={-1}>{heading}</h1>
        {error && <p role="alert" className="text-sm text-customer-error">{error}</p>}
        {question && <div id="creation-question" tabIndex={-1} className={styles.question}>
          <GuidedQuestion key={question} questionKey={question} demo={demo} answer={creative.preferenceDrafts?.[question] ?? ""}
            exploration={Boolean(draft.exploratory && question === "style" && !creative.preferences?.style)}
            conflict={direction.metalConflict && question === "material"}
            prompt={editing ? undefined : direction.prompt}
            onDraft={(field, value) => changeCreative((state) => setAtelierPreferenceDraft(state, field, value))}
            onAnswer={(field, value) => {
              if (refining) {
                setDraft((current) => ({ ...current,
                  creative: setAtelierPreferenceDraft(current.creative ?? recoverLegacyCreative(current.brief), field, ""),
                  refinement: { ...refining, preferences: { ...refining.preferences, [field]: value } },
                }));
              } else changeCreative((state) => setAtelierPreference(state, field, value));
              setEditing(undefined);
              requestAnimationFrame(() => document.getElementById("creation-question")?.focus());
            }} />
        </div>}
        {(phase === "GUIDING" || phase === "REFINING") && direction.hasIntent &&
          <div className={styles.actions}><Button type="button" variant="customer-secondary" size="customer" onClick={reviewDirection}>
            Review creative direction
          </Button></div>}
        {phase === "GUIDING" && <AtelierInspiration selected={creative.inspiration ?? []}
          onInspire={(id) => changeCreative((state) => toggleAtelierInspiration(state, id))} />}
        {phase === "BRIEF_REVIEW" && <section className={styles.brief} aria-labelledby="creation-title">
          <div className={styles.briefIntro}>
            <p>Review the creative choices that will guide an illustrative preview.</p>
            {direction.metalConflict && <p>Choose which metal to use, or leave this decision open.</p>}
            {!direction.ready && !direction.metalConflict && <p>Add a style, silhouette or reference to give the preview a starting point.</p>}
          </div>
          <dl aria-label="Creative direction" className={styles.briefFields}>{fields.filter(({ key, source }) =>
            source !== "Awaiting your direction" || key === "motif" || key === "style" || direction.metalConflict && key === "material").map(({ key, label, value, source }) =>
            <div key={key}>
              <dt>{label}<small>{source}</small></dt>
              <dd>{value}</dd>
              <button type="button" className={styles.link} aria-label={`Edit ${label.toLowerCase()}`} onClick={() => editPreference(key)}>Edit</button>
            </div>)}</dl>
          {direction.defaults.length > 0 && <p><strong>Suggested preview default.</strong> Use a neutral metal tone with no added stones where the brief leaves those details open.</p>}
          {fields.some(({ source }) => source === "Awaiting your direction") && <details><summary>Open preferences</summary>
            <ul className="flex flex-wrap gap-3">{fields.filter(({ source }) => source === "Awaiting your direction").map(({ key, label }) =>
              <li key={key}><button type="button" className={styles.link} onClick={() => editPreference(key)}>{label}</button></li>)}</ul>
          </details>}
          <p><strong>Technical assessment.</strong> Fit, construction and manufacturing specifications require jeweler review.</p>
          {hasUnsent && <p>Send your unfinished idea or complete the open answer before creating a preview.</p>}
          {!demo && <p role="status">Design preview generation is currently unavailable. You can confirm this brief on your device.</p>}
          {demo && previews.revisions.length >= previewRevisionLimit && <p>The device draft has reached its preview revision limit.</p>}
          <div className={styles.actions}>
            <Button type="button" variant="customer-secondary" size="customer" onClick={() => { setSurface("conversation"); focusHeading(); }}>Back to conversation</Button>
            <Button type="button" variant="sculptural-studio" size="customer" disabled={!demo || !canPreview || hasUnsent} onClick={requestPreview}>Create design preview</Button>
            {!demo && <Button type="button" variant="sculptural-studio" size="customer" disabled={!direction.hasIntent || Boolean(creative.confirmedRevision)}
              onClick={confirmLocally}>Confirm brief on this device</Button>}
          </div>
          {demo && <details><summary>Preview simulation</summary><label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={simulateFailure} onChange={(event) => setSimulateFailure(event.target.checked)} /> Simulate a failed preview
          </label></details>}
          {creative.confirmedRevision && <p role="status">Creative direction saved on this device.</p>}
        </section>}
        {(selected || !immersive && generation) && phase !== "BRIEF_REVIEW" && <section className={styles.exhibition} aria-label="Artifact workspace">
          {(selected || compared) && <div className={styles.artifacts} data-comparing={Boolean(compared && phase === "REVISION_REVIEW" && !referenceId)}>
            {referenceId ? <div className="grid w-full justify-items-center">
              {referenceUrl ? <ArtifactFigure artifact={{ kind: "reference-image", id: referenceId, src: referenceUrl }} number={0} />
                : <p role="status">{referenceUrl === null ? "This reference is unavailable on this device." : "Opening private reference…"}</p>}
              <button type="button" className={styles.link} onClick={() => setReferenceId(undefined)}>Return to concept</button>
            </div> : <>
              {selected && <ArtifactFigure key={selected.id} artifact={selected.artifact} number={previews.revisions.indexOf(selected) + 1}
                caption={phase === "REVISION_REVIEW" ? selected.brief.creative.messages.at(-1)?.text : undefined} />}
              {compared && phase === "REVISION_REVIEW" && <ArtifactFigure key={compared.id} artifact={compared.artifact} number={previews.revisions.indexOf(compared) + 1}
                caption={compared.brief.creative.messages.at(-1)?.text} />}
            </>}
          </div>}
          {generation && <div role="status" className={styles.generation}>
            <strong>{generation.status === "pending" ? "Preparing a demo preview…" : generation.status === "failed" ? "The preview could not be created." : "Preview cancelled."}</strong>
            {generation.status === "pending" ? <Button type="button" variant="customer-secondary" size="customer" onClick={() => generation.controller.abort()}>Cancel preview</Button>
              : <Button type="button" variant="customer-secondary" size="customer" onClick={() => void generate(generation.job)}>Retry preview</Button>}
            {selected && <p>Revision {previews.revisions.indexOf(selected) + 1} remains selected.</p>}
          </div>}
        </section>}
      </div>
      <div className={styles.composer} hidden={phase === "BRIEF_REVIEW"}>
        <AtelierConversation owner={owner} creative={creative} onChange={changeCreative} onAccept={acceptIdea} disabled={Boolean(activeJob)}
          cinematic={{ label: phase === "REFINING" ? "Send refinement" : "Send", placeholder: selected ? "What would you like to change?" : "Describe a ring, a feeling, or a memory…",
            secondary: phase === "ENTRY" && <button type="button" className={styles.guide} onClick={() => {
              setDraft((current) => ({ ...current, exploratory: true }));
              focusHeading();
            }}>I’m not sure yet — guide me</button> }} />
      </div>
      {selected && !activeJob && phase !== "BRIEF_REVIEW" && <div className={styles.projectTools}>
        <AtelierDesignBrief summary={title} fields={snapshotFields.map((field) => ({ ...field, edit: () => editPreference(field.key) }))} />
        {references.length > 0 && <details className={styles.history}><summary>Revision references</summary>
          <ul>{references.map(({ id, name }) => <li key={id}><button type="button" className={styles.link} aria-pressed={referenceId === id}
            onClick={() => { setReferenceId(id); focusHeading(); }}>{name}</button></li>)}</ul>
        </details>}
        <details className={styles.history}>
          <summary>Revision history</summary>
          <ul>{previews.revisions.map((revision, index) => <li key={revision.id}>
            <button type="button" className={styles.link} aria-pressed={selected.id === revision.id} onClick={() => chooseRevision(revision)}>Revision {index + 1}</button>
            {revision.parentId && <small>From revision {previews.revisions.findIndex(({ id }) => id === revision.parentId) + 1}</small>}
            {selected.id !== revision.id && <button type="button" className={styles.link} onClick={() => {
              setReferenceId(undefined); setCompareId(revision.id); setSurface("compare"); focusHeading();
            }}>Compare revision {index + 1}</button>}
          </li>)}</ul>
        </details>
        <div className={styles.actions}>
          {phase === "REVISION_REVIEW" && <Button type="button" size="customer" variant="customer-secondary" onClick={() => { setSurface("conversation"); setCompareId(undefined); }}>Close comparison</Button>}
          {!refining && <Button type="button" size="customer" variant="customer-secondary" onClick={() => beginRefinement(selected)}>Refine this revision</Button>}
          <Button type="button" size="customer" variant="customer-secondary" disabled={creative.confirmedRevision?.id === selected.id}
            onClick={confirmLocally}>Save revision choice</Button>
        </div>
        {creative.confirmedRevision?.id === selected.id && <p role="status" className="text-sm">Revision choice saved on this device.</p>}
      </div>}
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
}

function ArtifactFigure({ artifact, number, caption }: { artifact: AtelierArtifact; number: number; caption?: string }) {
  switch (artifact.kind) {
    case "demo-image":
      return <figure className={styles.artifact} data-study={number % 2}>
        <Image src="/showcase/atelier/original-sketch.webp" width={840} height={840} alt="Jewelry sketch sheet with several ring silhouettes" unoptimized />
        <figcaption><strong>Revision {number}</strong><span>Demo concept image · sample illustration</span>
          {caption && <p className="line-clamp-2 w-full wrap-anywhere">{caption}</p>}
        </figcaption>
      </figure>;
    case "reference-image":
    case "concept-image":
      return <figure className={styles.artifact}>
        <Image src={artifact.src} width={840} height={840} alt={artifact.kind === "reference-image" ? "Design reference" : "Illustrative ring concept"} unoptimized />
        <figcaption>{artifact.kind === "reference-image" ? "Private design reference" : "Generated concept image · illustrative"}</figcaption>
      </figure>;
    default:
      return <p role="status">This model needs an approved viewer connection before it can be displayed here.</p>;
  }
}
