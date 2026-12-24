"use client";

import { Info, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { memoryKitNames, memoryLayout } from "@/lib/memory-kit";
import { transferPosterDraft } from "@/lib/memory-poster-draft";
import { isDigitalSignatureService } from "@/lib/catalog/mf01-configuration";
import { readStudioMemory, saveStudioMemory, StudioMemoryAccessError, studioMemorySaveMessage, type StudioMemoryDraft, type StudioMemoryRecord, type StudioMemoryScope } from "@/lib/studio-memory-draft";
import { ConfirmLetterChange, KeepsakeGallery, KeepsakeProgress, type KeepsakeGalleryFilter, type KeepsakeLetter } from "./keepsake-atelier";
import { MemoryPosterEditor, type KeepsakeEngraving, type MemoryPosterEditorHandle } from "./memory-poster-editor";
import { useKeepsakeCatalog } from "./memory-template-picker";
import styles from "./memory-editor.module.css";
import folio from "@/components/ui/folio.module.css";

const ignoreRestore = () => undefined;

type MemoryTiming = StudioMemoryDraft["timing"];
const deferredLabel = "Design after first deposit";

export type StudioKeepsakeContext = {
  owner: string;
  design?: string;
  revision?: string;
  source?: StudioMemoryScope["source"];
  guardAction?: (timing: MemoryTiming, run: () => void) => void;
  onOpenChange?: (open: boolean) => void;
  ensureDesign: (signal: AbortSignal) => string | undefined | Promise<string | undefined>;
  verify?: (signal: AbortSignal) => Promise<void>;
};

function keepsakeDraftLabel(value: StudioMemoryDraft | undefined) {
  if (value?.timing === "deferred") return value.letter ? `Letter draft saved · ${deferredLabel}` : deferredLabel;
  if (value?.letter) return value.resume?.step === 3 ? "Letter draft saved · Opening preview reached" : "Letter draft saved on this device";
}

export function StudioKeepsakeReviewState({ context }: {
  context?: Pick<StudioKeepsakeContext, "owner" | "design" | "source">;
}) {
  const owner = context?.owner;
  const design = context?.design;
  const source = context?.source;
  const key = owner && design ? JSON.stringify([owner, design, source]) : undefined;
  const [result, setResult] = useState<{ key: string; label: string }>();

  useEffect(() => {
    if (!key || !owner || !design) return;
    let active = true;
    void readStudioMemory({ owner, design, source }).then((record) => {
      if (active) setResult({ key, label: keepsakeDraftLabel(record?.value) ?? "Selected · Ready to design" });
    }).catch(() => {
      if (active) setResult({ key, label: "Selected · Draft status unavailable" });
    });
    return () => { active = false; };
  }, [key, owner, design, source]);

  return <span role="status">{!key ? "Selected · Ready to design"
    : result?.key === key ? result.label : "Selected · Checking device draft…"}</span>;
}

type EntryProps = {
  selected: boolean;
  context: StudioKeepsakeContext;
  services: readonly KeepsakeEngraving[];
  previewOnly?: boolean;
  access?: { message: string; label?: string; request?: () => void };
  onOpenChange?: (open: boolean) => void;
  onDraftStatus?: (label?: string) => void;
};

export function StudioKeepsake(props: EntryProps) {
  const services = props.services.filter(({ service }) => isDigitalSignatureService(service));
  if (!services.length) return null;
  return <KeepsakeEntry key={JSON.stringify([props.context.owner, props.context.source, props.context.revision])} {...props} services={services} />;
}

function KeepsakeEntry({ selected, context, services, previewOnly = false, access, onOpenChange = context.onOpenChange, onDraftStatus }: EntryProps) {
  const { owner, design, ensureDesign, source, verify } = context;
  const [entry, setEntry] = useState<{ design: string; record?: StudioMemoryRecord }>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pendingAction, setPendingAction] = useState<"design" | "deferred">();
  const [deferredLocally, setDeferredLocally] = useState(false);
  const designButton = useRef<HTMLButtonElement>(null);
  const action = useRef<{ element: HTMLElement; pathname: string; x: number; y: number; panel: HTMLElement | null; panelTop: number }>(null);
  const gate = useRef<AbortController>(null);
  const restoreFrame = useRef(0);
  const changeCount = useRef(0);
  const current = !design || entry?.design === design ? entry?.record : undefined;
  const blocked = Boolean(access);
  const dialogOpen = selected && !blocked && open && Boolean(entry && (!design || entry.design === design));
  useLayoutEffect(() => {
    if (!dialogOpen) return;
    onOpenChange?.(true);
    return () => onOpenChange?.(false);
  }, [dialogOpen, onOpenChange]);
  useLayoutEffect(() => {
    if (selected && !blocked) return;
    gate.current?.abort();
    gate.current = null;
    setPendingAction(undefined);
    setOpen(false);
  }, [selected, blocked]);
  useLayoutEffect(() => () => {
    gate.current?.abort();
    gate.current = null;
    cancelAnimationFrame(restoreFrame.current);
  }, []);
  useEffect(() => {
    if (!design || !selected || blocked) return;
    let active = true;
    const readCount = changeCount.current;
    void readStudioMemory({ owner, design, source }).then((record) => {
      if (active && changeCount.current === readCount && !gate.current) setEntry({ design, record });
    }).catch(() => { if (active && changeCount.current === readCount) setError("Saved Memory drafts could not be checked on this device."); });
    return () => { active = false; };
  }, [owner, design, selected, source, blocked]);

  function chooseTiming(timing: MemoryTiming, trigger: HTMLButtonElement) {
    if (gate.current || !selected) return;
    cancelAnimationFrame(restoreFrame.current);
    const panel = trigger.closest<HTMLElement>("[data-atelier-panel-body]");
    const origin = { element: trigger, pathname: location.pathname, x: window.scrollX, y: window.scrollY, panel, panelTop: panel?.scrollTop ?? 0 };
    const run = () => {
      if (!trigger.isConnected) return;
      if (timing === "design") action.current = origin;
      void begin(timing);
    };
    if (context.guardAction) context.guardAction(timing, run);
    else run();
  }

  async function begin(timing: MemoryTiming) {
    if (gate.current || !selected) return;
    if (blocked) {
      if (timing === "deferred") setDeferredLocally(true);
      else access?.request?.();
      return;
    }
    const operation = new AbortController();
    gate.current = operation;
    changeCount.current += 1;
    setPendingAction(timing);
    setError(undefined);
    try {
      const designId = await ensureDesign(operation.signal);
      operation.signal.throwIfAborted();
      if (!designId) throw new Error("Missing design");
      const scope = { owner, design: designId, source };
      const existing = await readStudioMemory(scope);
      operation.signal.throwIfAborted();
      const record = timing === "deferred"
        ? await saveStudioMemory(scope, { ...existing?.value, timing, visible: existing?.value.visible ?? {} }, existing?.revision, operation.signal)
        : existing;
      operation.signal.throwIfAborted();
      setEntry({ design: designId, record });
      setDeferredLocally(false);
      if (timing === "design") setOpen(true);
    } catch (cause) {
      if (!operation.signal.aborted) {
        if (timing === "deferred") setError(studioMemorySaveMessage(cause));
        else setError("Couldn’t open your Memory draft. Check your account and device storage, then retry.");
      }
    } finally {
      if (gate.current === operation) {
        gate.current = null;
        setPendingAction(undefined);
      }
    }
  }
  const designed = !blocked && current?.value.letter;
  const savedDeferred = !blocked && current?.value.timing === "deferred";
  const deferred = deferredLocally || savedDeferred;
  const draftStatus = blocked ? deferredLocally ? `${deferredLabel} · Selected for this visit` : undefined
    : keepsakeDraftLabel(current?.value);
  useEffect(() => {
    onDraftStatus?.(selected ? draftStatus : undefined);
  }, [draftStatus, onDraftStatus, selected]);
  const unavailable = blocked && !access?.request;
  return <div className={styles.section}>
    <div className={styles.invitation} data-visible={selected} aria-hidden={!selected || undefined} inert={!selected}>
      <div className="grid gap-1.5 px-0.5">
        <div role="group" aria-label="When to design your memory" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.75rem),1fr))] gap-1.5">
          <Button ref={designButton} type="button" variant="customer-primary" size="customer" className="min-w-0 whitespace-normal"
            aria-description={access?.message} aria-haspopup={blocked ? undefined : "dialog"}
            pending={pendingAction === "design"} pendingLabel="Opening…" disabled={Boolean(pendingAction) || unavailable}
            onClick={(event) => { chooseTiming("design", event.currentTarget); }}>{access?.label ?? (designed ? "Continue designing" : "Design now")}</Button>
          <Button type="button" variant="customer-tertiary" size="customer" className="min-w-0 whitespace-normal" aria-pressed={Boolean(deferred)}
            pending={pendingAction === "deferred"} pendingLabel="Saving…" disabled={Boolean(pendingAction)}
            onClick={(event) => { if (!deferred) chooseTiming("deferred", event.currentTarget); }}>{deferredLabel}</Button>
        </div>
        <details className="text-xs leading-relaxed text-customer-muted">
          <summary className="min-h-11 w-fit cursor-pointer content-center rounded font-semibold focus-visible:outline-2 focus-visible:outline-offset-2">
            <Info size={15} className="me-1.5 inline-block align-text-bottom" aria-hidden />About designing after deposit
          </summary>
          <p>You can design your letter from Order Detail once your first deposit is confirmed.</p>
          {previewOnly && <p className="mt-1">Your preview draft stays on this device.</p>}
        </details>
        <p role="status" className={draftStatus ? "text-xs font-semibold text-customer-muted" : "sr-only"}>{draftStatus}</p>
        {error && <p role="alert" className="text-sm text-customer-error">{error}</p>}
      </div>
    </div>
    {dialogOpen && entry && <StudioMemoryDialog key={entry.design} scope={{ owner, design: entry.design, source }} initial={entry.record} verify={verify}
      services={services} onClose={() => setOpen(false)} returnFocus={() => {
        const previous = action.current;
        restoreFrame.current = requestAnimationFrame(() => {
          if (!previous || location.pathname !== previous.pathname) return;
          (previous.element?.isConnected ? previous.element : designButton.current)?.focus({ preventScroll: true });
          if (previous.panel?.isConnected) previous.panel.scrollTop = previous.panelTop;
          if (window.scrollX !== previous.x || window.scrollY !== previous.y) {
            window.scrollTo({ left: previous.x, top: previous.y, behavior: "instant" });
          }
        });
      }} onSaved={(record) => {
        changeCount.current += 1;
        setEntry({ design: entry.design, record });
      }} />}
  </div>;
}

function StudioMemoryDialog({ scope, initial, services, returnFocus, onSaved, onClose, verify }: {
  scope: StudioMemoryScope; initial?: StudioMemoryRecord; services: readonly KeepsakeEngraving[]; returnFocus: () => void;
  onSaved: (record: StudioMemoryRecord) => void; onClose: () => void;
  verify?: StudioKeepsakeContext["verify"];
}) {
  const { options, refreshTemplates } = useKeepsakeCatalog(true);
  const [letter, setLetter] = useState<StudioMemoryDraft["letter"]>(initial?.value.letter);
  const [choices, setChoices] = useState({ envelope: initial?.value.envelope, visible: initial?.value.visible ?? {} });
  const [candidate, setCandidate] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [retryState, setRetryState] = useState<"idle" | "saving" | "failed">("idle");
  const [leave, setLeave] = useState<LeaveIntent>();
  const [closing, setClosing] = useState(false);
  const closingDialog = useRef(false);
  const departure = useRef<LeaveIntent>(undefined);
  const editor = useRef<MemoryPosterEditorHandle>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const departing = useRef(false);
  const confirmationOpener = useRef<HTMLElement | null>(null);
  const revision = useRef(initial?.revision);
  const [initialResume, setInitialResume] = useState(initial?.value.resume);
  const [discardTemplate, setDiscardTemplate] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState<KeepsakeGalleryFilter>("all");
  const galleryScroll = useRef(0);
  const uncommitted = dirty || letter?.id !== initial?.value.letter?.id || letter?.version !== initial?.value.letter?.version;
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const keepFieldVisible = () => {
      const field = document.activeElement;
      if (!(field instanceof HTMLElement) || !dialog.current?.contains(field) || !field.matches("textarea, input:not([type=file])")) return;
      if (field.getBoundingClientRect().bottom > viewport.offsetTop + viewport.height) {
        field.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    };
    viewport.addEventListener("resize", keepFieldVisible);
    return () => viewport.removeEventListener("resize", keepFieldVisible);
  }, []);
  function finishClose(intent?: LeaveIntent) {
    if (closingDialog.current) return;
    closingDialog.current = true;
    departure.current = intent;
    setConfirm(false);
    setClosing(true);
  }

  async function closeEditor(intent?: LeaveIntent, retry = false) {
    if (departing.current || closingDialog.current || (confirm && !retry)) return;
    departing.current = true;
    if (retry) setRetryState("saving");
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement && !activeElement.closest('[role="alertdialog"]')) confirmationOpener.current = activeElement;
    try {
      if (editor.current && (retry || busy || uncommitted || editor.current.settle()) && !await editor.current.save("exit")) {
        setLeave(intent);
        setRetryState(retry ? "failed" : "idle");
        setConfirm(true);
        return;
      }
      finishClose(intent);
    } finally { departing.current = false; }
  }
  useDirtyNavigation({ dirty: !closing && (uncommitted || busy), unload: !closing && uncommitted, storefront: true, onLeave: closeEditor });

  const available = options.state === "ready" ? options.items.flatMap((item): KeepsakeLetter[] => {
    const layout = memoryLayout(item);
    return layout ? [{ key: layout.id, name: item.name, layout }] : [];
  }) : [];
  const catalogIds = new Set(available.map(({ key }) => key));
  const items = [...available, ...Object.entries(memoryKitNames).flatMap(([id, name]): KeepsakeLetter[] => {
    const layout = memoryLayout({ kitTemplateId: id, templateVersion: 1 });
    return !catalogIds.has(id) && layout ? [{ key: id, name, layout, previewOnly: true }] : [];
  })];
  const selected = items.find(({ key }) => key === candidate) ?? items.find(({ key }) => key === letter?.id) ?? items[0];
  const layout = letter && memoryLayout({ kitTemplateId: letter.id, templateVersion: letter.version });
  async function applyLetter() {
    const chosen = selected?.layout;
    if (!chosen) return;
    const pending = editor.current?.settle();
    if (pending) { await pending; }
    const transfer = transferPosterDraft(editor.current?.getDraft() ?? letter?.draft, chosen);
    const nextChoices = editor.current?.getChoices();
    if (nextChoices) setChoices({ envelope: nextChoices.envelope, visible: nextChoices.visible });
    setInitialResume(undefined);
    setLetter({ id: chosen.id, version: chosen.version, draft: transfer?.draft ?? { text: {}, photos: {} } });
  }
  const gallery = (next?: () => void, draftActions?: ReactNode) => <>
    {options.state === "loading" && <p role="status" className="mb-3 text-sm text-customer-muted">Checking available letters…</p>}
    {(options.state === "error" || options.state === "unavailable") && <Button type="button" size="customer" variant="customer-tertiary"
      onClick={refreshTemplates}>Retry template availability</Button>}
    <KeepsakeGallery filter={{ value: galleryFilter, onChange: setGalleryFilter }} scrollRef={galleryScroll} items={items} selected={selected?.key} onSelect={setCandidate}>
      {draftActions}
      {selected?.layout && <Button type="button" size="customer" variant="customer-primary" disabled={busy} onClick={() => {
        if (letter?.id === selected.key && letter.version === selected.layout?.version) { next?.(); return; }
        if (transferPosterDraft(editor.current?.getDraft() ?? letter?.draft, selected.layout)?.omitted) setDiscardTemplate(true);
        else void applyLetter();
      }}>{selected.previewOnly ? "Use in device draft" : "Personalize this letter"}</Button>}
    </KeepsakeGallery>
  </>;

  return <Dialog open={!closing} onOpenChange={(shown) => {
    if (!shown) void closeEditor();
  }}>
    <DialogContent ref={dialog} appearance="luminous" atelierMotion showCloseButton={false} className={styles.keepsakeDialog} data-lenis-prevent
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        title.current?.focus({ preventScroll: true });
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        if (!closingDialog.current) return;
        const intent = departure.current;
        onClose();
        if (intent) void intent.proceed();
        else returnFocus();
      }}>
      <header className={styles.dialogHeader}>
        <div className="min-w-0">
          <DialogTitle ref={title} tabIndex={-1} className="font-serif text-2xl">The Keepsake Atelier</DialogTitle>
          <DialogDescription className={styles.dialogNote}>Drafts stay on this device.</DialogDescription>
        </div>
        <DialogClose asChild><Button type="button" variant="customer-icon" size="customer-icon" aria-label="Close Keepsake Atelier">
          <X size={19} aria-hidden />
        </Button></DialogClose>
      </header>
      {layout && letter ? <MemoryPosterEditor key={`${letter.id}:${letter.version}`} layout={layout} onReturn={() => finishClose()}
        templateName={memoryKitNames[layout.id] ?? layout.id} templates={gallery} startEditing
        onDirtyChange={setDirty} onBusyChange={setBusy} editorRef={editor} onDraftRestored={ignoreRestore}
        studio={{ ...choices, draft: letter.draft, services, resume: initialResume,
          baseline: initial?.value.letter?.id === letter.id && initial.value.letter.version === letter.version
            ? { draft: initial.value.letter.draft, envelope: initial.value.envelope, visible: initial.value.visible, resume: initial.value.resume } : undefined,
          onSave: async (draft, envelope, visible, resume, signal) => {
          try { await verify?.(signal); }
          catch (error) {
            if (signal.aborted) throw error;
            throw new StudioMemoryAccessError();
          }
          signal.throwIfAborted();
          const record = await saveStudioMemory(scope, { timing: "design", letter: { ...letter, draft }, envelope, visible, resume }, revision.current, signal);
          revision.current = record.revision;
          if (!signal.aborted) onSaved(record);
        } }} />
        : <div className={styles.section}>
          <KeepsakeProgress step={0} furthest={0} onStep={() => undefined} />
          <div className={styles.galleryStep}>{gallery()}</div>
        </div>}
      <AlertDialog open={confirm} onOpenChange={(shown) => {
        if (shown || departing.current) return;
        setConfirm(false);
        setLeave(undefined);
        setRetryState("idle");
      }}>
        <AlertDialogContent appearance="private-salon" atelierMotion onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (!closingDialog.current && confirmationOpener.current?.isConnected) confirmationOpener.current.focus({ preventScroll: true });
        }}>
          <div className={folio.dialogHeader}>
            <AlertDialogTitle className={folio.dialogTitle}>Leave your Memory draft?</AlertDialogTitle>
            <AlertDialogDescription className={folio.description}>Leaving without saving will discard your latest changes.</AlertDialogDescription>
            {retryState === "failed" && <p role="alert" className="text-sm text-customer-error">Save failed. Choose Keep editing to review the issue.</p>}
          </div>
          <div className={folio.footer}>
            <Button type="button" variant="customer-primary" size="customer" disabled={!layout || busy || retryState === "saving"}
              onClick={() => { if (layout && !busy) void closeEditor(leave, true); }}>
              {retryState === "saving" ? "Saving draft…" : "Retry & leave"}
            </Button>
            <div className={folio.salonAlternatives}>
              <AlertDialogCancel disabled={retryState === "saving"}>Keep editing</AlertDialogCancel>
              <Button type="button" variant="customer-danger-link" size="customer" disabled={busy || retryState === "saving"}
                onClick={() => { if (!departing.current) finishClose(leave); }}>Leave without saving</Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
      <ConfirmLetterChange open={discardTemplate} onOpenChange={setDiscardTemplate} onConfirm={() => { void applyLetter(); }} />
    </DialogContent>
  </Dialog>;
}
