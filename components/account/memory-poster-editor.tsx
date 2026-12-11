"use client";

import { ArrowLeft, Check, Eye, ImagePlus, Images, LockKeyhole, PencilLine, RotateCcw, Type } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type FormEvent, type ReactNode, type Ref } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { accountClient } from "@/lib/account-client";
import { defaultMemoryCrop, memoryFieldName, memoryKitThumbnail, memoryPoster, memoryTextLength, type MemoryLayout } from "@/lib/memory-kit";
import { maxMemoryPhotoBytes, memoryMediaViewToken, memoryPhotoContentType } from "@/lib/memory-photo";
import { memorySignatureView, memoryTemplate, memoryTemplateReceipt } from "@/lib/memory-templates";
import { accountSignInHref } from "@/lib/account-destination";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { restorePosterDraft, type PhotoEdit, type PosterDraft } from "@/lib/memory-poster-draft";
import { MemoryPoster } from "./memory-poster";
import styles from "./memory-editor.module.css";

const endpoint = "/api/account/memory/poster";
const header = "X-Memory-Poster-View";
const responseSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("locked") }),
  z.object({ state: z.literal("ready"), poster: memoryPoster, template: memoryTemplate, revision: z.string(),
    view: memoryMediaViewToken, expiresAt: z.int(), signature: memorySignatureView.optional() }),
]);
type Prepared = Extract<z.output<typeof responseSchema>, { state: "ready" }>;
type PhotoDraft = PhotoEdit & { url?: string };
type View = z.output<typeof responseSchema> | { state: "loading" | "error" | "signed-out" };
const inputClass = styles.field;
const labelFor = (id: string) => memoryFieldName[id as keyof typeof memoryFieldName] ?? id;

export type MemoryPosterEditorHandle = { getDraft: () => PosterDraft | undefined };

export function MemoryPosterEditor({ cardId, orderId, orderHref, layout, templateName, templates, locked, onDirtyChange,
  editorRef, transferredDraft, onDraftRestored, onBusyChange }: {
  cardId: string; orderId?: string; orderHref?: string; layout: MemoryLayout; templateName: string; templates: ReactNode;
  locked?: boolean; onDirtyChange: (dirty: boolean) => void;
  editorRef: Ref<MemoryPosterEditorHandle>; transferredDraft?: PosterDraft; onDraftRestored: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [view, setView] = useState<View>({ state: "loading" });
  const [tab, setTab] = useState("words");
  const [mobileView, setMobileView] = useState<"preview" | "editor">();
  const [previewMode, setPreviewMode] = useState<"sample" | "live">();
  const [reloadOpen, setReloadOpen] = useState(false);
  const reloadTrigger = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Record<string, PhotoDraft | null>>({});
  const [overflow, setOverflow] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState(false);
  const [checkingPhoto, setCheckingPhoto] = useState(false);
  const [renewingAccess, setRenewingAccess] = useState(false);
  const [reviewVersion, setReviewVersion] = useState(0);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string; field?: string }>();
  const running = useRef<AbortController>(null);
  const retainedDraft = useRef<PosterDraft>(undefined);
  const pendingReview = useRef<z.output<typeof responseSchema>>(undefined);
  const photoCheck = useRef<AbortController>(null);
  const previewUrls = useRef(new Map<string, string>());
  const editPath = `${endpoint}?${new URLSearchParams({ card: cardId, ...(orderId && { order: orderId }) })}`;

  const clearPhotos = useCallback(() => {
    for (const url of previewUrls.current.values()) URL.revokeObjectURL(url);
    previewUrls.current.clear();
  }, []);
  useEffect(() => () => { running.current?.abort(); photoCheck.current?.abort(); clearPhotos(); }, [clearPhotos]);
  useEffect(() => { onBusyChange(pending || checkingPhoto || renewingAccess); }, [pending, checkingPhoto, renewingAccess, onBusyChange]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);
  const setFit = useCallback((id: string, fits: boolean) => setOverflow((current) => Boolean(current[id]) === !fits
    ? current : { ...current, [id]: !fits }), []);
  function show(data: z.output<typeof responseSchema>, draft = retainedDraft.current ?? transferredDraft) {
    if (data.state === "ready" && (data.template.kitTemplateId !== layout.id || data.template.templateVersion !== layout.version)) {
      throw new Error("The template changed in another tab. Your edits are held here until you reopen the current card.");
    }
    clearPhotos();
    if (data.state === "ready" && draft) {
      const restored = restorePosterDraft(data.poster, draft);
      setText(restored.text);
      setPhotos(Object.fromEntries(Object.entries(restored.photos).map(([id, photo]) => {
        if (!photo?.file) return [id, photo];
        const url = URL.createObjectURL(photo.file);
        previewUrls.current.set(id, url);
        return [id, { ...photo, url }];
      })));
      if (restored.textChangedElsewhere || restored.skippedPhotos > 0) {
        setFeedback({ error: false, text: "Some saved content changed. Review the carried edits before saving." });
      }
      retainedDraft.current = undefined;
      if (transferredDraft) onDraftRestored();
    } else {
      setPhotos({});
      setText(data.state === "ready" ? data.poster.text : {});
    }
    setOverflow({});
    setView(data);
  }

  async function request(options: RequestInit, kind: "open" | "unlock" | "save" | "renew") {
    if (running.current || (locked && kind !== "open" && kind !== "renew")) return false;
    const renewing = kind === "renew";
    const controller = new AbortController();
    running.current = controller;
    if (!renewing) { setFeedback(undefined); setPending(true); }
    else setRenewingAccess(true);
    if (kind === "open") setView({ state: "loading" });
    try {
      const carriedAccess = transferredDraft?.access;
      const prepared = kind === "open" && carriedAccess && carriedAccess.expiresAt > Date.now()
        ? { ...options, headers: { [header]: carriedAccess.view } } : options;
      const send = (init: RequestInit = prepared) => fetch(editPath, { cache: "no-store", credentials: "same-origin", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]), ...init });
      let response = await send();
      if (response.status === 401) {
        const session = await accountClient.recoverSession().catch(() => undefined);
        if (controller.signal.aborted) return false;
        if (session?.state === "signed-out") {
          retainedDraft.current = draftSnapshot() ?? transferredDraft;
          show({ state: "locked" });
          setView({ state: "signed-out" });
          return false;
        }
        if (session?.state === "signed-in" && kind !== "save") response = await send(options);
      }
      const issueSchema = z.object({ error: z.string(), field: z.string().optional(), code: z.string().optional() });
      let payload: unknown = await response.json();
      const proofIssue = response.status === 403 ? issueSchema.safeParse(payload).data?.code : undefined;
      const viewRejected = proofIssue === "MEMORY_VIEW_EXPIRED";
      const writeConfirmed = proofIssue === "MEMORY_POSTER_SAVED";
      const expiredWrite = kind === "save" && (response.status === 401 || viewRejected || writeConfirmed);
      if (expiredWrite && !controller.signal.aborted) {
        const draft = writeConfirmed ? undefined : draftSnapshot();
        response = await send({});
        payload = await response.json();
        if (response.ok && !controller.signal.aborted) {
          const refreshed = responseSchema.parse(payload);
          if (viewRejected && refreshed.state === "ready" && view.state === "ready" && refreshed.revision === view.revision &&
            refreshed.template.id === view.template.id && refreshed.template.templateVersion === view.template.templateVersion) {
            // The server rejected the proof before accepting any part of the write.
            response = await send({ ...options, headers: { [header]: refreshed.view } });
            payload = await response.json();
            if (!controller.signal.aborted && !response.ok) setView(refreshed);
          } else {
            if (refreshed.state === "locked") retainedDraft.current = draft;
            show(refreshed, draft);
            if (refreshed.state === "ready") setFeedback({ error: false,
              text: writeConfirmed ? "Poster saved." : "Access restored. Review your edits and save when ready." });
            return true;
          }
        }
      }
      if (controller.signal.aborted) return false;
      if (!response.ok) {
        const issue = issueSchema.parse(payload);
        if (!renewing) setFeedback({ error: true, text: issue.error, field: issue.field });
        if (kind === "open") setView({ state: "error" });
        return false;
      }
      const result = responseSchema.parse(payload);
      if (result.state === "ready" && (result.template.kitTemplateId !== layout.id || result.template.templateVersion !== layout.version)) {
        throw new Error("The template changed in another tab. Open its current version to continue editing.");
      }
      if (renewing && result.state === "ready" && view.state === "ready" && result.revision === view.revision) {
        setView(result);
      } else if (renewing) {
        // Do not replace state from a render captured before the user finished typing.
        pendingReview.current = result;
        setReviewVersion((value) => value + 1);
      } else show(result);
      if (kind === "save") setFeedback({ error: false, text: "Poster saved." });
      return true;
    } catch (error) {
      if (controller.signal.aborted) return false;
      if (kind === "open") setView({ state: "error" });
      if (!renewing) setFeedback({ error: true, text: error instanceof Error && error.message.startsWith("The template changed")
        ? error.message : kind === "save" ? "We couldn’t confirm the save. Your changes are still here." : "The editor could not be opened. Try again." });
      return false;
    } finally {
      if (running.current === controller) running.current = null;
      if (!controller.signal.aborted && !renewing) setPending(false);
      if (!controller.signal.aborted && renewing) setRenewingAccess(false);
    }
  }

  async function toggleSignature(current: Prepared) {
    if (running.current || locked || current.expiresAt <= Date.now()) return;
    const controller = new AbortController();
    running.current = controller;
    const options = { cache: "no-store", credentials: "same-origin", redirect: "error",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]) } as const;
    const signatureVisible = current.template.signatureVisible !== true;
    setPending(true);
    setFeedback({ error: false, text: "Saving signature…" });
    let confirmedWrite = false;
    try {
      const response = await fetch("/api/account/memory/templates", { ...options, method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId, orderId, templateId: current.template.id, signatureVisible }) });
      if (!response.ok) throw new Error("Signature change unavailable");
      const receipt = memoryTemplateReceipt.parse(await response.json());
      if (receipt.template?.id !== current.template.id || receipt.template.templateVersion !== current.template.templateVersion ||
          receipt.signatureVisible !== signatureVisible) throw new Error("Signature receipt changed");
      controller.signal.throwIfAborted();
      const confirmed = { ...current, template: { ...receipt.template, signatureVisible }, signature: undefined };
      confirmedWrite = true;
      setView(confirmed);
      setPreviewMode("live");
      setFeedback({ error: false, text: "Signature preference saved." });
      const readback = await fetch(editPath, { ...options, headers: { [header]: current.view } });
      if (!readback.ok) return;
      const next = responseSchema.parse(await readback.json());
      if (!controller.signal.aborted && next.state === "ready" && next.revision === current.revision &&
          next.template.id === current.template.id && next.template.templateVersion === current.template.templateVersion &&
          next.template.signatureVisible === signatureVisible) setView(next);
    } catch {
      if (!controller.signal.aborted && !confirmedWrite) setFeedback({ error: true, text: "Check the saved signature preference before trying again." });
    } finally {
      if (running.current === controller) running.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const openPrepared = useEffectEvent(() => { void request({}, "open"); });
  useEffect(() => {
    const queued = window.setTimeout(openPrepared, 0);
    return () => window.clearTimeout(queued);
  }, [editPath]);

  const renewPrepared = useEffectEvent(() => request({}, "renew"));
  const expiresAt = view.state === "ready" ? view.expiresAt : undefined;
  useEffect(() => {
    if (!expiresAt || pending || checkingPhoto) return;
    let stopped = false;
    let attempts = 0;
    let timer: number | undefined;
    async function renew() {
      if (Date.now() < expiresAt! || document.hidden || stopped || running.current || attempts >= 3) return;
      attempts++;
      if (!await renewPrepared() && !stopped) {
        if (attempts < 3) timer = window.setTimeout(renew, attempts * 1400);
        else setFeedback({ error: true, text: "Couldn’t restore access right now. Your edits are still here." });
      }
    }
    timer = window.setTimeout(renew, Math.max(50, expiresAt - Date.now() + 50));
    document.addEventListener("visibilitychange", renew);
    window.addEventListener("pageshow", renew);
    return () => { stopped = true; window.clearTimeout(timer); document.removeEventListener("visibilitychange", renew); window.removeEventListener("pageshow", renew); };
  }, [expiresAt, pending, checkingPhoto]);

  async function selectPhoto(id: string, file?: File) {
    if (!file) return;
    if (file.size > maxMemoryPhotoBytes) return setFeedback({ error: true, text: "Each photo must be 8 MB or smaller.", field: id });
    photoCheck.current?.abort();
    const check = new AbortController();
    photoCheck.current = check;
    setCheckingPhoto(true);
    try {
      const type = memoryPhotoContentType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
      if (!type) throw new Error("Choose a JPG, PNG or WebP photo.");
      const normalized = file.type === type ? file : new File([file], file.name, { type });
      const bitmap = await createImageBitmap(normalized).catch(() => { throw new Error("This photo could not be opened. Export it again and try that copy."); });
      bitmap.close();
      if (check.signal.aborted) return;
      const previous = previewUrls.current.get(id);
      if (previous) URL.revokeObjectURL(previous);
      const url = URL.createObjectURL(normalized);
      previewUrls.current.set(id, url);
      setPhotos((current) => ({ ...current, [id]: { file: normalized, url, crop: defaultMemoryCrop } }));
      setFeedback(undefined);
    } catch (error) {
      if (!check.signal.aborted) setFeedback({ error: true, field: id, text: error instanceof Error ? error.message : "This photo could not be opened." });
    } finally {
      if (photoCheck.current === check) { photoCheck.current = null; setCheckingPhoto(false); }
    }
  }

  function removePhoto(id: string) {
    const url = previewUrls.current.get(id);
    if (url) URL.revokeObjectURL(url);
    previewUrls.current.delete(id);
    setPhotos((current) => {
      if (view.state === "ready" && view.poster.photos[id]) return { ...current, [id]: null };
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function save(event: FormEvent<HTMLFormElement>, current: Prepared, fields: Record<string, string>) {
    event.preventDefault();
    if (!dirty || invalid || pending || renewingAccess || checkingPhoto || locked) return;
    setMobileView((mode) => mode ?? "editor");
    const body = new FormData();
    const photoChanges = Object.fromEntries(Object.entries(photos).map(([id, photo]) => {
      if (photo?.file) body.set(id, photo.file);
      return [id, photo ? { crop: photo.crop, replace: Boolean(photo.file) } : null];
    }));
    body.set("changes", JSON.stringify({ templateId: current.template.id, templateVersion: layout.version, revision: current.revision,
      text: fields, photos: photoChanges }));
    void request({ method: "PUT", body, headers: { [header]: current.view } }, "save");
  }

  const edits = view.state === "ready" ? Object.fromEntries(layout.fields.flatMap(({ id }) => {
    const value = (text[id] ?? "").normalize("NFC").trim();
    return value === (view.poster.text[id] ?? "").normalize("NFC").trim() ? [] : [[id, value]];
  })) : {};
  const invalid = layout.fields.some(({ id, maxLength }) => memoryTextLength(text[id] ?? "") > maxLength || overflow[id]);
  const dirty = Object.keys(edits).length > 0 || Object.keys(photos).length > 0;
  function draftSnapshot(): PosterDraft | undefined {
    if (view.state !== "ready") return retainedDraft.current;
    return {
      text: Object.fromEntries(Object.entries(edits).map(([id, value]) => [id, {
        value, baseline: (view.poster.text[id] ?? "").normalize("NFC").trim(),
      }])),
      photos: Object.fromEntries(Object.entries(photos).map(([id, photo]) => [id, {
        value: photo && { crop: photo.crop, file: photo.file }, baseline: view.poster.photos[id]?.id,
      }])),
      access: { view: view.view, expiresAt: view.expiresAt },
    };
  }
  const applyReview = useEffectEvent(() => {
    if (!pendingReview.current) return;
    const result = pendingReview.current;
    pendingReview.current = undefined;
    const draft = draftSnapshot();
    if (result.state === "locked") retainedDraft.current = draft;
    show(result, draft);
  });
  useEffect(() => {
    if (reviewVersion) {
      const timer = window.setTimeout(applyReview, 0);
      return () => window.clearTimeout(timer);
    }
  }, [reviewVersion]);
  useImperativeHandle(editorRef, () => ({ getDraft: draftSnapshot }));
  const hasRetainedEdits = Boolean(Object.keys(retainedDraft.current?.text ?? {}).length || Object.keys(retainedDraft.current?.photos ?? {}).length);
  useEffect(() => { onDirtyChange(dirty || hasRetainedEdits); }, [dirty, hasRetainedEdits, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const slots = layout.layers.filter((layer) => layer.type === "photo");
  const editorId = `poster-editor-${cardId}`;

  const ready = view.state === "ready";
  const controlsLocked = Boolean(pending || locked || checkingPhoto);
  const tabStyle = "min-h-9 cursor-pointer px-4 data-active:border-ring-primary/14 data-active:bg-customer-surface data-active:text-ring-primary";
  const hasSavedPoster = ready && (Object.values(view.poster.text).some((value) => value.trim()) || Object.keys(view.poster.photos).length > 0);
  const mobilePreview = (mobileView ?? (hasSavedPoster ? "preview" : "editor")) === "preview";
  const showSample = ready && (previewMode ? previewMode === "sample" : !dirty && !hasSavedPoster);
  const art = ready && <MemoryPoster layout={layout} data={{ ...view.poster, text }} onFit={setFit} emptyPhotoLabels
    signature={view.template.signatureVisible === true ? view.signature : undefined}
    access={{ endpoint, query: { card: cardId }, header, view: view.view, expiresAt: view.expiresAt }}
    localPhotos={Object.fromEntries(Object.entries(photos).map(([id, photo]) => [id, photo &&
      ({ ...view.poster.photos[id], ...photo, id: photo.url ? undefined : view.poster.photos[id]?.id })]))} />;

  return <section className={styles.section} aria-labelledby={`${editorId}-title`}>
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h2 id={`${editorId}-title`} className="font-serif text-4xl leading-[1.02] text-ring-primary sm:text-5xl">Design your <em className="font-normal text-[#80613d]">Memory.</em></h2>
        <p className="mt-2 text-sm text-customer-muted">Make the poster yours with a few words and photos.</p>
      </div>
      {templates}
    </header>
    {ready && <div className={styles.mobileSwitch} role="group" aria-label="Poster workspace view">
      <Button type="button" variant="customer-secondary" size="customer" aria-pressed={!mobilePreview} onClick={() => setMobileView("editor")}>
        <PencilLine aria-hidden /> Edit poster
      </Button>
      <Button type="button" variant="customer-secondary" size="customer" aria-pressed={mobilePreview} onClick={() => setMobileView("preview")}>
        <Eye aria-hidden /> Preview
      </Button>
    </div>}
    <div className={styles.workspace} aria-busy={view.state === "loading"}
      data-mobile-view={ready ? mobilePreview ? "preview" : "editor" : undefined}>
      <figure className={styles.stage} aria-label={showSample ? `${templateName} template sample` : "Live poster preview"}>
        <div className={styles.stageTools}>
          {ready ? <div role="group" aria-label="Poster preview mode" className="flex flex-wrap gap-1">
            <Button type="button" variant="customer-tertiary" size="customer" className="min-h-9 px-2.5 aria-pressed:bg-customer-surface"
              aria-pressed={showSample} onClick={() => setPreviewMode("sample")}>Sample</Button>
            <Button type="button" variant="customer-tertiary" size="customer" className="min-h-9 px-2.5 aria-pressed:bg-customer-surface"
              aria-pressed={!showSample} onClick={() => setPreviewMode("live")}>Your poster</Button>
          </div> : <span className="text-sm font-medium">Your poster</span>}
          <figcaption className="font-serif text-lg leading-tight">{templateName}</figcaption>
        </div>
        <div className={styles.art} style={{ aspectRatio: `${layout.canvas.width} / ${layout.canvas.height}` }}>
          {showSample && <Image className={styles.artImage} src={memoryKitThumbnail(layout)} alt={`Sample poster for ${templateName}`}
            width={layout.canvas.width} height={layout.canvas.height} unoptimized />}
          {view.state === "loading" && <Skeleton tone="inverse" className="absolute inset-0 block rounded-none" />}
          {view.state === "locked" && <div className="absolute inset-0 grid place-content-center text-[#f6ead8]" aria-hidden><LockKeyhole /></div>}
          <div data-memory-artwork="" className={`absolute inset-0 ${showSample ? "invisible" : ""}`}>{art}</div>
        </div>
      </figure>

      {ready ? <form className={styles.panel} onSubmit={(event) => save(event, view, edits)}>
        <Tabs value={tab} onValueChange={setTab} className="contents">
          <div className="border-b border-ring-primary/12 px-4 py-3 sm:px-7">
            <TabsList className="h-auto min-h-11 rounded-lg bg-ring-background-warm" aria-label="Edit poster">
              <TabsTrigger className={tabStyle} value="words"><Type aria-hidden /> Words</TabsTrigger>
              <TabsTrigger className={tabStyle} value="photos"><Images aria-hidden /> Photos{slots.length > 1 ? ` (${slots.length})` : ""}</TabsTrigger>
            </TabsList>
          </div>
          <div data-lenis-prevent className={styles.panelBody} data-memory-editor-fields>
            <TabsContent className="grid gap-4" value="words">
              {typeof view.template.signatureVisible === "boolean" && <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium">
                <input type="checkbox" className="size-4 accent-ring-primary" checked={view.template.signatureVisible}
                  disabled={controlsLocked || renewingAccess} onChange={() => void toggleSignature(view)} />
                Use ring engraving as signature
              </label>}
              {layout.fields.map(({ id, maxLength }) => {
                const length = memoryTextLength(text[id] ?? "");
                const issue = length > maxLength ? `Use ${maxLength} characters or fewer.` : overflow[id]
                  ? "Shorten this text to fit its space on the poster." : undefined;
                const error = issue || (feedback?.field === id ? feedback.text : undefined);
                return <label key={id} className="grid gap-1.5 text-sm">
                  <span className="flex justify-between gap-2">
                    <span className="font-semibold">{labelFor(id)}</span><span className="text-xs tabular-nums text-customer-muted">{length}/{maxLength}</span>
                  </span>
                  <textarea className={inputClass} rows={id === "message" ? 4 : 2} value={text[id] ?? ""} disabled={controlsLocked}
                    placeholder={id === "message" ? "Write a message…" : id === "recipientName" ? "Who is it for?" : "Give it a title"}
                    aria-invalid={Boolean(error)} aria-describedby={error ? `${editorId}-${id}` : undefined}
                    maxLength={2000} onChange={(event) => {
                      const value = event.currentTarget.value;
                      setText((current) => ({ ...current, [id]: value }));
                      setFeedback(undefined);
                    }} />
                  <span id={`${editorId}-${id}`} className="min-h-4 text-xs text-customer-error">{error}</span>
                </label>;
              })}
            </TabsContent>
            <TabsContent className="grid gap-5" value="photos">
              {slots.map(({ id }, index) => {
                const draft = photos[id];
                const saved = view.poster.photos[id];
                const hasPhoto = draft !== null && Boolean(draft?.file || saved);
                const crop = draft?.crop ?? saved?.crop ?? defaultMemoryCrop;
                return <fieldset key={id} disabled={controlsLocked} className="min-w-0 rounded-lg border border-ring-primary/15 p-3.5">
                  <legend className="px-1.5 text-sm font-semibold">Photo {index + 1}</legend>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-ring-primary/25 p-2.5 text-sm font-medium hover:bg-ring-background-warm focus-within:outline-2">
                      <ImagePlus size={16} aria-hidden /> {hasPhoto ? "Replace photo" : "Add photo"}
                      <input type="file" className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={`${hasPhoto ? "Replace" : "Add"} photo ${index + 1}`}
                        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(event) => { void selectPhoto(id, event.target.files?.[0]); event.target.value = ""; }} />
                    </label>
                    {hasPhoto && <Button type="button" size="customer" variant="customer-tertiary" onClick={() => removePhoto(id)}>Remove photo</Button>}
                  </div>
                  {hasPhoto ? <div className="mt-3 grid gap-2">
                    {([{ key: "scale", label: "Zoom", min: 1, max: 3, step: 0.05 }, { key: "x", label: "Horizontal position", min: -100, max: 100, step: 1 },
                      { key: "y", label: "Vertical position", min: -100, max: 100, step: 1 }] as const).map(({ key, label, min, max, step }) => <label key={key} className="grid gap-0.5 text-sm text-customer-muted">
                        {label}<input type="range" className="min-h-6 w-full cursor-pointer accent-ring-primary" min={min} max={max} step={step} value={crop[key]}
                          onChange={(event) => {
                            const value = event.currentTarget.valueAsNumber;
                            setPhotos((current) => ({ ...current, [id]: { ...current[id], crop: { ...crop, [key]: value } } }));
                          }} />
                      </label>)}
                  </div> : <p className="mt-2 text-xs text-customer-muted">JPG, PNG or WebP up to 8 MB</p>}
                </fieldset>;
              })}
            </TabsContent>
          </div>
        </Tabs>
        <div className={styles.actions}>
          <p role={feedback?.error ? "alert" : "status"} className={`min-h-5 text-sm ${feedback?.error || invalid ? "text-customer-error" : "text-customer-muted"}`}>
            {renewingAccess ? "Restoring access…" : checkingPhoto ? "Checking photo…" : feedback ? feedback.text : invalid ? "Check the text that doesn’t fit." : dirty ? "Unsaved changes" : "Your poster is up to date"}
          </p>
          <Button type="submit" size="customer" variant="customer-primary" disabled={!dirty || invalid || controlsLocked || renewingAccess}
            pending={pending} pendingLabel="Saving…"><Check aria-hidden /> Save poster</Button>
          {(dirty || orderHref) && <div className="col-span-full flex flex-wrap items-center gap-x-4">
            {orderHref && <StorefrontLink className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline" href={orderHref}>
              <ArrowLeft size={15} aria-hidden /> Back to order
            </StorefrontLink>}
            {dirty && <Button ref={reloadTrigger} type="button" size="customer" variant="customer-tertiary" className="w-fit px-0"
              disabled={controlsLocked || renewingAccess} onClick={() => setReloadOpen(true)}>
              <RotateCcw aria-hidden /> Discard edits
            </Button>}
          </div>}
        </div>
      </form> : <div className="grid min-h-60 content-center gap-4 p-5 sm:p-8">
        {view.state === "loading" ? <div role="status" className="grid gap-3">
          <span className="sr-only">Loading your poster…</span>
          <Skeleton className="h-9 w-48 max-w-full" /><Skeleton className="h-4 w-full max-w-64" /><Skeleton className="mt-2 h-11 w-32" />
        </div> : view.state === "locked" ? <form className="grid max-w-xs gap-3" onSubmit={(event) => {
          event.preventDefault();
          const pin = new FormData(event.currentTarget).get("pin");
          void request({ method: "POST", body: JSON.stringify({ pin }), headers: { "Content-Type": "application/json" } }, "unlock");
        }}>
          <LockKeyhole size={24} aria-hidden />
          <h3 className="font-serif text-3xl">Unlock your poster</h3>
          <label className="grid gap-1.5 text-sm font-medium">Memory PIN<input className={inputClass} name="pin" type="password" autoComplete="off"
            inputMode="numeric" pattern="[0-9]{4,6}" minLength={4} maxLength={6} required /></label>
          <Button className="w-fit" type="submit" size="customer" variant="customer-primary" disabled={controlsLocked} pending={pending} pendingLabel="Unlocking…">Unlock poster</Button>
        </form> : view.state === "signed-out" ? <>
          <h3 className="font-serif text-3xl">Sign in to your Memory</h3>
          <p className="text-sm text-customer-muted">Your account session ended. Sign in to open the saved poster.</p>
          <Button asChild type="button" className="w-fit" variant="customer-primary" size="customer"><StorefrontLink
            href={accountSignInHref(`/account/memory?${new URLSearchParams({ card: cardId, ...(orderId && { order: orderId }) })}`)}>Sign in</StorefrontLink></Button>
        </> : <>
          <h3 className="font-serif text-3xl leading-tight">Poster unavailable</h3>
          <Button className="w-fit" type="button" size="customer" variant="customer-primary" disabled={controlsLocked}
            onClick={() => void request({}, "open")}>Try again</Button>
        </>}
        {feedback && <p role="alert" className="text-sm text-customer-error">{feedback.text}</p>}
      </div>}
    </div>
    <AlertDialog open={reloadOpen} onOpenChange={setReloadOpen}>
      <AlertDialogContent appearance="customer" className="max-w-[calc(100%-2rem)]" onCloseAutoFocus={(event) => { event.preventDefault(); reloadTrigger.current?.focus(); }}>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-serif text-2xl">Discard your poster edits?</AlertDialogTitle>
          <AlertDialogDescription>Your unsaved text, photo and crop changes will be discarded.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction variant="customer-destructive" onClick={() => { retainedDraft.current = undefined; void request({}, "open"); }}>Discard edits</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
