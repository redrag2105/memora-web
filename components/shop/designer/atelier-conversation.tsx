"use client";

import { ArrowUp, ChevronDown, Ellipsis, Gem, Heart, ImagePlus, Paintbrush, PencilLine, Ruler, Shapes } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { cn } from "@/lib/utils";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { atelierMessageLimit, changeAtelierTopic, creativeRequests, creativeTopics, recordAtelierMessage, setAtelierRequestApplied, toggleAtelierInspiration,
  type AtelierCreativeState, type AtelierTopic } from "@/lib/catalog/atelier-creative-state";
import { deleteAtelierReference, storeAtelierReference } from "@/lib/catalog/atelier-reference-storage";
import { checkAtelierQaSubmission } from "@/lib/catalog/atelier-conversation-qa";
import { isStudioSize, studioSizeNumber } from "@/lib/catalog/studio-size";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { AtelierAttachmentPreview, AtelierInspirationPreview } from "./atelier-attachments";
import { AtelierChoices } from "./atelier-choices";
import { LockedPresetReference } from "./atelier-creative";
import { AtelierPanel } from "./atelier-shell";

const presetTools = { engraving: "Engraving", shape: "Shape & details", stone: "Gemstones", size: "Custom size", other: "Other" };
const originalTools = { shape: "Describe a shape", style: "Explore a style", inspiration: "Add inspiration", memory: "Start with a memory" };
const icons = { engraving: PencilLine, shape: Shapes, stone: Gem, size: Ruler, style: Paintbrush, inspiration: ImagePlus, memory: Heart, other: Ellipsis };
const hints: Record<AtelierTopic, string> = {
  engraving: "What words should the ring carry?", shape: "Describe the silhouette or profile you have in mind…",
  stone: "Describe where and how you’d place the stone…", size: "Add any sizing context…",
  style: "Describe a finish, era or aesthetic…", inspiration: "What detail should we take from your reference?",
  memory: "What memory would you like the ring to hold?", other: "Describe the detail you have in mind…",
};
const placementOptions = [
  { label: "Inner band", value: "Inside the band" }, { label: "Outer band", value: "Outside the band" },
  { label: "Ring face", value: "On the face" }, { label: "Help me choose", value: "" },
];
const link = "min-h-11 rounded px-1.5 text-sm font-semibold underline decoration-ring-primary/30 underline-offset-4 hover:decoration-current";
const field = "min-h-11 w-full rounded-lg border border-ring-primary/18 bg-white px-3 text-base";

export function AtelierConversation({ owner, creative, onChange, onAccept, reference, disabled, hidden, onCatalogStones, onCatalogSize, onNewDesign }: {
  owner: string; creative: AtelierCreativeState; onChange: (update: (state: AtelierCreativeState) => AtelierCreativeState) => void;
  onAccept: (state: AtelierCreativeState) => boolean; reference?: { name: string; photos?: readonly string[]; templateId?: string; sizeRange?: [number, number] };
  disabled?: boolean; hidden?: boolean; onCatalogStones?: () => void; onCatalogSize?: () => void; onNewDesign?: () => void;
}) {
  const prompt = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const fileBusy = useRef(false);
  const mounted = useRef(false);
  const [phase, setPhase] = useState<"idle" | "sending" | "sent" | "failed" | "cancelled">("idle");
  const [fileStatus, setFileStatus] = useState("");
  const [savingFile, setSavingFile] = useState(false);
  const [qa, setQa] = useState(false);
  const [exploring, setExploring] = useState(false);
  const latest = useRef({ creative, onAccept, disabled });
  useLayoutEffect(() => { latest.current = { creative, onAccept, disabled }; }, [creative, onAccept, disabled]);
  const gallery = useCatalogRequest(reference?.templateId && !reference.photos
    ? `/api/catalog/studio?ring=${reference.templateId}&part=references` : undefined);
  const galleryData = gallery.data as { templateId?: string; photos?: unknown[] } | undefined;
  const photos = reference?.photos ?? (galleryData?.templateId === reference?.templateId
    ? galleryData?.photos?.filter((src): src is string => typeof src === "string") : undefined) ?? [];
  const { pending } = creativeRequests(creative);
  const locked = disabled || phase === "sending";
  const range = reference?.sizeRange;
  const size = studioSizeNumber(creative.size ?? "");
  const catalogSize = creative.topic === "size" && Boolean(range && isStudioSize(creative.size ?? "", { minSize: range[0], maxSize: range[1] }));
  const canSend = Boolean(creative.draft.trim() || (creative.topic === "size" && size > 0 && !catalogSize) || creative.attachments.length || creative.inspiration?.length);
  const maxReached = creative.messages.length >= atelierMessageLimit;

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === "development") queueMicrotask(() => {
      try { if (mounted.current) setQa(sessionStorage.getItem("memora:atelier-qa") === "1"); } catch { /* QA is opt-in. */ }
    });
  }, []);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || request.current || fileBusy.current || !canSend || maxReached) return;
    const next = recordAtelierMessage(catalogSize ? { ...creative, size: undefined } : creative, crypto.randomUUID(),
      reference?.templateId ? { id: reference.templateId, photos } : undefined);
    if (next.messages.length === creative.messages.length) return;
    const controller = new AbortController();
    request.current = controller;
    setPhase("sending");
    try {
      if (qa) await checkAtelierQaSubmission(next.messages.at(-1)!, controller.signal);
      controller.signal.throwIfAborted();
      const current = latest.current;
      if (!mounted.current) return;
      const accepted = !current.disabled && current.creative === creative && current.onAccept(next);
      if (accepted) { setExploring(false); setFileStatus(""); }
      setPhase(accepted ? "sent" : "failed");
    } catch {
      if (mounted.current) setPhase(controller.signal.aborted ? "cancelled" : "failed");
    } finally {
      request.current = null;
      if (mounted.current) requestAnimationFrame(() => prompt.current?.focus({ preventScroll: true }));
    }
  }

  async function addReference(image?: File) {
    if (!image || disabled || fileBusy.current || request.current) return;
    if (!/^image\/(jpeg|png|webp)$/.test(image.type) || !image.size || image.size > 5 * 1024 * 1024 || creative.attachments.length >= 3) {
      setFileStatus("Choose up to three JPG, PNG or WebP images, 5 MB each.");
      return;
    }
    fileBusy.current = true;
    setSavingFile(true);
    setFileStatus("Saving reference on this device…");
    const item = { id: crypto.randomUUID(), name: image.name.slice(0, 160) };
    try {
      const bitmap = await createImageBitmap(image);
      bitmap.close();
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
    if (topic === "other") prompt.current?.focus();
  }

  return <AtelierPanel mode="customize" title={reference ? "Make the details yours." : "Begin with an idea."} headingId="atelier-creative-title" hidden={hidden} editorial>
    <div className="grid gap-4">
      {reference && <LockedPresetReference name={reference.name} photos={photos} />}
      {creative.messages.length > 0 && <section aria-label="Design notes">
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
            {(isApplied || isPending) && <button type="button" disabled={locked} className={link} onClick={() => onChange((state) => setAtelierRequestApplied(state, message.id, !isApplied))}>
              {isApplied ? "Remove from brief" : "Add as a custom request"}
            </button>}
          </li>;
        })}</ol>
      </section>}
      <div>
      {creative.messages.length > 0 && <button type="button" className="flex min-h-11 items-center gap-2 text-sm font-semibold"
        disabled={locked} aria-expanded={exploring} aria-controls="atelier-starters" onClick={() => setExploring(!exploring)}>
        Explore another detail <ChevronDown size={15} className={`transition-transform duration-200 motion-reduce:transition-none ${exploring ? "rotate-180" : ""}`} aria-hidden />
      </button>}
      <div id="atelier-starters" hidden={creative.messages.length > 0 && !exploring}
        className={cn("grid gap-1", reference ? "grid-cols-5 max-[359px]:grid-cols-3" : "grid-cols-4")} role="group" aria-label="Design suggestions">
        {Object.entries(reference ? presetTools : originalTools).map(([key, label]) => {
          const topic = key as AtelierTopic;
          const Icon = icons[topic];
          return <button key={key} type="button" disabled={locked} aria-pressed={creative.topic === topic}
            className="group grid min-h-16 min-w-0 cursor-pointer content-start justify-items-center gap-1.5 rounded-xl px-0.5 py-1 text-center text-[11px] leading-tight font-semibold text-(--luminous-ocean) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:opacity-55 sm:text-xs"
            onClick={() => chooseTopic(topic)}>
            <ActionMedallion icon={Icon} tone="soft" className="size-10 border border-transparent transition-colors group-hover:border-ring-primary/25 group-aria-pressed:bg-(--luminous-ocean) group-aria-pressed:text-(--luminous-solid-gold) motion-reduce:transition-none sm:size-11" />
            <span>{label}</span>
          </button>;
        })}
      </div>
      </div>
      <form onSubmit={(event) => void send(event)} className="grid gap-2 rounded-2xl border border-ring-primary/18 bg-white/75 p-2.5 focus-within:border-ring-primary/55 sm:p-3">
        <label htmlFor="atelier-prompt" className="sr-only">Design prompt</label>
        <textarea ref={prompt} id="atelier-prompt" rows={2} maxLength={1200} spellCheck disabled={locked}
          aria-describedby="atelier-composer-status" value={creative.draft}
          className="block min-h-20 w-full field-sizing-content resize-y rounded-lg bg-transparent px-2 py-2 text-base leading-relaxed focus-visible:outline-ring-primary"
          placeholder={creative.topic ? hints[creative.topic] : "Describe what you have in mind…"}
          onChange={(event) => { const draft = event.target.value; onChange((state) => ({ ...state, draft })); }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }} />
        {creative.topic === "engraving" && <AtelierChoices label="Placement preference" choices={placementOptions} value={creative.placement ?? ""} disabled={locked}
          onChange={(placement) => onChange((state) => ({ ...state, placement: placement || undefined }))} />}
        {creative.topic === "size" && <div><label className="grid gap-2 text-sm font-semibold">Requested MEMORA size
          <input className={field} inputMode="decimal" maxLength={32} value={creative.size ?? ""} disabled={locked}
            onChange={(event) => { const size = event.target.value; onChange((state) => ({ ...state, size: size || undefined })); }} />
        </label>
          {range && <p className="mt-1 text-xs text-(--luminous-muted)">{size > 0 ? catalogSize ? "Available for this catalog ring."
            : `Outside this ring’s catalog range (${range.join("–")}).` : `Catalog range ${range.join("–")}.`}</p>}
          {catalogSize && onCatalogSize && <button type="button" className={link} onClick={onCatalogSize}>Choose in Ring size</button>}
        </div>}
        {creative.topic === "stone" && onCatalogStones && <div><p className="text-xs text-(--luminous-muted)">Use a note for new settings or changes to the number of stones.</p>
          <button type="button" className={link} onClick={onCatalogStones}>Browse catalog gemstones</button></div>}
        {Boolean(creative.attachments.length || creative.inspiration?.length) && <ul aria-label="References for this note" className="flex flex-wrap gap-2">{creative.attachments.map((item) =>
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ring-primary/10 pt-2">
          <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            const image = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void addReference(image);
          }} />
          <button type="button" disabled={locked || savingFile || creative.attachments.length >= 3} onClick={() => file.current?.click()}
            className={buttonVariants({ variant: "sculptural-utility", size: "customer", className: "gap-1.5 px-1 pr-2 text-xs" })}>
            <ActionMedallion icon={ImagePlus} tone="soft" className="size-7" /> Add reference
          </button>
          {phase === "sending" ? <button type="button" className={link} onClick={() => request.current?.abort()}>Cancel</button>
            : <Button type="submit" variant="sculptural-studio" size="customer" disabled={locked || savingFile || maxReached || !canSend}>
              {phase === "failed" ? "Retry" : "Save note"}<ArrowUp size={16} aria-hidden />
            </Button>}
        </div>
        <p id="atelier-composer-status" role="status" className="px-1 text-xs leading-relaxed text-(--luminous-muted)">
          {qa && "QA conversation adapter · "}
          {phase === "sending" ? "Saving note…" : phase === "sent" ? "Note saved on this device." : phase === "cancelled" ? "Cancelled. Your draft is still here."
            : phase === "failed" ? "Could not save the note. Your draft is still here." : maxReached ? "Your device brief has reached its note limit." : "Private to this device. Add jewelry inspiration images here."}
        </p>
        {fileStatus && <p role="status" className="px-1 text-xs text-(--luminous-muted)">{fileStatus}</p>}
      </form>
      {reference && creative.topic === "shape" && onNewDesign && <button type="button" className={`${link} justify-self-start`} onClick={onNewDesign}>Start an original design</button>}
    </div>
  </AtelierPanel>;
}
