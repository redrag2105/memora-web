"use client";

import { ArrowUp, Gem, ImagePlus, PencilLine, Ruler, Shapes, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { atelierMessageLimit, creativeRequests, creativeTopics, recordAtelierMessage, setAtelierRequestApplied,
  type AtelierCreativeState, type AtelierTopic } from "@/lib/catalog/atelier-creative-state";
import { deleteAtelierReference, storeAtelierReference } from "@/lib/catalog/atelier-reference-storage";
import { checkAtelierQaSubmission } from "@/lib/catalog/atelier-conversation-qa";
import { studioSizeNumber } from "@/lib/catalog/studio-size";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { AtelierAttachmentPreview } from "./atelier-attachments";
import { LockedPresetReference } from "./atelier-creative";
import { AtelierPanel } from "./atelier-shell";

const presetTools = { engraving: "Engrave a message", shape: "Adjust the profile", stone: "Explore stone placement", size: "Request a custom size" };
const originalTools = { shape: "Describe a shape", style: "Explore a style", inspiration: "Add inspiration", memory: "Start with a memory" };
const icons = { engraving: PencilLine, shape: Shapes, stone: Gem, size: Ruler, style: Sparkles, inspiration: ImagePlus, memory: Sparkles };
const hints: Record<AtelierTopic, string> = {
  engraving: "What words should the ring carry?", shape: "Describe the silhouette or profile you have in mind…",
  stone: "Describe where and how you’d place the stone…", size: "Add any sizing context…",
  style: "Describe a finish, era or aesthetic…", inspiration: "What detail should we take from your reference?",
  memory: "What memory would you like the ring to hold?",
};
const link = "min-h-11 rounded px-1.5 text-sm font-semibold underline decoration-ring-primary/30 underline-offset-4 hover:decoration-current";
const field = "min-h-11 w-full rounded-lg border border-ring-primary/18 bg-white px-3 text-base";

export function AtelierConversation({ owner, creative, onChange, onAccept, reference, disabled, hidden, onCatalogStones, onNewDesign }: {
  owner: string; creative: AtelierCreativeState; onChange: (update: (state: AtelierCreativeState) => AtelierCreativeState) => void;
  onAccept: (state: AtelierCreativeState) => boolean; reference?: { name: string; photos?: readonly string[]; templateId?: string; sizeRange?: [number, number] };
  disabled?: boolean; hidden?: boolean; onCatalogStones?: () => void; onNewDesign?: () => void;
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
  const gallery = useCatalogRequest(reference?.templateId && !reference.photos && !hidden
    ? `/api/catalog/studio?ring=${reference.templateId}&part=references` : undefined);
  const galleryData = gallery.data as { templateId?: string; photos?: unknown[] } | undefined;
  const photos = reference?.photos ?? (galleryData?.templateId === reference?.templateId
    ? galleryData?.photos?.filter((src): src is string => typeof src === "string") : undefined) ?? [];
  const { applied } = creativeRequests(creative);
  const locked = disabled || phase === "sending";
  const range = reference?.sizeRange;
  const size = creative.size && studioSizeNumber(creative.size);
  const canSend = Boolean(creative.draft.trim() || (creative.topic === "size" && size && size > 0));
  const maxReached = creative.messages.length >= atelierMessageLimit;

  useEffect(() => {
    mounted.current = true;
    if (process.env.NODE_ENV === "development") queueMicrotask(() => {
      try { if (mounted.current) setQa(sessionStorage.getItem("memora:atelier-qa") === "1"); } catch { /* QA is opt-in. */ }
    });
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || request.current || fileBusy.current || !canSend || maxReached) return;
    const next = recordAtelierMessage(creative, crypto.randomUUID());
    if (next === creative) return;
    const controller = new AbortController();
    request.current = controller;
    setPhase("sending");
    try {
      if (qa) await checkAtelierQaSubmission(next.messages.at(-1)!, controller.signal);
      controller.signal.throwIfAborted();
      setPhase(onAccept(next) ? "sent" : "failed");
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
    onChange((state) => ({ ...state, topic: state.topic === topic ? undefined : topic }));
    prompt.current?.focus({ preventScroll: true });
  }

  return <AtelierPanel mode="customize" title={reference ? "Make the details yours." : "Begin with an idea."} headingId="atelier-creative-title" hidden={hidden} editorial>
    <div className="grid gap-4">
      {reference && <LockedPresetReference name={reference.name} photos={photos} />}
      <section aria-label="Design conversation" className="grid gap-3">
        <div className="flex items-start gap-3 pt-2">
          <Sparkles size={19} className="mt-1 shrink-0 text-(--luminous-muted)" aria-hidden />
          <div><p className="text-sm font-semibold">{reference ? "What would you like to refine?" : "What should this ring hold?"}</p>
            <p className="text-sm leading-relaxed text-(--luminous-muted)">{reference ? "Keep the original form and write a request for the details you want to change." : "Start with a shape, an image, or a memory. Build your brief one detail at a time."}</p></div>
        </div>
        {creative.messages.length > 0 && <ol className="grid gap-2">{creative.messages.map((message) => {
          const isApplied = creative.applied.includes(message.id);
          return <li key={message.id} className="ml-3 rounded-xl border-l-2 border-(--luminous-solid-gold) bg-(--luminous-porcelain)/80 px-3 pt-3 motion-safe:animate-in motion-safe:fade-in-0 sm:ml-7">
            <div className="flex flex-wrap justify-between gap-x-3 text-xs font-semibold text-(--luminous-muted)">
              <span>{message.topic ? creativeTopics[message.topic] : "Your request"}</span><span>{isApplied ? "In design brief" : "Unapplied"}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm">{message.text}</p>
            {message.size && <p className="text-xs text-(--luminous-muted)">MEMORA size {message.size}</p>}
            {message.placement && <p className="text-xs text-(--luminous-muted)">Placement · {message.placement}</p>}
            <button type="button" disabled={locked} className={link} onClick={() => onChange((state) => setAtelierRequestApplied(state, message.id, !isApplied))}>
              {isApplied ? "Remove from brief" : "Add to design brief"}
            </button>
          </li>;
        })}</ol>}
      </section>
      <div className="flex flex-wrap gap-x-1.5 gap-y-1" role="group" aria-label="Design suggestions">
        {Object.entries(reference ? presetTools : originalTools).map(([key, label]) => {
          const topic = key as AtelierTopic;
          const Icon = icons[topic];
          return <button key={key} type="button" disabled={locked} aria-pressed={creative.topic === topic}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-ring-primary/15 px-2.5 text-xs font-semibold transition-colors hover:bg-white aria-pressed:border-ring-primary aria-pressed:bg-(--luminous-glacier) motion-reduce:transition-none"
            onClick={() => chooseTopic(topic)}><Icon size={14} aria-hidden />{label}</button>;
        })}
      </div>
      <form onSubmit={(event) => void send(event)} className="grid gap-2 rounded-2xl border border-ring-primary/20 bg-(--luminous-porcelain) p-2.5 focus-within:border-ring-primary/60 sm:p-3">
        {creative.topic === "engraving" && <label className="grid gap-1 text-xs font-semibold">Engraving placement preference
          <select className={field} value={creative.placement ?? ""} disabled={locked}
            onChange={(event) => { const placement = event.target.value; onChange((state) => ({ ...state, placement: placement || undefined })); }}>
            <option value="">Help me choose</option><option>Inside the band</option><option>Outside the band</option><option>On the face</option>
          </select>
        </label>}
        {creative.topic === "size" && <label className="grid gap-1 text-xs font-semibold">Requested MEMORA size
          <input className={field} inputMode="decimal" maxLength={32} value={creative.size ?? ""} disabled={locked}
            onChange={(event) => { const size = event.target.value; onChange((state) => ({ ...state, size: size || undefined })); }} />
          {range && <span className="font-normal text-(--luminous-muted)">{size && (size < range[0] || size > range[1])
            ? `Outside the catalog range (${range.join("–")}). A custom size needs review.` : `Catalog range ${range.join("–")}. Choose a purchasable size in Configure.`}</span>}
        </label>}
        {creative.topic === "stone" && onCatalogStones && <button type="button" className={`${link} justify-self-start`} onClick={onCatalogStones}>Browse catalog gemstones</button>}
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
        {creative.attachments.length > 0 && <ul aria-label="Private image references" className="flex flex-wrap gap-2">{creative.attachments.map((item) =>
          <AtelierAttachmentPreview key={item.id} item={item} owner={owner} disabled={locked || savingFile} onRemove={() => {
            void deleteAtelierReference(owner, item.id).then(() => {
              if (mounted.current) onChange((state) => ({ ...state, attachments: state.attachments.filter(({ id }) => id !== item.id) }));
            }, () => { if (mounted.current) setFileStatus("Could not remove this image. Try again."); });
          }} />)}</ul>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ring-primary/10 pt-2">
          <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            const image = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void addReference(image);
          }} />
          <button type="button" disabled={locked || savingFile || creative.attachments.length >= 3} onClick={() => file.current?.click()}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-semibold hover:bg-ring-primary/8 disabled:opacity-55">
            <ImagePlus size={17} aria-hidden /> Add reference
          </button>
          {phase === "sending" ? <button type="button" className={link} onClick={() => request.current?.abort()}>Cancel</button>
            : <button type="submit" disabled={locked || savingFile || maxReached || !canSend}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-(--luminous-ocean) px-3 text-sm font-semibold text-white hover:bg-(--luminous-midnight) disabled:opacity-55">
              {phase === "failed" ? "Retry" : "Send"}<ArrowUp size={16} aria-hidden />
            </button>}
        </div>
        <p id="atelier-composer-status" role="status" className="px-1 text-xs leading-relaxed text-(--luminous-muted)">
          {qa ? "QA conversation adapter · device only. " : "Private device brief · text and images stay on this device. "}
          {phase === "sending" ? "Saving message…" : phase === "sent" ? "Message saved." : phase === "cancelled" ? "Cancelled. Your draft is still here."
            : phase === "failed" ? "Message could not be saved. Your draft is still here." : maxReached ? "This conversation has reached its device limit." : "Use images only. Enter to send, Shift+Enter for a new line."}
        </p>
        {fileStatus && <p role="status" className="px-1 text-xs text-(--luminous-muted)">{fileStatus}</p>}
      </form>
      <div className="border-t border-ring-primary/12 pt-3 text-sm text-(--luminous-muted)">
        <p>{applied.length ? `${applied.length} ${applied.length === 1 ? "request" : "requests"} in the design brief. Custom quotation required.`
          : reference ? "The catalog preview and estimate reflect your Configure selections." : "An atelier review and quotation are needed to turn this brief into a ring."}</p>
        {reference && creative.topic === "shape" && onNewDesign && <button type="button" className={link} onClick={onNewDesign}>Start a new design for a different silhouette</button>}
      </div>
    </div>
  </AtelierPanel>;
}
