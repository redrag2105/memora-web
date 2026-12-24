"use client";

import { Clock3, Feather } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { memoryKitNames, memoryLayout } from "@/lib/memory-kit";
import { transferPosterDraft } from "@/lib/memory-poster-draft";
import { readStudioMemory, saveStudioMemory, type StudioMemoryDraft, type StudioMemoryRecord, type StudioMemoryScope } from "@/lib/studio-memory-draft";
import { ConfirmLetterChange, KeepsakeGallery, KeepsakeProgress, type KeepsakeGalleryFilter, type KeepsakeLetter } from "./keepsake-atelier";
import { MemoryPosterEditor, type KeepsakeEngraving, type MemoryPosterEditorHandle } from "./memory-poster-editor";
import { useKeepsakeCatalog } from "./memory-template-picker";
import styles from "./memory-editor.module.css";

const ignoreRestore = () => undefined;

export type StudioKeepsakeContext = {
  owner: string;
  design?: string;
  source?: StudioMemoryScope["source"];
  ensureDesign: (signal: AbortSignal) => string | undefined | Promise<string | undefined>;
  verify?: (signal: AbortSignal) => Promise<void>;
};

type EntryProps = {
  selected: boolean;
  context: StudioKeepsakeContext;
  services: readonly KeepsakeEngraving[];
  previewOnly?: boolean;
  compact?: boolean;
  access?: { message: string; request?: () => void };
  onOpenChange?: (open: boolean) => void;
};

export function StudioKeepsake(props: EntryProps) {
  return <KeepsakeEntry key={JSON.stringify([props.context.owner, props.context.source])} {...props} />;
}

function KeepsakeEntry({ selected, context, services, previewOnly = false, compact = false, access, onOpenChange }: EntryProps) {
  const { owner, design, ensureDesign, source, verify } = context;
  const [entry, setEntry] = useState<{ design: string; record?: StudioMemoryRecord }>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [deferredLocally, setDeferredLocally] = useState(false);
  const designButton = useRef<HTMLButtonElement>(null);
  const action = useRef<{ element: HTMLElement | null; pathname: string; x: number; y: number }>(null);
  const gate = useRef<AbortController>(null);
  const changeCount = useRef(0);
  const current = !design || entry?.design === design ? entry?.record : undefined;
  const blocked = Boolean(access);
  const dialogOpen = selected && !blocked && open && Boolean(entry && (!design || entry.design === design));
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
      if (timing === "design") setOpen(true);
    } catch {
      if (!operation.signal.aborted) {
        if (timing === "deferred") setDeferredLocally(true);
        else setError("This device couldn’t verify or open your Memory draft. Check your account and try again.");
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
  const deferredLabel = previewOnly
    ? savedDeferred ? "Design later · Preference saved on this device" : "Design later · Preference selected for this visit"
    : "Included · Design after first deposit";
  const unavailable = blocked && !access?.request;
  return <div className={styles.section}>
    <div className={styles.invitation} data-visible={selected} aria-hidden={!selected || undefined} inert={!selected}>
      <div>
        {deferred || designed ? <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 text-sm">
          <p role="status">{deferred ? deferredLabel : "Memory draft saved on this device"}</p>
          <button ref={designButton} type="button" className="min-h-11 font-semibold underline underline-offset-4" disabled={busy || unavailable}
            onClick={(event) => { void begin("design", event.currentTarget); }}>{designed && !deferred ? "Continue designing" : "Design now"}</button>
        </div> : <div className="grid gap-1 pt-3">
          <p className="mb-1 text-sm font-semibold">{previewOnly ? "Design a keepsake preview" : "When would you like to design your memory?"}</p>
          <button ref={designButton} type="button" className={styles.timingRow} data-primary disabled={busy || unavailable} onClick={(event) => { void begin("design", event.currentTarget); }}>
            <Feather size={18} aria-hidden /><span><strong>Design now</strong><small>{compact ? "Create your personal keepsake." : "Choose a letter, add photos and write your message."}</small></span>
          </button>
          <button type="button" className={styles.timingRow} disabled={busy} onClick={(event) => { void begin("deferred", event.currentTarget); }}>
            <Clock3 size={18} aria-hidden /><span><strong>Design after first deposit</strong>
              <small>{previewOnly ? "Save your preference on this device. This concept has no order link." : "Open your Memory from Order Detail once the first deposit is confirmed."}</small></span>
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
  const [leave, setLeave] = useState<LeaveIntent>();
  const editor = useRef<MemoryPosterEditorHandle>(null);
  const revision = useRef(initial?.revision);
  const [initialResume, setInitialResume] = useState(initial?.value.resume);
  const [discardTemplate, setDiscardTemplate] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState<KeepsakeGalleryFilter>("all");
  const galleryScroll = useRef(0);
  const uncommitted = dirty || letter?.id !== initial?.value.letter?.id || letter?.version !== initial?.value.letter?.version;
  const whenLeaving = useCallback((intent: LeaveIntent) => { setLeave(intent); setConfirm(true); }, []);
  useDirtyNavigation({ dirty: uncommitted, unload: uncommitted, storefront: true, onLeave: whenLeaving });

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
  function applyLetter() {
    const chosen = selected?.layout;
    if (!chosen) return;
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
        else applyLetter();
      }}>{selected.previewOnly ? "Use in device draft" : "Personalize this letter"}</Button>}
    </KeepsakeGallery>
  </>;

  return <Dialog open onOpenChange={(shown) => {
    if (shown || busy) return;
    if (uncommitted) setConfirm(true);
    else onClose();
  }}>
    <DialogContent appearance="luminous" className={styles.keepsakeDialog} data-lenis-prevent
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus(); }}>
      <header className={styles.dialogHeader}>
        <DialogTitle className="font-serif text-2xl">The Keepsake Atelier</DialogTitle>
        <DialogDescription className={styles.dialogNote}>Drafts stay on this device.</DialogDescription>
      </header>
      {layout && letter ? <MemoryPosterEditor key={`${letter.id}:${letter.version}`} layout={layout} onReturn={onClose}
        templateName={memoryKitNames[layout.id] ?? layout.id} templates={gallery} startEditing
        onDirtyChange={setDirty} onBusyChange={setBusy} editorRef={editor} onDraftRestored={ignoreRestore}
        studio={{ ...choices, draft: letter.draft, services, resume: initialResume,
          baseline: initial?.value.letter?.id === letter.id && initial.value.letter.version === letter.version
            ? { draft: initial.value.letter.draft, envelope: initial.value.envelope, visible: initial.value.visible } : undefined,
          onSave: async (draft, envelope, visible, resume, signal) => {
          await verify?.(signal);
          signal.throwIfAborted();
          const record = await saveStudioMemory(scope, { timing: "design", letter: { ...letter, draft }, envelope, visible, resume }, revision.current, signal);
          signal.throwIfAborted();
          revision.current = record.revision;
          onSaved(record);
        } }} />
        : <div className={styles.section}>
          <KeepsakeProgress step={0} furthest={0} onStep={() => undefined} />
          <div className={styles.galleryStep}>{gallery()}</div>
        </div>}
      <AlertDialog open={confirm} onOpenChange={(shown) => { if (!shown) { setConfirm(false); setLeave(undefined); } }}>
        <AlertDialogContent appearance="customer">
          <AlertDialogTitle>Leave your Memory draft?</AlertDialogTitle>
          <AlertDialogDescription>Save this version on this device, or leave with your previous saved draft.</AlertDialogDescription>
          <div className="flex flex-wrap gap-2">
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <Button type="button" variant="customer-secondary" size="customer" onClick={() => { onClose(); leave?.proceed(); }}>Discard changes</Button>
            <Button type="button" variant="customer-primary" size="customer" disabled={!layout || busy} onClick={() => {
              const intent = leave;
              setConfirm(false);
              setLeave(undefined);
              void editor.current?.save().then((saved) => { if (saved) { onClose(); void intent?.proceed(); } });
            }}>Save & leave</Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
      <ConfirmLetterChange open={discardTemplate} onOpenChange={setDiscardTemplate} onConfirm={applyLetter} />
    </DialogContent>
  </Dialog>;
}
