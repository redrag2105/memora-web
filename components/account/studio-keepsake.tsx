"use client";

import { Clock3, Feather } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { memoryKitNames, memoryLayout } from "@/lib/memory-kit";
import { transferPosterDraft } from "@/lib/memory-poster-draft";
import { readStudioMemory, saveStudioMemory, StudioMemoryAccessError, studioMemorySaveMessage, type StudioMemoryDraft, type StudioMemoryRecord, type StudioMemoryScope } from "@/lib/studio-memory-draft";
import { ConfirmLetterChange, KeepsakeGallery, KeepsakeProgress, type KeepsakeGalleryFilter, type KeepsakeLetter } from "./keepsake-atelier";
import { MemoryPosterEditor, type KeepsakeEngraving, type MemoryPosterEditorHandle } from "./memory-poster-editor";
import { useKeepsakeCatalog } from "./memory-template-picker";
import styles from "./memory-editor.module.css";
import folio from "@/components/ui/folio.module.css";

const ignoreRestore = () => undefined;

// Only the mounted Studio editor owns the timing choice and draft. The footer
// delegates to its existing account and storage gates.
export function useStudioMemoryFooter() {
  const open = useRef<((trigger: HTMLButtonElement) => void) | null>(null);
  const [action, setAction] = useState<"design" | "busy">();
  return { open, action, setAction };
}

export type StudioKeepsakeContext = {
  footer?: ReturnType<typeof useStudioMemoryFooter>;
  owner: string;
  design?: string;
  source?: StudioMemoryScope["source"];
  ensureDesign: (signal: AbortSignal) => string | undefined | Promise<string | undefined>;
  verify?: (signal: AbortSignal) => Promise<void>;
};

function keepsakeDraftLabel(value: StudioMemoryDraft | undefined, previewOnly: boolean) {
  const later = previewOnly ? "Design later" : "Design after first deposit";
  if (value?.timing === "deferred") return value.letter ? `Letter draft saved · ${later}` : later;
  if (value?.letter) return value.resume?.step === 3 ? "Letter draft saved · Opening preview reached" : "Letter draft saved on this device";
}

export function StudioKeepsakeReviewState({ context, previewOnly = false }: {
  context?: Pick<StudioKeepsakeContext, "owner" | "design" | "source">; previewOnly?: boolean;
}) {
  const owner = context?.owner;
  const design = context?.design;
  const source = context?.source;
  const key = owner && design ? JSON.stringify([owner, design, source, previewOnly]) : undefined;
  const [result, setResult] = useState<{ key: string; label: string }>();

  useEffect(() => {
    if (!key || !owner || !design) return;
    let active = true;
    void readStudioMemory({ owner, design, source }).then((record) => {
      if (active) setResult({ key, label: keepsakeDraftLabel(record?.value, previewOnly) ?? "Selected · Ready to design" });
    }).catch(() => {
      if (active) setResult({ key, label: "Selected · Draft status unavailable" });
    });
    return () => { active = false; };
  }, [key, owner, design, source, previewOnly]);

  return <span role="status">{!key ? "Selected · Ready to design"
    : result?.key === key ? result.label : "Selected · Checking device draft…"}</span>;
}

type EntryProps = {
  selected: boolean;
  context: StudioKeepsakeContext;
  services: readonly KeepsakeEngraving[];
  previewOnly?: boolean;
  compact?: boolean;
  access?: { message: string; request?: () => void };
  onOpenChange?: (open: boolean) => void;
  onDraftStatus?: (label?: string) => void;
};

export function StudioKeepsake(props: EntryProps) {
  if (!props.services.length) return null;
  const signatures = props.services.map(({ id, service }) => `${service}:${id}`).sort();
  return <KeepsakeEntry key={JSON.stringify([props.context.owner, props.context.source, signatures])} {...props} />;
}

function KeepsakeEntry({ selected, context, services, previewOnly = false, compact = false, access, onOpenChange, onDraftStatus }: EntryProps) {
  const { owner, design, ensureDesign, source, verify } = context;
  const [entry, setEntry] = useState<{ design: string; record?: StudioMemoryRecord }>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [deferredLocally, setDeferredLocally] = useState(false);
  const [designNow, setDesignNow] = useState(false);
  const designButton = useRef<HTMLButtonElement>(null);
  const action = useRef<{ element: HTMLElement | null; pathname: string; x: number; y: number }>(null);
  const gate = useRef<AbortController>(null);
  const changeCount = useRef(0);
  const current = !design || entry?.design === design ? entry?.record : undefined;
  const blocked = Boolean(access);
  const dialogOpen = selected && !blocked && open && Boolean(entry && (!design || entry.design === design));
  const footer = context.footer;
  const setAction = footer?.setAction;
  useImperativeHandle(footer?.open, () => (trigger: HTMLButtonElement) => { void begin("design", trigger); });
  useEffect(() => {
    if (!selected || blocked) setDesignNow(false);
  }, [selected, blocked]);
  useEffect(() => {
    if (!setAction || !selected || blocked) return;
    setAction(busy ? "busy" : designNow ? "design" : undefined);
    return () => setAction(undefined);
  }, [setAction, selected, blocked, busy, designNow]);
  useEffect(() => {
    if (!dialogOpen) return;
    onOpenChange?.(true);
    return () => onOpenChange?.(false);
  }, [dialogOpen, onOpenChange]);
  useEffect(() => {
    if (selected && !blocked) return;
    gate.current?.abort();
    gate.current = null;
    setBusy(false);
    setOpen(false);
  }, [selected, blocked]);
  useEffect(() => () => { gate.current?.abort(); gate.current = null; }, []);
  useEffect(() => {
    if (!design || !selected || blocked) return;
    let active = true;
    const readCount = changeCount.current;
    void readStudioMemory({ owner, design, source }).then((record) => {
      if (active && changeCount.current === readCount && !gate.current) setEntry({ design, record });
    }).catch(() => { if (active && changeCount.current === readCount) setError("Saved Memory drafts could not be checked on this device."); });
    return () => { active = false; };
  }, [owner, design, selected, source, blocked]);

  async function begin(timing: "design" | "deferred", trigger: HTMLButtonElement) {
    if (gate.current) return;
    if (blocked) {
      if (timing === "deferred") setDeferredLocally(true);
      else access?.request?.();
      return;
    }
    const operation = new AbortController();
    gate.current = operation;
    changeCount.current += 1;
    setBusy(true);
    setError(undefined);
    action.current = { element: trigger, pathname: location.pathname, x: window.scrollX, y: window.scrollY };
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
      if (timing === "deferred") setDesignNow(false);
      if (timing === "design") setOpen(true);
    } catch (cause) {
      if (!operation.signal.aborted) {
        if (timing === "deferred") setError(studioMemorySaveMessage(cause));
        else setError("Couldn’t open your Memory draft. Check your account and device storage, then retry.");
      }
    } finally {
      if (gate.current === operation) {
        gate.current = null;
        setBusy(false);
      }
    }
  }
  const designed = !blocked && current?.value.letter;
  const savedDeferred = !blocked && current?.value.timing === "deferred";
  const deferred = deferredLocally || savedDeferred;
  const draftStatus = blocked ? deferredLocally ? "Design later · Preference selected for this visit" : undefined
    : keepsakeDraftLabel(current?.value, previewOnly);
  useEffect(() => {
    onDraftStatus?.(selected ? draftStatus : undefined);
  }, [draftStatus, onDraftStatus, selected]);
  const unavailable = blocked && !access?.request;
  return <div className={styles.section}>
    <div className={styles.invitation} data-visible={selected} aria-hidden={!selected || undefined} inert={!selected}>
      <div>
        {footer ? <div className="grid gap-2 text-sm">
          <div role="group" aria-label="When to design your memory" className="grid grid-cols-2 gap-2">
            <button ref={designButton} type="button" aria-pressed={designNow || Boolean(designed && !deferred)}
              className={timingChoice} disabled={busy || unavailable} onClick={(event) => {
                if (designed) void begin("design", event.currentTarget);
                else setDesignNow(true);
              }}>{designed ? "Continue designing" : "Design now"}</button>
            <button type="button" aria-pressed={deferred && !designNow} className={timingChoice} disabled={busy}
              onClick={(event) => {
                if (deferred) setDesignNow(false);
                else void begin("deferred", event.currentTarget);
              }}>{previewOnly ? "Design later" : "After first deposit"}</button>
          </div>
          {designed && <p role="status">Letter draft saved on this device.</p>}
        </div> : compact ? <div className="grid gap-2 text-sm">
          <div role="group" aria-label="When to design your memory" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
            <button ref={designButton} type="button" aria-pressed={Boolean(designed && !deferred)}
              className={timingChoice} disabled={busy || unavailable}
              onClick={(event) => { void begin("design", event.currentTarget); }}>{designed ? "Continue designing" : "Design now"}</button>
            <button type="button" aria-pressed={Boolean(deferred)} className={timingChoice} disabled={busy}
              onClick={(event) => { if (!deferred) void begin("deferred", event.currentTarget); }}>Design after first deposit</button>
          </div>
          {draftStatus && <p role="status" className="text-xs text-customer-muted">{draftStatus}</p>}
        </div> : deferred || designed ? <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 text-sm">
          {draftStatus && <p role="status">{draftStatus}</p>}
          <button ref={designButton} type="button" className="min-h-11 font-semibold underline underline-offset-4" disabled={busy || unavailable}
            onClick={(event) => { void begin("design", event.currentTarget); }}>{designed ? "Continue designing" : "Design now"}</button>
        </div> : <div className="grid gap-1 pt-3">
          <button ref={designButton} type="button" className={styles.timingRow} data-primary disabled={busy || unavailable} onClick={(event) => { void begin("design", event.currentTarget); }}>
            <Feather size={18} aria-hidden /><span><strong>Design now</strong><small>Choose a letter, add photos and write your message.</small></span>
          </button>
          <button type="button" className={styles.timingRow} disabled={busy} onClick={(event) => { void begin("deferred", event.currentTarget); }}>
            <Clock3 size={18} aria-hidden /><span><strong>Design after first deposit</strong>
              <small>{previewOnly ? "Keep this for later in Studio." : "Design from Order Detail once your deposit is confirmed."}</small></span>
          </button>
        </div>}
        {access && <p className="mt-2 text-sm text-customer-muted">{access.message}</p>}
        {error && <p role="alert" className="mt-2 text-sm text-customer-error">{error}</p>}
      </div>
    </div>
    {dialogOpen && entry && <StudioMemoryDialog key={entry.design} scope={{ owner, design: entry.design, source }} initial={entry.record} verify={verify}
      services={services} onClose={() => setOpen(false)} returnFocus={() => {
        const previous = action.current;
        requestAnimationFrame(() => {
          if (!previous || location.pathname !== previous.pathname) return;
          (previous.element?.isConnected ? previous.element : designButton.current)?.focus({ preventScroll: true });
          if (window.scrollX !== previous.x || window.scrollY !== previous.y) {
            window.scrollTo({ left: previous.x, top: previous.y, behavior: "instant" });
          }
        });
      }} onSaved={(record) => {
        setDesignNow(false);
        changeCount.current += 1;
        setEntry({ design: entry.design, record });
      }} />}
  </div>;
}

const timingChoice = "min-h-11 rounded-xl border border-ring-primary/25 px-2 font-semibold aria-pressed:border-ring-primary aria-pressed:bg-ring-primary/5 aria-pressed:underline underline-offset-4 focus-visible:outline-2";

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
  const departing = useRef(false);
  const confirmationOpener = useRef<HTMLElement | null>(null);
  const revision = useRef(initial?.revision);
  const [initialResume, setInitialResume] = useState(initial?.value.resume);
  const [discardTemplate, setDiscardTemplate] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState<KeepsakeGalleryFilter>("all");
  const galleryScroll = useRef(0);
  const uncommitted = dirty || letter?.id !== initial?.value.letter?.id || letter?.version !== initial?.value.letter?.version;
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
    <DialogContent appearance="luminous" atelierMotion className={styles.keepsakeDialog} data-lenis-prevent
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        if (!closingDialog.current) return;
        const intent = departure.current;
        onClose();
        if (intent) void intent.proceed();
        else returnFocus();
      }}>
      <header className={styles.dialogHeader}>
        <DialogTitle className="font-serif text-2xl">The Keepsake Atelier</DialogTitle>
        <DialogDescription className={styles.dialogNote}>Drafts stay on this device.</DialogDescription>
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
