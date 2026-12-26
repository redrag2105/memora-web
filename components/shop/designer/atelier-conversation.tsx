"use client";

import { ArrowUp, ChevronDown, Ellipsis, Gem, Heart, ImagePlus, Paintbrush, Paperclip, PencilLine, Ruler, Shapes, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { cn } from "@/lib/utils";
import { useContext, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { atelierMessageLimit, changeAtelierTopic, creativeRequests, creativeTopics, recordAtelierMessage, setAtelierPreference, setAtelierPreferenceDraft, setAtelierRequestApplied,
  toggleAtelierInspiration, type AtelierCreativeState, type AtelierPreferenceKey, type AtelierTopic } from "@/lib/catalog/atelier-creative-state";
import { deleteAtelierReference, storeAtelierReference } from "@/lib/catalog/atelier-reference-storage";
import { localAtelierInteraction } from "@/lib/catalog/atelier-conversation-qa";
import { readAtelierGuidance } from "@/lib/catalog/atelier-guidance";
import { reviewPresetShapeDirection } from "@/lib/catalog/shape-guide";
import { isStudioSize, studioSizeNumber } from "@/lib/catalog/studio-size";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { AtelierAttachmentPreview, AtelierInspirationPreview } from "./atelier-attachments";
import { AtelierChoices } from "./atelier-choices";
import { LockedPresetReference } from "./atelier-creative";
import { AtelierPanel } from "./atelier-shell";
import { AtelierNextStep, AtelierProgress, folioPreferences, GuidedQuestion } from "./atelier-guidance";
import { DialogueSendContext } from "./studio-shape-dialogue";
import styles from "./ivory-atelier.module.css";

const presetTools = { engraving: "Engraving", shape: "Shape & details", stone: "Gemstones", size: "Custom size", other: "Other" };
const originalTools = { inspiration: "Inspiration", motif: "Motif", style: "Style", material: "Material", stone: "Gemstones", memory: "Personal meaning", other: "Other" };
const icons = { engraving: PencilLine, shape: Shapes, stone: Gem, size: Ruler, style: Paintbrush, inspiration: ImagePlus, memory: Heart,
  material: undefined, motif: Shapes, other: Ellipsis };
const hints: Record<AtelierTopic, string> = {
  engraving: "What words should the ring carry?", shape: "Describe the silhouette or profile you have in mind…",
  stone: "Describe where and how you’d place the stone…", size: "Add any sizing context…",
  style: "Describe a finish, era or aesthetic…", inspiration: "What detail should we take from your reference?",
  memory: "What memory would you like the ring to hold?", other: "Describe the detail you have in mind…",
  material: "Describe a metal, color or finish…", motif: "What shape or symbol do you have in mind?",
};
const placementOptions = [
  { label: "Inner band", value: "Inside the band" }, { label: "Outer band", value: "Outside the band" },
  { label: "Ring face", value: "On the face" }, { label: "Help me choose", value: "" },
];
const link = "min-h-11 rounded px-1.5 text-sm font-semibold underline decoration-ring-primary/30 underline-offset-4 hover:decoration-current";
const field = "min-h-11 w-full rounded-lg border border-ring-primary/18 bg-white px-3 text-base";

export function AtelierConversation({ owner, creative, onChange, onAccept, reference, disabled, hidden, onCatalogStones, onCatalogSize,
  onNewDesign, known, introduction, cinematic, lockPresetSpecifications, presetShape, onCatalogEngraving, onCatalogMaterial, onConfirmCustomDirection }: {
  owner: string; creative: AtelierCreativeState; onChange: (update: (state: AtelierCreativeState) => AtelierCreativeState) => void;
  onAccept: (state: AtelierCreativeState) => boolean; reference?: { name: string; photos?: readonly string[]; templateId?: string; revision?: string; sizeRange?: [number, number] };
  onConfirmCustomDirection?: (noteId: string, apply: () => void) => void;
  disabled?: boolean; hidden?: boolean; onCatalogStones?: () => void; onCatalogSize?: () => void; onNewDesign?: () => void;
  known?: readonly AtelierPreferenceKey[]; introduction?: boolean; lockPresetSpecifications?: boolean;
  presetShape?: boolean; onCatalogEngraving?: () => void; onCatalogMaterial?: () => void;
  cinematic?: { label: string; secondary?: ReactNode; placeholder?: string; localGuide?: boolean; historyOnly?: boolean;
    onSaveBrief?: () => void; briefReferences?: ReactNode; referenceByteLimit?: number; referenceCount?: number;
    floating?: boolean };
}) {
  const prompt = useRef<HTMLTextAreaElement>(null);
  const beforeDialogueSend = useContext(DialogueSendContext);
  const file = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const fileBusy = useRef(false);
  const mounted = useRef(false);
  const [phase, setPhase] = useState<"idle" | "sending" | "sent" | "failed" | "cancelled">("idle");
  const [fileStatus, setFileStatus] = useState("");
  const [savingFile, setSavingFile] = useState(false);
  const [qa, setQa] = useState(false);
  const [exploring, setExploring] = useState(false);
  const [manual, setManual] = useState(false);
  const [revising, setRevising] = useState<AtelierPreferenceKey>();
  const simulated = process.env.NODE_ENV === "development" && !lockPresetSpecifications && !presetShape && !manual && !cinematic?.localGuide;
  const latest = useRef({ creative, onAccept, disabled });
  useLayoutEffect(() => { latest.current = { creative, onAccept, disabled }; }, [creative, onAccept, disabled]);
  const gallery = useCatalogRequest(reference?.templateId && !reference.photos
    ? `/api/catalog/studio?ring=${reference.templateId}&part=references` : undefined);
  const galleryData = gallery.data as { templateId?: string; photos?: unknown[] } | undefined;
  const photos = reference?.photos ?? (galleryData?.templateId === reference?.templateId
    ? galleryData?.photos?.filter((src): src is string => typeof src === "string") : undefined) ?? [];
  const { pending } = creativeRequests(creative);
  const guidance = readAtelierGuidance(creative, reference ? "PRESET_REFINEMENT" : "CREATE_FROM_SCRATCH", known);
  const locked = disabled || phase === "sending";
  const range = reference?.sizeRange;
  const size = studioSizeNumber(creative.size ?? "");
  const catalogSize = creative.topic === "size" && Boolean(range && isStudioSize(creative.size ?? "", { minSize: range[0], maxSize: range[1] }));
  const canSend = Boolean(creative.draft.trim() || (creative.topic === "size" && size > 0 && !catalogSize) || creative.attachments.length || creative.inspiration?.length);
  const canSaveBrief = Boolean(creative.draft.trim() || creative.attachments.length || creative.messages.length);
  const imageLimit = cinematic?.referenceByteLimit ?? 5 * 1024 * 1024;
  const referenceCount = creative.attachments.length + (cinematic?.referenceCount ?? 0);
  const maxReached = creative.messages.length >= atelierMessageLimit;
  const latestShapeNote = presetShape ? creative.messages.filter(({ topic }) => topic === "shape").at(-1) : undefined;
  const shapeReview = latestShapeNote && reviewPresetShapeDirection(latestShapeNote.text);
  function updatePreferenceDraft(key: AtelierPreferenceKey, value: string) {
    onChange((state) => setAtelierPreferenceDraft(state, key, value));
  }

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);
  useLayoutEffect(() => { if (hidden) request.current?.abort(); }, [hidden]);

  useEffect(() => {
    const textarea = prompt.current;
    if (!cinematic?.localGuide || !textarea) return;
    const viewport = window.visualViewport;
    let frame = 0;
    const keepComposerVisible = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== textarea || !window.matchMedia("(max-width: 767px)").matches) return;
        const form = textarea.form?.getBoundingClientRect();
        const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight);
        if (form && form.bottom > bottom - 12 && form.height < (viewport?.height ?? window.innerHeight) - 76) {
          window.scrollBy({ top: form.bottom - bottom + 12, behavior: "instant" });
        }
      });
    };
    textarea.addEventListener("focus", keepComposerVisible);
    viewport?.addEventListener("resize", keepComposerVisible);
    window.addEventListener("resize", keepComposerVisible);
    return () => {
      cancelAnimationFrame(frame);
      textarea.removeEventListener("focus", keepComposerVisible);
      viewport?.removeEventListener("resize", keepComposerVisible);
      window.removeEventListener("resize", keepComposerVisible);
    };
  }, [cinematic?.historyOnly, cinematic?.localGuide]);

  useEffect(() => {
    if (process.env.NODE_ENV === "development") queueMicrotask(() => {
      try { if (mounted.current) setQa(sessionStorage.getItem("memora:atelier-qa") === "1"); } catch { /* QA is opt-in. */ }
    });
  }, []);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cinematic?.onSaveBrief) {
      if (!disabled && !fileBusy.current && canSaveBrief) cinematic.onSaveBrief();
      return;
    }
    if (disabled || request.current || fileBusy.current || !canSend || maxReached) return;
    const lockedTopic = lockPresetSpecifications && (creative.topic === "material" || creative.topic === "size");
    const recorded = recordAtelierMessage(lockedTopic || presetShape ? { ...changeAtelierTopic(creative, "shape"), size: undefined, placement: undefined }
      : catalogSize ? { ...creative, size: undefined } : creative, crypto.randomUUID(),
      reference?.templateId ? { id: reference.templateId, photos, revision: reference.revision } : undefined);
    if (recorded.messages.length === creative.messages.length) return;
    const next = lockPresetSpecifications ? { ...recorded, topic: recorded.messages.at(-1)?.topic } : recorded;
    const controller = new AbortController();
    request.current = controller;
    setPhase("sending");
    let discardReveal: (() => void) | undefined;
    try {
      discardReveal = cinematic?.floating ? beforeDialogueSend?.() : undefined;
      await localAtelierInteraction(simulated, qa)(next.messages.at(-1)!, controller.signal);
      controller.signal.throwIfAborted();
      const current = latest.current;
      if (!mounted.current) return;
      const accepted = !current.disabled && current.creative === creative && current.onAccept(next);
      if (accepted) { setExploring(false); setFileStatus(""); }
      else discardReveal?.();
      setPhase(accepted ? "sent" : "failed");
    } catch {
      discardReveal?.();
      if (mounted.current) setPhase(controller.signal.aborted ? "cancelled" : "failed");
    } finally {
      request.current = null;
      if (mounted.current) requestAnimationFrame(() => {
        const field = prompt.current;
        if (field && !field.closest("[hidden], [inert]") &&
          (document.activeElement === document.body || field.form?.contains(document.activeElement))) {
          field.focus({ preventScroll: true });
        }
      });
    }
  }

  async function addReference(image?: File) {
    if (!image || disabled || fileBusy.current || request.current) return;
    if (referenceCount >= 3 || !/^image\/(jpeg|png|webp)$/.test(image.type) || !image.size || image.size > imageLimit) {
      setFileStatus(`Choose up to three JPG, PNG or WebP images, ${imageLimit / (1024 * 1024)} MB each.`);
      return;
    }
    fileBusy.current = true;
    setSavingFile(true);
    setFileStatus("Saving reference on this device…");
    const item = { id: crypto.randomUUID(), name: image.name.slice(0, 160) };
    try {
      const bitmap = await createImageBitmap(image);
      const tooSmall = cinematic?.referenceByteLimit && (bitmap.width < 32 || bitmap.height < 32);
      bitmap.close();
      if (tooSmall) {
        setFileStatus("Choose an image at least 32 × 32 pixels.");
        return;
      }
      await storeAtelierReference(owner, item.id, image);
      if (!mounted.current) { await deleteAtelierReference(owner, item.id); return; }
      onChange((state) => ({ ...state, attachments: [...state.attachments, item] }));
      setFileStatus("Reference saved on this device.");
    } catch {
      if (mounted.current) setFileStatus("Could not save the image. Choose it again to retry.");
    } finally {
      fileBusy.current = false;
      if (mounted.current) setSavingFile(false);
    }
  }

  function chooseTopic(topic: AtelierTopic) {
    onChange((state) => changeAtelierTopic(state, topic));
    if (topic === "inspiration" && !reference) {
      const gallery = document.querySelector<HTMLDetailsElement>("#atelier-inspiration");
      if (gallery) { gallery.open = true; gallery.querySelector("summary")?.focus(); return; }
    }
    prompt.current?.focus({ preventScroll: true });
  }

  const Notes = cinematic ? "details" : "section";
  const content =
    <div className="grid gap-4">
      {reference && <LockedPresetReference key={reference.templateId} name={reference.name} photos={photos} />}
      {!lockPresetSpecifications && !presetShape && !cinematic && !introduction && <AtelierProgress step={guidance.step} />}
      {!cinematic?.floating && creative.messages.length > 0 && <Notes aria-label="Design notes">
        {cinematic && <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Conversation history</summary>}
        <ol className="grid gap-3">{creative.messages.map((message) => {
          const isApplied = creative.applied.includes(message.id);
          const isPending = pending.some(({ id }) => id === message.id);
          return <li key={message.id} className="rounded-r-xl border-l-2 border-(--luminous-solid-gold) bg-(--luminous-porcelain)/75 px-3 py-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1">
            <div className="flex flex-wrap justify-between gap-x-3 text-xs font-semibold text-(--luminous-muted)">
              <span>{message.topic ? creativeTopics[message.topic] : "Your note"}</span>{isApplied && <span>In your brief</span>}
            </div>
            {message.text && <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm">{message.text}</p>}
            {message.size && message.text !== `Requested size: ${message.size}` && <p className="text-xs text-(--luminous-muted)">MEMORA size {message.size}</p>}
            {message.placement && <p className="text-xs text-(--luminous-muted)">Placement · {message.placement}</p>}
            {Boolean(message.attachments?.length || message.inspiration?.length) && <ul aria-label="Submitted references" className="mt-2 flex flex-wrap gap-1.5">
              {message.attachments?.map((item) => <AtelierAttachmentPreview key={item.id} item={item} owner={owner} />)}
              {message.inspiration?.map((id) => <AtelierInspirationPreview key={id} id={id} />)}
            </ul>}
            {reference && (isApplied || !presetShape && isPending) && <button type="button" disabled={locked || (!isApplied && guidance.outsidePreset.includes(message))} className={link} onClick={() => onChange((state) => setAtelierRequestApplied(state, message.id, !isApplied))}>
              {isApplied ? "Remove from brief" : "Add as a custom request"}
            </button>}
          </li>;
        })}</ol>
      </Notes>}
      {!cinematic?.historyOnly && <>
      {presetShape && <div className="grid gap-3 text-sm">
        {shapeReview ? <>
          {shapeReview.outsidePreset ? <p>A different design belongs in Original Design. Your preset stays here.</p>
            : shapeReview.direction.length ? <div className="grid gap-1">
              <p className="font-semibold">Shape direction</p>
              <p>{shapeReview.direction.join(" · ")}</p>
            </div> : <p>Which part of the ring should change, such as its outline or edges?</p>}
          {(shapeReview.stone || shapeReview.engraving || shapeReview.material || shapeReview.size) && <div className="flex flex-wrap gap-2">
            {shapeReview.material && <Button type="button" size="customer" variant="customer-secondary" onClick={onCatalogMaterial}>Open Material</Button>}
            {shapeReview.size && <Button type="button" size="customer" variant="customer-secondary" onClick={onCatalogSize}>Open Ring Size</Button>}
            {shapeReview.stone && <Button type="button" size="customer" variant="customer-secondary" onClick={onCatalogStones}>Open Gemstones</Button>}
            {shapeReview.engraving && <Button type="button" size="customer" variant="customer-secondary" onClick={onCatalogEngraving}>Open Personalization</Button>}
          </div>}
          {shapeReview.configuration && !shapeReview.outsidePreset && <p className="text-shop-muted">Your preset selections are preserved. Make configuration changes in the relevant chapter.</p>}
          {shapeReview.configuration && shapeReview.direction.length > 0 && !creative.draft && <Button type="button" size="customer"
            variant="customer-secondary" disabled={locked} className="justify-self-start"
            onClick={() => { onChange((state) => ({ ...state, draft: shapeReview.direction.join(". ") })); prompt.current?.focus(); }}>
            Review shape direction separately
          </Button>}
          {latestShapeNote && shapeReview.direction.length > 0 && !shapeReview.configuration && !creative.applied.includes(latestShapeNote.id) &&
            <Button type="button" size="customer" variant="customer-secondary" disabled={locked} className="justify-self-start"
              onClick={() => {
                const apply = () => onChange((state) => setAtelierRequestApplied(state, latestShapeNote.id, true));
                if (onConfirmCustomDirection) onConfirmCustomDirection(latestShapeNote.id, apply);
                else apply();
              }}>Add direction to design brief</Button>}
        </> : <p>What would you like to change about this shape?</p>}
        <p className="text-shop-muted">Shape generation and comparison are unavailable for this preset. The viewer shows your original shape.</p>
      </div>}
      {!lockPresetSpecifications && !presetShape && !cinematic && !locked && <AtelierNextStep guidance={guidance} demo={simulated} drafts={creative.preferenceDrafts} onDraft={updatePreferenceDraft}
        onAnswer={(key, answer) => onChange((state) => setAtelierPreference(state, key, answer))}
        onRetain={() => {
          const requestId = guidance.outsidePreset.at(0)?.id;
          if (requestId) onChange((state) => ({ ...state, retainedPreset: [...new Set([...(state.retainedPreset ?? []), requestId])] }));
        }} onNewDesign={onNewDesign} />}
      {!presetShape && reference && Object.keys(creative.preferences ?? {}).length > 0 && <details className="border-b border-ring-primary/12 pb-2">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Revise brief preferences</summary>
        <ul>{folioPreferences(creative).map(({ key, label, value }) => <li key={key}>
          <button type="button" className={styles.textAction} id={`preset-preference-${key}`} disabled={locked}
            aria-expanded={revising === key} onClick={() => setRevising(revising === key ? undefined : key)}>{label} · {value}</button>
          {revising === key && !locked && <GuidedQuestion questionKey={key} demo={false} answer={creative.preferenceDrafts?.[key] ?? ""}
            onDraft={updatePreferenceDraft} onAnswer={(field, answer) => {
            onChange((state) => setAtelierPreference(state, field, answer));
            setRevising(undefined);
            document.getElementById(`preset-preference-${key}`)?.focus();
          }} />}
        </li>)}</ul>
      </details>}
      {presetShape && !creative.draft && !locked && <div className="flex flex-wrap gap-2" aria-label="Shape suggestions" role="group">
        {["Refine the silhouette", "Soften the edges", "Make the band slimmer"].map((direction) =>
          <Button key={direction} type="button" size="customer-sm" variant="customer-secondary"
            onClick={() => { onChange((state) => ({ ...state, draft: direction })); prompt.current?.focus(); }}>{direction}</Button>)}
      </div>}
      {!lockPresetSpecifications && !presetShape && !cinematic && <div>
      {creative.messages.length > 0 && <button type="button" className="flex min-h-11 items-center gap-2 text-sm font-semibold"
        disabled={locked} aria-expanded={exploring} aria-controls="atelier-starters" onClick={() => setExploring(!exploring)}>
        Explore another detail <ChevronDown size={15} className={`transition-transform duration-200 motion-reduce:transition-none ${exploring ? "rotate-180" : ""}`} aria-hidden />
      </button>}
      <div id="atelier-starters" hidden={creative.messages.length > 0 && !exploring}
        className={cn("flex flex-wrap gap-x-2 gap-y-0.5")} role="group" aria-label="Design suggestions">
        {Object.entries(reference ? presetTools : originalTools).map(([key, label]) => {
          const topic = key as AtelierTopic;
          const Icon = icons[topic];
          return <button key={key} type="button" disabled={locked} aria-pressed={creative.topic === topic}
            className="group inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-(--luminous-ocean) hover:bg-white aria-pressed:bg-white aria-pressed:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:opacity-55"
            onClick={() => chooseTopic(topic)}>
            {Icon && <Icon size={15} strokeWidth={1.6} aria-hidden />}
            <span>{label}</span>
          </button>;
        })}
      </div>
      </div>}
      <form data-studio-composer="" onSubmit={(event) => void send(event)} className={cn(styles.composer, "grid gap-2",
        presetShape && "rounded-xl border border-ring-primary/12 bg-(--luminous-porcelain) p-3")} onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }} onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        void addReference(event.dataTransfer.files[0]);
      }}>
        <label htmlFor="atelier-prompt" className="sr-only">Design prompt</label>
        <textarea ref={prompt} id="atelier-prompt" rows={2} maxLength={1200} spellCheck
          disabled={cinematic?.floating ? disabled : locked} readOnly={Boolean(cinematic?.floating && phase === "sending")}
          aria-describedby="atelier-composer-status" value={creative.draft}
          className="block min-h-20 w-full field-sizing-content resize-y rounded-lg bg-transparent px-2 py-2 text-base leading-relaxed focus-visible:outline-ring-primary"
          placeholder={presetShape ? "Describe a change to this ring’s shape…" : cinematic?.placeholder ?? (creative.topic ? hints[creative.topic] : "Describe what you have in mind…")}
          onChange={(event) => { const draft = event.target.value; onChange((state) => ({ ...state, draft })); }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }} />
        {!presetShape && creative.topic === "engraving" && <AtelierChoices label="Placement preference" choices={placementOptions} value={creative.placement ?? ""} disabled={locked}
          onChange={(placement) => onChange((state) => ({ ...state, placement: placement || undefined }))} />}
        {!lockPresetSpecifications && creative.topic === "size" && <div><label className="grid gap-2 text-sm font-semibold">Requested MEMORA size
          <input className={field} inputMode="decimal" maxLength={32} value={creative.size ?? ""} disabled={locked}
            onChange={(event) => { const size = event.target.value; onChange((state) => ({ ...state, size: size || undefined })); }} />
        </label>
          {range && <p className="mt-1 text-xs text-(--luminous-muted)">{size > 0 ? catalogSize ? "Available for this catalog ring."
            : `Outside this ring’s catalog range (${range.join("–")}).` : `Catalog range ${range.join("–")}.`}</p>}
          {catalogSize && onCatalogSize && <button type="button" className={link} onClick={onCatalogSize}>Choose in Ring size</button>}
        </div>}
        {creative.topic === "stone" && onCatalogStones && <div><p className="text-xs text-(--luminous-muted)">Use a note for new settings or changes to the number of stones.</p>
          <button type="button" className={link} onClick={onCatalogStones}>Browse catalog gemstones</button></div>}
        {lockPresetSpecifications && creative.topic === "shape" &&
          <p className="text-xs text-(--luminous-muted)">Describe changes to the ring shape. The atelier can save a brief for review while you keep the original preset.</p>}
        {Boolean(creative.attachments.length || creative.inspiration?.length) && <ul aria-label="References for this note" data-dialogue-attachments={cinematic?.floating ? "" : undefined}
          className="flex flex-wrap gap-2">{creative.attachments.map((item) =>
          <AtelierAttachmentPreview key={item.id} item={item} owner={owner} disabled={locked || savingFile} onRemove={() => {
            if (fileBusy.current || request.current) return;
            fileBusy.current = true;
            setSavingFile(true);
            const retained = creative.messages.some((message) => message.attachments?.some(({ id }) => id === item.id));
            void (retained ? Promise.resolve() : deleteAtelierReference(owner, item.id)).then(() => {
              if (mounted.current) onChange((state) => ({ ...state, attachments: state.attachments.filter(({ id }) => id !== item.id) }));
            }, () => { if (mounted.current) setFileStatus("Could not remove this image. Try again."); }).finally(() => {
              fileBusy.current = false;
              if (mounted.current) setSavingFile(false);
            });
          }} />)}
          {creative.inspiration?.map((id) => <AtelierInspirationPreview key={id} id={id} disabled={locked}
            onRemove={() => onChange((state) => toggleAtelierInspiration(state, id))} />)}
        </ul>}
        {cinematic?.briefReferences}
        <div data-dialogue-footer={cinematic?.floating || undefined} className="flex flex-wrap items-center justify-between gap-2 border-t border-ring-primary/10 pt-2">
          <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            const image = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void addReference(image);
          }} />
          <button type="button" data-atelier-reference-action={cinematic?.localGuide || undefined}
            disabled={locked || savingFile || referenceCount >= 3} onClick={() => file.current?.click()}
            className={buttonVariants({ variant: "sculptural-utility", size: "customer", className: "gap-1.5 px-1 pr-2 text-xs" })}>
            {cinematic?.floating || presetShape ? <Paperclip size={19} aria-hidden /> : <ActionMedallion icon={ImagePlus} tone="soft" className="size-7" />} {presetShape ? "Add inspiration" : "Add reference"}
            {cinematic?.floating && referenceCount > 0 && <span aria-label={`${referenceCount} of 3 references`}>{referenceCount}/3</span>}
          </button>
          {cinematic?.floating && <span data-dialogue-keyhint aria-hidden>Enter to send</span>}
          <Button type={phase === "sending" ? "button" : "submit"} variant={phase === "sending" ? "customer-secondary" : "sculptural-studio"} size="customer"
            aria-label={cinematic?.floating ? phase === "sending" ? "Cancel sending" : phase === "failed" ? "Retry" : cinematic.label : undefined}
            data-dialogue-send={cinematic?.floating ? "" : undefined}
            disabled={phase !== "sending" && (locked || savingFile || (cinematic?.onSaveBrief ? !canSaveBrief : maxReached || !canSend))}
            onClick={phase === "sending" ? () => request.current?.abort() : undefined}>
            {cinematic?.floating ? phase === "sending" ? <X key="cancel" size={21} aria-hidden /> : <><span data-dialogue-send-label>{phase === "failed" ? "Retry" : "Send"}</span><ArrowUp key="send" size={18} aria-hidden /></>
              : phase === "sending" ? "Cancel" : phase === "failed" ? "Retry" : presetShape ? "Review refinement request" : cinematic?.label ?? "Save idea"}
          </Button>
        </div>
        <p id="atelier-composer-status" role="status" className="px-1 text-xs leading-relaxed text-(--luminous-muted)">
          {simulated && "Guided demo · "}
          {phase === "sending" ? cinematic?.floating ? "Exploring your idea…" : simulated ? "Preparing the next question…" : "Saving idea…" : phase === "sent" && !cinematic?.floating ? "Idea saved on this device."
            : phase === "cancelled" ? "Cancelled. Your draft is still here."
              : phase === "failed" ? "Could not continue. Your draft is still here." : maxReached ? "Your device brief has reached its note limit." : cinematic?.floating ? fileStatus
                : cinematic?.referenceByteLimit ? "Notes stay on this device. Only approved input is shared for generation."
                  : "Your brief and references stay on this device."}
        </p>
        {fileStatus && !cinematic?.floating && <p role="status" className="px-1 text-xs text-(--luminous-muted)">{fileStatus}</p>}
        {simulated && !locked && (!cinematic || phase === "failed") && <button type="button" className={`${styles.textAction} justify-self-start text-xs`} onClick={() => {
          setManual(true);
          setPhase("idle");
          prompt.current?.focus({ preventScroll: true });
        }}>Continue manually</button>}
      </form>
      {cinematic?.secondary}
      {reference && (presetShape ? shapeReview?.outsidePreset : creative.topic === "shape") && onNewDesign &&
        <button type="button" className={`${link} justify-self-start`} onClick={onNewDesign}>Start an original design</button>}
      </>}
    </div>;

  return cinematic ? <div hidden={hidden}>{content}</div> : <AtelierPanel
    title={presetShape ? "Refine this shape." : reference ? "Refine your preset" : introduction ? "Start your design brief" : "Develop your design"}
    headingId="atelier-creative-title" hidden={hidden} editorial>{content}</AtelierPanel>;
}
