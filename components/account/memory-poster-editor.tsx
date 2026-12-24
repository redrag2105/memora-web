"use client";

import { ArrowLeft, AudioLines, Eye, Fingerprint, ImagePlus, Images, LockKeyhole, PencilLine, RotateCcw, Type, ZoomIn } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useEffectEvent, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type Ref } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { studioMemorySaveMessage, type KeepsakeResume } from "@/lib/studio-memory-draft";
import type { DigitalSignatureService } from "@/lib/catalog/mf01-configuration";
import { accountClient } from "@/lib/account-client";
import { defaultMemoryCrop, memoryFieldName, memoryKitThumbnail, memoryPosterView as responseSchema,
  memoryPosterViewHeader as header, memoryTextLength, type MemoryCrop, type MemoryLayout, type MemoryPosterData, type ReadyMemoryPoster as Prepared } from "@/lib/memory-kit";
import { maxMemoryPhotoBytes, memoryPhotoContentType } from "@/lib/memory-photo";
import { accountSignInHref } from "@/lib/account-destination";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { restorePosterDraft, type PhotoEdit, type PosterDraft } from "@/lib/memory-poster-draft";
import { MemoryPhotoCrop, MemoryPoster } from "./memory-poster";
import { MemoryVinyl, useMemoryExperience } from "./memory-owner-experience";
import { KeepsakeEnvelope, KeepsakeOpening, KeepsakeProgress, keepsakeStepLabels, type KeepsakeStep } from "./keepsake-atelier";
import { envelopeById, envelopeFor } from "@/components/showcase/digital-memory/envelope-registry";
import { memoryTemplateReceipt } from "@/lib/memory-templates";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import styles from "./memory-editor.module.css";

const endpoint = "/api/account/memory/poster";
type PhotoDraft = PhotoEdit & { url?: string };
type View = z.output<typeof responseSchema> | { state: "loading" | "error" | "signed-out" };
type StudioView = { state: "ready"; local: true; poster: MemoryPosterData };
type EditorView = View | StudioView;
const inputClass = styles.field;
const labelFor = (id: string) => memoryFieldName[id as keyof typeof memoryFieldName] ?? id;
const emptyPoster: MemoryPosterData = { text: {}, photos: {} };

export type MemoryPosterEditorHandle = {
  getDraft: () => PosterDraft | undefined;
  getChoices: () => { envelope?: string; visible: Record<string, boolean> };
  save: (intent?: "explicit" | "exit") => Promise<boolean>;
  settle: () => Promise<boolean> | undefined;
};
export type KeepsakeEngraving = { id: string; service: DigitalSignatureService; caption?: string };
type StudioBaseline = { draft: PosterDraft; envelope?: string; visible: Record<string, boolean>; resume?: KeepsakeResume };
export type StudioMemoryPersistence = {
  envelope?: string; draft?: PosterDraft;
  services: readonly KeepsakeEngraving[];
  visible: Record<string, boolean>;
  resume?: KeepsakeResume;
  baseline?: StudioBaseline;
  onSave: (draft: PosterDraft, envelope: string | undefined, visible: Record<string, boolean>, resume: KeepsakeResume, signal: AbortSignal) => Promise<void>;
};

export function MemoryPosterEditor({ cardId = "", orderId, orderHref, layout, templateName, templates, locked, startEditing, onDirtyChange,
  editorRef, transferredDraft, onDraftRestored, onBusyChange, studio, initialEnvelope, onEnvelopeChange, onAuthoritativeTemplate, onReturn }: {
  cardId?: string; orderId?: string; orderHref?: string; layout: MemoryLayout; templateName: string;
  templates: ReactNode | ((next: () => void, draftActions: ReactNode) => ReactNode);
  locked?: boolean; startEditing?: boolean; onDirtyChange: (dirty: boolean) => void;
  editorRef: Ref<MemoryPosterEditorHandle>; transferredDraft?: PosterDraft; onDraftRestored: () => void;
  onBusyChange: (busy: boolean) => void;
  studio?: StudioMemoryPersistence; initialEnvelope?: string; onEnvelopeChange?: (id: string) => void;
  onAuthoritativeTemplate?: (template: Prepared["template"]) => void;
  onReturn: () => void;
}) {
  const [view, setView] = useState<EditorView>({ state: "loading" });
  const [step, setStep] = useState<KeepsakeStep>(studio?.resume?.step ?? 1);
  const [furthest, setFurthest] = useState<KeepsakeStep>(() => Math.max(1, studio?.resume?.step ?? 1) as KeepsakeStep);
  const [visitedGallery, setVisitedGallery] = useState(studio?.resume?.step === 0);
  const [direction, setDirection] = useState<"forward" | "backward">();
  const [explicitEnvelope, selectEnvelope] = useState(studio?.envelope ?? initialEnvelope);
  const [envelopePending, setEnvelopePending] = useState(false);
  const [visibility, setVisibility] = useState(studio?.visible ?? {});
  const [zoomed, setZoomed] = useState(false);
  const [cropEdit, setCropEdit] = useState<{ id: string; crop: MemoryCrop }>();
  const cropTrigger = useRef<HTMLButtonElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const [savedStudio, setSavedStudio] = useState(studio?.baseline);
  const [writingStudio, setWritingStudio] = useState(false);
  const studioBaseline = useRef(studio?.baseline);
  const studioWrite = useRef<Promise<boolean>>(null);
  const studioExplicit = useRef<Promise<boolean>>(null);
  const latestStudioWrite = useRef<(force: boolean) => Promise<boolean>>(null);
  const editorId = useId();
  const recommendedEnvelope = envelopeFor(layout.id);
  const envelope = envelopeById(explicitEnvelope ?? "") ?? recommendedEnvelope;
  function go(next: KeepsakeStep) {
    if (next === step || (next > 1 && !checkText())) return;
    setDirection(next > step ? "forward" : "backward");
    if (next === 0) setVisitedGallery(true);
    setFurthest((current) => Math.max(current, next) as KeepsakeStep);
    focusStep.current = true;
    setStep(next);
  }
  useEffect(() => {
    if (!focusStep.current) return;
    focusStep.current = false;
    stepHeading.current?.focus({ preventScroll: true });
    const dialog = stepHeading.current?.closest("[role=dialog]");
    if (dialog && dialog.scrollHeight > dialog.clientHeight) dialog.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);
  const [selectedTab, setTab] = useState<KeepsakeResume["tab"]>(studio?.resume?.tab ?? "words");
  const slots = layout.layers.filter((layer) => layer.type === "photo");
  const tab = selectedTab === "photos" && !slots.length ? "words" : selectedTab;
  const [mobileView, setMobileView] = useState<"preview" | "editor" | undefined>(startEditing ? "editor" : undefined);
  const [previewMode, setPreviewMode] = useState<"sample" | "live" | undefined>(startEditing ? "live" : undefined);
  const [reloadOpen, setReloadOpen] = useState(false);
  const reloadTrigger = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Record<string, PhotoDraft | null>>({});
  const [overflow, setOverflow] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState(false);
  const [photoPending, setPhotoPending] = useState<ReadonlySet<string>>(() => new Set());
  const [photoErrors, setPhotoErrors] = useState<Record<string, string | undefined>>({});
  const checkingPhoto = photoPending.size > 0;
  const [renewingAccess, setRenewingAccess] = useState(false);
  const [reviewVersion, setReviewVersion] = useState(0);
  const [signatureReady, setSignatureReady] = useState<boolean>();
  const [feedback, setFeedback] = useState<{ error: boolean; text: string; field?: string; saved?: boolean; saveIssue?: boolean }>();
  const running = useRef<AbortController>(null);
  const retainedDraft = useRef<PosterDraft>(undefined);
  const pendingReview = useRef<z.output<typeof responseSchema>>(undefined);
  const photoChecks = useRef(new Map<string, AbortController>());
  const previewUrls = useRef(new Map<string, string>());
  const editPath = `${endpoint}?${new URLSearchParams({ card: cardId, ...(orderId && { order: orderId }) })}`;

  const clearPhotos = useCallback(() => {
    for (const url of previewUrls.current.values()) URL.revokeObjectURL(url);
    previewUrls.current.clear();
  }, []);
  useEffect(() => {
    const checks = photoChecks.current;
    return () => { running.current?.abort(); checks.forEach((check) => check.abort()); clearPhotos(); };
  }, [clearPhotos]);
  useEffect(() => { onBusyChange(pending || checkingPhoto || renewingAccess); }, [pending, checkingPhoto, renewingAccess, onBusyChange]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);
  const setFit = useCallback((id: string, fits: boolean) => setOverflow((current) => Boolean(current[id]) === !fits
    ? current : { ...current, [id]: !fits }), []);
  function show(data: z.output<typeof responseSchema> | StudioView, draft = retainedDraft.current ?? transferredDraft) {
    if (data.state === "ready" && "template" in data && (data.template.kitTemplateId !== layout.id || data.template.templateVersion !== layout.version)) {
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

  async function request(options: RequestInit, kind: "open" | "unlock" | "save" | "renew" | "signature") {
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
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(init.method === "PUT" ? 50_000 : 25_000)]), ...init });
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
      let payload: unknown = await response.json().catch(() => undefined);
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
          if (viewRejected && refreshed.state === "ready" && view.state === "ready" && "revision" in view && refreshed.revision === view.revision &&
            refreshed.template.id === view.template.id && refreshed.template.templateVersion === view.template.templateVersion) {
            // The server rejected the proof before accepting any part of the write.
            response = await send({ ...options, headers: { [header]: refreshed.view } });
            payload = await response.json();
            if (!controller.signal.aborted && !response.ok) setView(refreshed);
          } else {
            if (refreshed.state === "locked") retainedDraft.current = draft;
            show(refreshed, draft);
            if (refreshed.state === "ready") setFeedback({ error: false, saved: writeConfirmed,
              text: writeConfirmed ? "Poster saved." : "Access restored. Review your edits and save when ready." });
            return writeConfirmed && refreshed.state === "ready";
          }
        }
      }
      if (controller.signal.aborted) return false;
      if (!response.ok) {
        const issue = issueSchema.safeParse(payload).data;
        if (!renewing) setFeedback({ error: true, text: issue?.error ?? (kind === "save"
          ? "The save request did not finish. Your edits are still here." : "The editor could not be opened. Try again."), field: issue?.field });
        if (kind === "open") setView({ state: "error" });
        return false;
      }
      const result = responseSchema.parse(payload);
      if (result.state === "ready" && (result.template.kitTemplateId !== layout.id || result.template.templateVersion !== layout.version)) {
        throw new Error("The template changed in another tab. Open its current version to continue editing.");
      }
      if (renewing && result.state === "ready" && view.state === "ready" && "revision" in view && result.revision === view.revision) {
        setView(result);
      } else if (renewing) {
        // Do not replace state from a render captured before the user finished typing.
        pendingReview.current = result;
        setReviewVersion((value) => value + 1);
      } else show(result, kind === "signature" ? draftSnapshot() : undefined);
      if (kind === "save" && result.state === "ready") {
        setFeedback({ error: false, text: "Poster saved.", saved: true });
      }
      return kind !== "save" || result.state === "ready";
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

  const openPrepared = useEffectEvent(() => {
    if (studio) show({ state: "ready", local: true, poster: emptyPoster }, studio.draft);
    else void request({}, "open");
  });
  useEffect(() => {
    const queued = window.setTimeout(openPrepared, 0);
    return () => window.clearTimeout(queued);
  }, [editPath]);

  const orderView = view.state === "ready" && "view" in view ? view : undefined;
  const renewPrepared = useEffectEvent(() => request(orderView && orderView.expiresAt > Date.now()
    ? { headers: { [header]: orderView.view } } : {}, "renew"));
  const expiresAt = orderView?.expiresAt;
  const signatureExpiresAt = orderView?.signature?.expiresAt;
  useEffect(() => {
    if (!expiresAt || pending || checkingPhoto) return;
    const renewAt = Math.min(expiresAt, signatureExpiresAt ?? expiresAt);
    let stopped = false;
    let attempts = 0;
    let timer: number | undefined;
    async function renew() {
      if (Date.now() < renewAt || document.hidden || stopped || running.current || attempts >= 3) return;
      attempts++;
      if (!await renewPrepared() && !stopped) {
        if (attempts < 3) timer = window.setTimeout(renew, attempts * 1400);
        else setFeedback({ error: true, text: "Couldn’t restore access right now. Your edits are still here." });
      }
    }
    timer = window.setTimeout(renew, Math.max(50, renewAt - Date.now() + 50));
    document.addEventListener("visibilitychange", renew);
    window.addEventListener("pageshow", renew);
    return () => { stopped = true; window.clearTimeout(timer); document.removeEventListener("visibilitychange", renew); window.removeEventListener("pageshow", renew); };
  }, [expiresAt, signatureExpiresAt, pending, checkingPhoto]);

  async function selectPhoto(id: string, file?: File) {
    if (!file) return;
    photoChecks.current.get(id)?.abort();
    const check = new AbortController();
    photoChecks.current.set(id, check);
    setPhotoPending((current) => new Set(current).add(id));
    setPhotoErrors((current) => ({ ...current, [id]: undefined }));
    try {
      if (file.size > maxMemoryPhotoBytes) throw new Error("Each photo must be 8 MB or smaller.");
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
      if (!check.signal.aborted) setPhotoErrors((current) => ({ ...current, [id]: error instanceof Error ? error.message : "This photo could not be opened." }));
    } finally {
      if (photoChecks.current.get(id) === check && !check.signal.aborted) {
        photoChecks.current.delete(id);
        setPhotoPending((current) => { const next = new Set(current); next.delete(id); return next; });
      }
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

  async function changeOrderVisibility(visible: boolean) {
    if (!orderView || pending || renewingAccess || checkingPhoto || locked || running.current) return;
    const controller = new AbortController();
    running.current = controller;
    setPending(true);
    setFeedback(undefined);
    try {
      const response = await fetch("/api/account/memory/templates", { method: "PUT", headers: { "Content-Type": "application/json" },
        cache: "no-store", credentials: "same-origin", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]),
        body: JSON.stringify({ cardId, orderId, templateId: orderView.template.id, signatureVisible: visible }) });
      const receipt = memoryTemplateReceipt.parse(await response.json());
      const template = receipt.template;
      if (!response.ok || template?.id !== orderView.template.id || template.templateVersion !== orderView.template.templateVersion ||
        (receipt.signatureVisible ?? template.signatureVisible) !== visible) throw new Error("Unconfirmed signature setting");
      if (controller.signal.aborted) return;
      const saved = { ...template, signatureVisible: visible };
      setView({ ...orderView, template: saved });
      onAuthoritativeTemplate?.(saved);
      // Template writes can advance the contents revision. Reload it without dropping unsaved fields.
      running.current = null;
      if (await request(orderView.expiresAt > Date.now() ? { headers: { [header]: orderView.view } } : {}, "signature")) {
        setFeedback({ error: false, text: "Engraving visibility saved.", saved: true });
      }
    } catch {
      if (!controller.signal.aborted) setFeedback({ error: true, text: "We couldn’t confirm the visibility change. Reopen the editor to check it before retrying." });
    } finally {
      if (running.current === controller) running.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function saveLocal(intent: "explicit" | "exit") {
    if (studioExplicit.current) return studioExplicit.current;
    const commit = async () => {
      if (locked) return false;
      if (checkingPhoto || photoChecks.current.size) {
        setFeedback({ error: true, saveIssue: true, text: "Wait for your photo to finish loading, then retry." });
        return false;
      }
      setPending(true);
      try {
        if (studioWrite.current && !await studioWrite.current) return false;
        const committed = await latestStudioWrite.current?.(intent === "explicit");
        if (committed && intent === "explicit") setFeedback({ error: false, saved: true, text: "Draft saved." });
        return Boolean(committed);
      } finally {
        setPending(false);
      }
    };
    studioExplicit.current = Promise.resolve().then(commit).finally(() => { studioExplicit.current = null; });
    return studioExplicit.current;
  }

  async function save(intent: "explicit" | "exit" = "explicit") {
    if (studio) return saveLocal(intent);
    const current = view;
    if (current.state !== "ready" || pending || renewingAccess || checkingPhoto || locked || running.current || !checkText()) return false;
    if (!dirty) return true;
    if ("local" in current) return false;
    setMobileView((mode) => mode ?? (mobilePreview ? "preview" : "editor"));
    const body = new FormData();
    const photoChanges = Object.fromEntries(Object.entries(photos).map(([id, photo]) => {
      if (photo?.file) body.set(id, photo.file);
      return [id, photo ? { crop: photo.crop, replace: Boolean(photo.file) } : null];
    }));
    body.set("changes", JSON.stringify({ templateId: current.template.id, templateVersion: layout.version, revision: current.revision,
      text: edits, photos: photoChanges }));
    return await request({ method: "PUT", body, headers: { [header]: current.view } }, "save");
  }

  const edits = view.state === "ready" ? Object.fromEntries(layout.fields.flatMap(({ id }) => {
    const raw = text[id] ?? "";
    const saved = view.poster.text[id] ?? "";
    const value = studio ? raw : raw.normalize("NFC").trim();
    return value === (studio ? saved : saved.normalize("NFC").trim()) ? [] : [[id, value]];
  })) : {};
  const invalidField = layout.fields.find(({ id, maxLength }) => memoryTextLength(text[id] ?? "") > maxLength || overflow[id]);
  function checkText() {
    if (!invalidField) return true;
    go(1);
    setTab("words");
    setMobileView("editor");
    setFeedback({ error: true, text: "Check the text that doesn’t fit before continuing." });
    requestAnimationFrame(() => document.getElementById(`${editorId}-control-${invalidField.id}`)?.focus());
    return false;
  }
  const contentDirty = Object.keys(edits).length > 0 || Object.keys(photos).length > 0;
  function draftSnapshot(): PosterDraft | undefined {
    if (view.state !== "ready") return retainedDraft.current;
    return {
      text: Object.fromEntries(Object.entries(edits).map(([id, value]) => [id, {
        value, baseline: (view.poster.text[id] ?? "").normalize("NFC").trim(),
      }])),
      photos: Object.fromEntries(Object.entries(photos).map(([id, photo]) => [id, {
        value: photo && { crop: photo.crop, file: photo.file }, baseline: view.poster.photos[id]?.id,
      }])),
      access: orderView ? { view: orderView.view, expiresAt: orderView.expiresAt } : undefined,
    };
  }
  function studioChanged(baseline: StudioBaseline | undefined) {
    return !baseline || !sameDraft(draftSnapshot(), baseline.draft) || explicitEnvelope !== baseline.envelope ||
      (baseline.resume?.step ?? 1) !== step || (baseline.resume?.tab ?? "words") !== tab ||
      studio?.services.some(({ id }) => (visibility[id] !== false) !== (baseline.visible[id] !== false));
  }
  const dirty = studio ? view.state === "ready" && Boolean(studioChanged(savedStudio)) : contentDirty;

  function persistStudio(force: boolean) {
    if (studioWrite.current) return studioWrite.current;
    const draft = draftSnapshot();
    if (!studio || locked) return Promise.resolve(false);
    if (view.state !== "ready" || !draft) {
      setFeedback({ error: true, saveIssue: true, text: "Wait for your letter to finish opening, then retry." });
      return Promise.resolve(false);
    }
    if (checkingPhoto || photoChecks.current.size) return Promise.resolve(false);
    if (!force && !studioChanged(studioBaseline.current)) return Promise.resolve(true);
    const controller = new AbortController();
    running.current = controller;
    setWritingStudio(true);
    const snapshot = { draft, envelope: explicitEnvelope, resume: { step, tab }, visible: visibility };
    const write = async () => {
      try {
        await studio.onSave(snapshot.draft, snapshot.envelope, snapshot.visible, snapshot.resume, controller.signal);
        studioBaseline.current = snapshot;
        setSavedStudio(snapshot);
        setFeedback((current) => current?.saveIssue || current?.saved ? undefined : current);
        return true;
      } catch (error) {
        if (!controller.signal.aborted) setFeedback({ error: true, saveIssue: true, text: studioMemorySaveMessage(error) });
        return false;
      } finally {
        if (running.current === controller) running.current = null;
        studioWrite.current = null;
        if (!controller.signal.aborted) setWritingStudio(false);
      }
    };
    studioWrite.current = Promise.resolve().then(write);
    return studioWrite.current;
  }
  useLayoutEffect(() => { latestStudioWrite.current = persistStudio; });
  const autosaveStudio = useEffectEvent(() => {
    if (!studioExplicit.current && !checkingPhoto && !photoChecks.current.size) void persistStudio(false);
  });
  const deviceDraft = Boolean(studio);
  useEffect(() => {
    if (!deviceDraft || !dirty || checkingPhoto) return;
    const hide = () => { if (document.visibilityState === "hidden") autosaveStudio(); };
    const pageHide = () => autosaveStudio();
    const timer = window.setTimeout(autosaveStudio, 600);
    window.addEventListener("pagehide", pageHide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", pageHide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [deviceDraft, dirty, text, photos, explicitEnvelope, visibility, step, tab, checkingPhoto, savedStudio]);
  useEffect(() => {
    if (!deviceDraft || !feedback?.saved) return;
    const timer = window.setTimeout(() => setFeedback(undefined), 2200);
    return () => window.clearTimeout(timer);
  }, [deviceDraft, feedback]);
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
  useImperativeHandle(editorRef, () => ({ getDraft: draftSnapshot, getChoices: () => ({ envelope: explicitEnvelope, visible: visibility }),
    save, settle: () => studioExplicit.current ?? studioWrite.current ?? undefined }));
  const hasRetainedEdits = Boolean(Object.keys(retainedDraft.current?.text ?? {}).length || Object.keys(retainedDraft.current?.photos ?? {}).length);
  useLayoutEffect(() => { onDirtyChange(dirty || writingStudio || hasRetainedEdits); }, [dirty, writingStudio, hasRetainedEdits, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const ready = view.state === "ready";
  const controlsLocked = Boolean(pending || locked);
  const tabStyle = "min-h-11 cursor-pointer";
  const hasSavedPoster = ready && (Object.values(view.poster.text).some((value) => value.trim()) || Object.keys(view.poster.photos).length > 0);
  const mobilePreview = (mobileView ?? (hasSavedPoster ? "preview" : "editor")) === "preview";
  const showSample = ready && !studio && (previewMode ? previewMode === "sample" : !dirty && !hasSavedPoster);
  const media = useMemoryExperience(cardId, orderId, orderView?.view);
  const signature = orderView?.signature;
  const signatureVisible = orderView?.template.signatureVisible !== false;
  const previewSignatures = studio && Array.from(new Set(studio.services
    .filter(({ id }) => visibility[id] !== false).map(({ service }) => service)));
  const EngravingIcon = signature?.kind === "SOUNDWAVE" ? AudioLines : Fingerprint;
  const access = orderView && { endpoint, query: { card: cardId, ...(orderId && { order: orderId }) }, header,
    view: orderView.view, expiresAt: orderView.expiresAt };
  const art = ready && <MemoryPoster layout={layout} data={{ ...view.poster, text }} onFit={step === 1 ? setFit : undefined} emptyPhotoLabels
    onSignatureReady={setSignatureReady} signature={signatureVisible ? signature : undefined} hideSignatureFallback access={access}
    previewSignatures={previewSignatures}
    onSelect={step === 1 && !zoomed ? (kind, id) => {
      setMobileView("editor");
      setTab(kind === "photo" ? "photos" : "words");
      requestAnimationFrame(() => {
        const control = document.getElementById(`${editorId}-control-${id}`);
        control?.focus({ preventScroll: true });
        control?.scrollIntoView({ block: "nearest" });
      });
    } : undefined}
    localPhotos={Object.fromEntries(Object.entries(photos).map(([id, photo]) => [id, photo &&
      ({ ...view.poster.photos[id], ...photo, id: photo.url ? undefined : view.poster.photos[id]?.id })]))} />;

  const draftActions = <>
    <CustomerNotice tone={feedback?.error ? "error" : "neutral"} className={styles.saveStatus} appearance="text">
      {pending ? "Saving…" : renewingAccess ? "Restoring access…" : feedback?.field ? dirty ? "Unsaved changes" : "" :
        feedback?.error ? feedback.text : studio ? feedback?.text : dirty ? (feedback?.saved ? `${feedback.text} Unsaved changes` : "Unsaved changes") :
          feedback?.text}
    </CustomerNotice>
    <Button type="button" size="customer" variant="customer-secondary" disabled={(!studio && !dirty) || controlsLocked || renewingAccess || envelopePending || checkingPhoto}
      onClick={() => { void save(); }}>{studio ? feedback?.saveIssue ? "Retry save" : "Save draft" : "Save poster"}</Button>
  </>;
  return <section className={styles.section} data-editor-step={step} data-step-direction={direction} aria-labelledby={`${editorId}-title`}>
    <KeepsakeProgress step={step} furthest={furthest} disabled={pending || envelopePending} onStep={go} />
    <h2 key={step} className="sr-only" id={`${editorId}-title`} tabIndex={-1} ref={stepHeading}>{keepsakeStepLabels[step]}</h2>
    {visitedGallery && <div className={styles.galleryStep} hidden={step !== 0}>{typeof templates === "function" ? templates(() => go(1), ready ? draftActions : null) : templates}</div>}
    {step === 2 && ready && <div className={styles.stationeryBody} data-lenis-prevent>
      <KeepsakeEnvelope envelope={envelope} recommendation={recommendedEnvelope} onPending={setEnvelopePending} onChoose={(item) => {
        selectEnvelope(item.id);
        onEnvelopeChange?.(item.id);
      }} poster={art} />
    </div>}
    {step === 3 && ready && <div className={styles.stationeryBody} data-lenis-prevent>
      <KeepsakeOpening key={envelope.id} envelope={envelope} poster={art} />
    </div>}
    {step === 1 && ready && <div className={styles.mobileSwitch} role="group" aria-label="Poster workspace view">
      <Button type="button" variant="customer-secondary" size="customer" aria-pressed={!mobilePreview} onClick={() => setMobileView("editor")}>
        <PencilLine aria-hidden /> Edit poster
      </Button>
      <Button type="button" variant="customer-secondary" size="customer" aria-pressed={mobilePreview} onClick={() => setMobileView("preview")}>
        <Eye aria-hidden /> Preview
      </Button>
    </div>}
    <div className={styles.workspace} hidden={step !== 1} aria-busy={view.state === "loading"}
      data-mobile-view={ready ? mobilePreview ? "preview" : "editor" : undefined}>
      <figure className={styles.stage} aria-label={showSample ? `${templateName} template sample` : "Live poster preview"}>
        <div className={styles.stageTools}>
          {orderView ? <div role="group" aria-label="Poster preview mode" className="flex flex-wrap gap-1">
            <Button type="button" variant="customer-tertiary" size="customer" className="min-h-9 px-2.5 aria-pressed:bg-customer-surface"
              aria-pressed={showSample} onClick={() => setPreviewMode("sample")}>Sample</Button>
            <Button type="button" variant="customer-tertiary" size="customer" className="min-h-9 px-2.5 aria-pressed:bg-customer-surface"
              aria-pressed={!showSample} onClick={() => setPreviewMode("live")}>Your poster</Button>
          </div> : <span className="text-sm font-medium">Your poster</span>}
          <figcaption className="font-serif text-lg leading-tight">{templateName}</figcaption>
          {ready && <Button type="button" variant="customer-tertiary" size="customer" aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
            <ZoomIn aria-hidden /> {zoomed ? "Fit letter" : "Zoom letter"}</Button>}
        </div>
        <div className={styles.artSlot} data-zoomed={zoomed} data-lenis-prevent>
          <div className={styles.art} style={{
            "--poster-ratio": layout.canvas.width / layout.canvas.height,
            aspectRatio: `${layout.canvas.width} / ${layout.canvas.height}`,
          } as CSSProperties}>
            {showSample && <Image className={styles.artImage} src={memoryKitThumbnail(layout)} alt={`Sample poster for ${templateName}`}
              width={layout.canvas.width} height={layout.canvas.height} unoptimized />}
            {view.state === "loading" && <Skeleton tone="inverse" className="absolute inset-0 block rounded-none" />}
            {view.state === "locked" && <div className="absolute inset-0 grid place-content-center text-[#f6ead8]" aria-hidden><LockKeyhole /></div>}
            <div data-memory-artwork="" className={`absolute inset-0 ${showSample ? "invisible" : ""}`}>{step === 1 && art}</div>
          </div>
        </div>
        {!showSample && media.media?.audio && <div className={styles.posterAudio}>
          <MemoryVinyl endpoint={media.endpoint} view={media.media.view} renew={media.read} />
        </div>}
      </figure>

      {ready ? <form className={styles.panel} onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void save(); }}>
        <Tabs value={tab} onValueChange={(value) => setTab(value as KeepsakeResume["tab"])} className="contents">
          <div className="border-b border-ring-primary/12 px-4 py-3 sm:px-7">
            <TabsList className={styles.editorTabs} data-active-tab={tab} data-has-photos={Boolean(slots.length)} aria-label="Edit poster">
              <TabsTrigger className={tabStyle} value="words"><Type aria-hidden /> Words</TabsTrigger>
              {slots.length > 0 && <TabsTrigger className={tabStyle} value="photos"><Images aria-hidden /> Photos{slots.length > 1 ? ` (${slots.length})` : ""}</TabsTrigger>}
              <TabsTrigger className={tabStyle} value="engravings"><EngravingIcon aria-hidden /> Engravings</TabsTrigger>
            </TabsList>
          </div>
          <div data-lenis-prevent className={styles.panelBody} data-memory-editor-fields>
            <TabsContent className="grid gap-4" value="engravings">
              <p className="text-sm text-customer-muted">Visibility applies to your letter. Your ring engraving stays the same.</p>
              {studio ? <div className="grid gap-3">
                {studio.services.length === 0 && <p className="text-sm text-customer-muted">There are no eligible signatures for this letter.</p>}
                {studio.services.map(({ id, service, caption }) => <EngravingVisibilityRow key={id}
                  icon={service === "FINGERPRINT" ? Fingerprint : AudioLines}
                  name={service === "FINGERPRINT" ? "Fingerprint" : "SoundWave"}
                  detail={[caption, "Approved artwork pending"].filter(Boolean).join(" · ")}
                  checked={visibility[id] !== false} disabled={controlsLocked}
                  onChange={(checked) => setVisibility((current) => ({ ...current, [id]: checked }))} />)}
                {studio.services.length > 0 && <p className="text-xs text-customer-muted">The letter shows illustrative symbols for visible services. Approved artwork is handled separately.</p>}
              </div> : <div className="grid gap-2">
                <EngravingVisibilityRow icon={EngravingIcon} name={signature ? signature.kind === "SOUNDWAVE" ? "SoundWave" : "Fingerprint" : "Ring engraving"}
                  label="Show engraving on letter" checked={signatureVisible} disabled={controlsLocked || renewingAccess || checkingPhoto}
                  onChange={(checked) => { void changeOrderVisibility(checked); }}
                  detail={!signatureVisible ? "Engraving artwork is hidden on your letter." : signature
                    ? signatureReady ? (signature.draft ? "Your placement preview appears on the letter." : "Your engraving artwork is included on the letter.")
                      : signatureReady === false ? "The engraving preview couldn’t be loaded." : "Loading your engraving…"
                    : "Awaiting engraving artwork."} />
                {!signature && orderHref && <StorefrontLink href={`${orderHref}#order-personalization`}
                  className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline underline-offset-4">Go to engraving</StorefrontLink>}
              </div>}
            </TabsContent>
            <TabsContent className="grid gap-4" value="words">
              {layout.fields.map(({ id, maxLength }) => {
                const length = memoryTextLength(text[id] ?? "");
                const issue = length > maxLength ? `Use ${maxLength} characters or fewer.` : overflow[id]
                  ? "Shorten this text to fit its space on the poster." : undefined;
                const error = issue || (feedback?.field === id ? feedback.text : undefined);
                return <label key={id} className="grid gap-1.5 text-sm">
                  <span className="flex justify-between gap-2">
                    <span className="font-semibold">{labelFor(id)}</span><span className="text-xs tabular-nums text-customer-muted">{length}/{maxLength}</span>
                  </span>
                  <textarea id={`${editorId}-control-${id}`} className={inputClass} rows={id === "message" ? 4 : 2} value={text[id] ?? ""} disabled={controlsLocked}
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
                return <fieldset key={id} disabled={controlsLocked} className={styles.photoSlot}>
                  <legend className="sr-only">Photo {index + 1}</legend>
                  <div className={styles.photoSlotThumb} aria-hidden>
                    {hasPhoto ? <MemoryPhotoCrop layout={layout} id={id} access={access}
                      photo={{ id: draft?.url ? undefined : saved?.id, url: draft?.url, crop }} />
                      : <ImagePlus size={20} />}
                  </div>
                  <div className="min-w-0">
                  <p className="text-sm font-semibold">Photo {index + 1}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-ring-primary/25 p-2.5 text-sm font-medium hover:bg-ring-background-warm focus-within:outline-2">
                      <ImagePlus size={16} aria-hidden /> {hasPhoto ? "Replace photo" : "Add photo"}
                      <input id={`${editorId}-control-${id}`} type="file" className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={`${hasPhoto ? "Replace" : "Add"} photo ${index + 1}`}
                        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(event) => { void selectPhoto(id, event.target.files?.[0]); event.target.value = ""; }} />
                    </label>
                    {hasPhoto && <>
                      <Button type="button" size="customer" variant="customer-tertiary" disabled={photoPending.has(id)}
                        onClick={(event) => { cropTrigger.current = event.currentTarget; setCropEdit({ id, crop }); }}>Crop photo</Button>
                      <Button type="button" size="customer" variant="customer-tertiary" disabled={photoPending.has(id)}
                        onClick={() => { removePhoto(id); setPhotoErrors((current) => ({ ...current, [id]: undefined })); }}>Remove photo</Button>
                    </>}
                  </div>
                  {!hasPhoto && <p className="mt-2 text-xs text-customer-muted">JPG, PNG or WebP up to 8 MB</p>}
                  {photoPending.has(id) && <p role="status" className="mt-1 text-xs text-customer-muted">Checking photo…</p>}
                  {(photoErrors[id] || feedback?.field === id) && <p role="alert" className="mt-1 text-xs text-customer-error">{photoErrors[id] ?? feedback?.text}</p>}
                  </div>
                </fieldset>;
              })}
            </TabsContent>
          </div>
        </Tabs>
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
            href={accountSignInHref(`/account/memory?${new URLSearchParams({ card: cardId, ...(orderId && { order: orderId }),
              ...(startEditing && { mode: "edit" }) })}`)}>Sign in</StorefrontLink></Button>
        </> : <>
          <h3 className="font-serif text-3xl leading-tight">Poster unavailable</h3>
          <Button className="w-fit" type="button" size="customer" variant="customer-primary" disabled={controlsLocked}
            onClick={() => void request({}, "open")}>Try again</Button>
        </>}
        {feedback && <p role="alert" className="text-sm text-customer-error">{feedback.text}</p>}
      </div>}
    </div>
    {step !== 0 && ready && <footer className={styles.keepsakeFooter}>
      <div className={styles.backActions}>
        <Button type="button" variant="customer-tertiary" size="customer" disabled={pending} onClick={() => go((step - 1) as KeepsakeStep)}>
          <ArrowLeft aria-hidden />{step === 1 ? "Choose a letter" : step === 2 ? "Back to Personalize" : "Back to Envelope"}
        </Button>
        {dirty && !studio && <Button ref={reloadTrigger} type="button" size="customer" variant="customer-tertiary"
          disabled={controlsLocked || renewingAccess} onClick={() => setReloadOpen(true)}><RotateCcw aria-hidden /> Discard edits</Button>}
      </div>
      <div className={styles.saveActions}>
        {draftActions}
        <Button type="button" variant="customer-primary" size="customer" disabled={controlsLocked || renewingAccess || envelopePending || checkingPhoto}
          onClick={() => {
            if (step < 3) go((step + 1) as KeepsakeStep);
            else void save("exit").then((saved) => { if (saved) onReturn(); });
          }}>{step === 1 ? "Choose an envelope" : step === 2 ? "Preview opening" : studio || dirty ? "Save & return" : "Return to Memory"}</Button>
      </div>
      {step === 2 && !studio && <p className={styles.previewNote}>Envelope styles are available for this preview.</p>}
    </footer>}
    {ready && cropEdit && <PhotoCropDialog layout={layout} value={cropEdit} photo={photos[cropEdit.id]} saved={view.poster.photos[cropEdit.id]}
      access={access} onChange={setCropEdit} onClose={() => setCropEdit(undefined)} returnFocus={() => cropTrigger.current?.focus({ preventScroll: true })}
      onApply={() => { setPhotos((current) => ({ ...current, [cropEdit.id]: { ...current[cropEdit.id], crop: cropEdit.crop } })); setCropEdit(undefined); }} />}
    <StandardConfirmation atelierMotion destructive open={reloadOpen} onOpenChange={setReloadOpen}
      title="Discard your poster edits?" description="This clears your unsaved text, photo and crop changes."
      cancelLabel="Keep editing" confirmLabel="Discard edits"
      onCloseAutoFocus={(event) => { event.preventDefault(); reloadTrigger.current?.focus({ preventScroll: true }); }}
      onConfirm={() => { retainedDraft.current = undefined; void request({}, "open"); }} />
  </section>;
}

function EngravingVisibilityRow({ icon: Icon, name, detail, label, checked, disabled, onChange }: {
  icon: typeof Fingerprint; name: string; detail: string; label?: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return <label className={styles.engravingRow}>
    <Icon size={19} aria-hidden />
    <span className="min-w-0">
      <strong className="block text-sm">{name}</strong>
      <small id={id} className="block text-xs leading-relaxed text-customer-muted">{detail}</small>
    </span>
    <Checkbox appearance="atelier" className={styles.engravingCheck} aria-label={label ?? `Show ${name} on letter`} aria-describedby={id}
      checked={checked} disabled={disabled} onCheckedChange={(value) => onChange(value === true)} />
  </label>;
}

function sameDraft(a: PosterDraft | undefined, b: PosterDraft | undefined) {
  if (JSON.stringify(a?.text ?? {}) !== JSON.stringify(b?.text ?? {})) return false;
  const left = Object.entries(a?.photos ?? {});
  return left.length === Object.keys(b?.photos ?? {}).length && left.every(([id, { value }]) => {
    const other = b?.photos[id]?.value;
    return other?.file === value?.file && JSON.stringify(other?.crop) === JSON.stringify(value?.crop);
  });
}

function PhotoCropDialog({ layout, value, photo, saved, access, onChange, onClose, onApply, returnFocus }: {
  layout: MemoryLayout; value: { id: string; crop: MemoryCrop }; photo?: PhotoDraft | null; saved?: MemoryPosterData["photos"][string];
  access?: Parameters<typeof MemoryPoster>[0]["access"]; onChange: (value: { id: string; crop: MemoryCrop }) => void;
  onClose: () => void; onApply: () => void; returnFocus: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const closeAction = useRef<(() => void) | undefined>(undefined);
  function dismiss(action: () => void) {
    if (closeAction.current) return;
    closeAction.current = action;
    setClosing(true);
  }
  const axes = [
    { key: "scale", label: "Zoom", min: 1, max: 3, step: .05 },
    { key: "x", label: "Horizontal position", min: -100, max: 100, step: 1 },
    { key: "y", label: "Vertical position", min: -100, max: 100, step: 1 },
  ] as const;
  return <Dialog open={!closing} onOpenChange={(open) => { if (!open) dismiss(onClose); }}>
    <DialogContent appearance="luminous" atelierMotion layout="selection" className={styles.cropDialog} onCloseAutoFocus={(event) => {
      event.preventDefault();
      closeAction.current?.();
      returnFocus();
    }}>
      <DialogTitle className="font-serif text-3xl">Frame the moment.</DialogTitle>
      <DialogDescription>Adjust the photograph inside its frame on the letter.</DialogDescription>
      <MemoryPhotoCrop layout={layout} id={value.id} access={access} onReframe={(crop) => onChange({ ...value, crop })}
        photo={{ id: photo?.url ? undefined : saved?.id, url: photo?.url, crop: value.crop }} />
      <div className="grid gap-2">{axes.map(({ key, label, min, max, step }) => {
        const reading = key === "scale" ? `${value.crop[key].toFixed(2)}×` : `${value.crop[key]}%`;
        return <div key={key} className="grid text-sm">
          <div className="flex justify-between gap-3"><span>{label}</span><output className="tabular-nums">{reading}</output></div>
          <Slider appearance="atelier" min={min} max={max} step={step} value={[value.crop[key]]}
            thumbLabel={label} thumbValueText={reading} onValueChange={([amount]) => onChange({ ...value, crop: { ...value.crop, [key]: amount } })} />
        </div>;
      })}</div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="customer-tertiary" size="customer" onClick={() => onChange({ ...value, crop: defaultMemoryCrop })}>Reset framing</Button>
        <Button type="button" variant="customer-secondary" size="customer" onClick={() => dismiss(onClose)}>Cancel</Button>
        <Button type="button" variant="customer-primary" size="customer" onClick={() => dismiss(onApply)}>Apply crop</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
