"use client";

import { ArrowUpRight, Clock3, Feather } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";
import { memoryKitNames, memoryLayout } from "@/lib/memory-kit";
import { transferPosterDraft } from "@/lib/memory-poster-draft";
import { readStudioMemory, saveStudioMemory, type StudioMemoryDraft, type StudioMemoryRecord, type StudioMemoryScope } from "@/lib/studio-memory-draft";
import { KeepsakeGallery, KeepsakeProgress, type KeepsakeLetter } from "./keepsake-atelier";
import { MemoryPosterEditor, type KeepsakeEngraving, type MemoryPosterEditorHandle } from "./memory-poster-editor";
import { useKeepsakeCatalog } from "./memory-template-picker";
import styles from "./memory-editor.module.css";

const ignoreRestore = () => undefined;

export type StudioKeepsakeContext = {
  owner: string;
  design?: string;
  ensureDesign: () => string | undefined;
};

export function StudioKeepsake({ selected, context, services, previewOnly = false }: {
  selected: boolean; context: StudioKeepsakeContext; services: readonly KeepsakeEngraving[]; previewOnly?: boolean;
}) {
  const { owner, design, ensureDesign } = context;
  const [entry, setEntry] = useState<{ design: string; record?: StudioMemoryRecord }>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const designButton = useRef<HTMLButtonElement>(null);
  const action = useRef<HTMLElement | null>(null);
  const gate = useRef(false);
  const current = entry?.design === design ? entry?.record : undefined;
  useEffect(() => {
    if (!design || !selected) return;
    let active = true;
    void readStudioMemory({ owner, design }).then((record) => {
      if (active) setEntry({ design, record });
    }).catch(() => { if (active) setError("Saved Memory drafts could not be checked on this device."); });
    return () => { active = false; };
  }, [owner, design, selected]);

  async function begin(timing: "design" | "deferred") {
    if (gate.current) return;
    const designId = ensureDesign();
    if (!designId) {
      setError("The ring draft couldn’t be saved. Keep Studio open and try again.");
      return;
    }
    gate.current = true;
    setBusy(true);
    setError(undefined);
    action.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    try {
      const scope = { owner, design: designId };
      const existing = await readStudioMemory(scope);
      const record = timing === "deferred"
        ? await saveStudioMemory(scope, { ...existing?.value, timing, visible: existing?.value.visible ?? {} }, existing?.revision)
        : existing;
      setEntry({ design: designId, record });
      if (timing === "design") setOpen(true);
    } catch {
      setError("This device couldn’t open or save your Memory draft. Try again.");
    } finally {
      gate.current = false;
      setBusy(false);
    }
  }
  const designed = current?.value.letter;
  const deferred = current?.value.timing === "deferred";
  return <div className={styles.section}>
    <div className={styles.invitation} data-visible={selected} inert={!selected}>
      <div>
        {deferred || designed ? <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 text-sm">
          <p role="status">{deferred ? "Included · Design after checkout" : "Memory draft saved on this device"}</p>
          <button ref={designButton} type="button" className="min-h-11 font-semibold underline underline-offset-4" disabled={busy}
            onClick={() => { void begin("design"); }}>{designed && !deferred ? "Continue designing" : "Design now"}</button>
        </div> : <div className="grid gap-1 pt-3">
          <p className="mb-1 text-sm font-semibold">{previewOnly ? "Design a keepsake preview" : "When would you like to design your memory?"}</p>
          <button ref={designButton} type="button" className={styles.timingRow} data-primary disabled={busy} onClick={() => { void begin("design"); }}>
            <Feather size={18} aria-hidden /><span><strong>Design now</strong><small>Choose a letter, add photos and write your message.</small></span><ArrowUpRight size={15} aria-hidden />
          </button>
          {!previewOnly && <button type="button" className={styles.timingRow} disabled={busy} onClick={() => { void begin("deferred"); }}>
            <Clock3 size={18} aria-hidden /><span><strong>Design after checkout</strong><small>Your memory will be waiting in Order Detail.</small></span>
            <ArrowUpRight size={15} aria-hidden />
          </button>}
        </div>}
        {error && <p role="alert" className="mt-2 text-sm text-customer-error">{error}</p>}
      </div>
    </div>
    {open && entry && <StudioMemoryDialog key={entry.design} scope={{ owner, design: entry.design }} initial={entry.record}
      services={services} onClose={() => setOpen(false)} returnFocus={() => {
        requestAnimationFrame(() => (action.current?.isConnected ? action.current : designButton.current)?.focus({ preventScroll: true }));
      }} onSaved={(record) => {
        setEntry({ design: entry.design, record });
        setOpen(false);
      }} />}
  </div>;
}

function StudioMemoryDialog({ scope, initial, services, returnFocus, onSaved, onClose }: {
  scope: StudioMemoryScope; initial?: StudioMemoryRecord; services: readonly KeepsakeEngraving[]; returnFocus: () => void;
  onSaved: (record: StudioMemoryRecord) => void; onClose: () => void;
}) {
  const { options, refreshTemplates } = useKeepsakeCatalog(true);
  const [letter, setLetter] = useState<StudioMemoryDraft["letter"]>(initial?.value.letter);
  const [choices, setChoices] = useState({ envelope: initial?.value.envelope, visible: initial?.value.visible ?? {} });
  const [candidate, setCandidate] = useState<string>();
  const [omitted, setOmitted] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [leave, setLeave] = useState<LeaveIntent>();
  const editor = useRef<MemoryPosterEditorHandle>(null);
  const afterSave = useRef<LeaveIntent>(undefined);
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
  const gallery = (next?: () => void) => <>
    {(options.state === "error" || options.state === "unavailable") && <Button type="button" size="customer" variant="customer-tertiary"
      onClick={refreshTemplates}>Retry template availability</Button>}
    <KeepsakeGallery items={items} selected={selected?.key} onSelect={(id) => {
      const target = items.find((item) => item.key === id);
      setCandidate(id);
      setOmitted(transferPosterDraft(editor.current?.getDraft() ?? letter?.draft, target?.layout)?.omitted ?? 0);
    }}>
      {omitted > 0 && <p className="text-sm text-customer-muted">This letter leaves out edits for fields or photos it doesn’t have.</p>}
      {selected?.layout && <Button type="button" size="customer" variant="customer-primary" onClick={() => {
        if (letter?.id === selected.key && letter.version === selected.layout?.version) { next?.(); return; }
        const chosen = selected.layout;
        if (!chosen) return;
        const transfer = transferPosterDraft(editor.current?.getDraft() ?? letter?.draft, chosen);
        const nextChoices = editor.current?.getChoices();
        if (nextChoices) setChoices({ envelope: nextChoices.envelope, visible: nextChoices.visible });
        setLetter({ id: chosen.id, version: chosen.version, draft: transfer?.draft ?? { text: {}, photos: {} } });
        setOmitted(0);
      }}>{selected.previewOnly ? "Use in device draft" : "Personalize this letter"}</Button>}
      {selected?.previewOnly && <p className="text-xs text-customer-muted">Available for this device draft only.</p>}
    </KeepsakeGallery>
  </>;

  return <Dialog open onOpenChange={(shown) => {
    if (shown || busy) return;
    if (uncommitted) setConfirm(true);
    else onClose();
  }}>
    <DialogContent appearance="luminous" className={styles.keepsakeDialog} data-lenis-prevent
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus(); }}>
      <DialogTitle className="font-serif text-2xl">The Keepsake Atelier</DialogTitle>
      <DialogDescription>Studio drafts are saved on this device. You can design a Memory in Order Detail after the initial deposit is confirmed.</DialogDescription>
      {layout && letter ? <MemoryPosterEditor key={`${letter.id}:${letter.version}`} layout={layout}
        templateName={memoryKitNames[layout.id] ?? layout.id} templates={gallery} startEditing
        onDirtyChange={setDirty} onBusyChange={setBusy} editorRef={editor} onDraftRestored={ignoreRestore}
        studio={{ ...choices, draft: letter.draft, services, onSave: async (draft, envelope, visible) => {
          const record = await saveStudioMemory(scope, { timing: "design", letter: { ...letter, draft }, envelope, visible }, initial?.revision);
          onSaved(record);
          afterSave.current?.proceed();
        } }} />
        : <div className={styles.section}>
          <KeepsakeProgress step={0} furthest={0} onStep={() => undefined} />
          <div className={styles.keepsakeHeading}><h2>Begin your keepsake.</h2><p>Choose the letter that feels like your story.</p></div>
          {gallery()}
        </div>}
      <AlertDialog open={confirm} onOpenChange={(shown) => { if (!shown) { setConfirm(false); setLeave(undefined); } }}>
        <AlertDialogContent appearance="customer">
          <AlertDialogTitle>Leave your Memory draft?</AlertDialogTitle>
          <AlertDialogDescription>Save this version on this device, or leave with your previous saved draft.</AlertDialogDescription>
          <div className="flex flex-wrap gap-2">
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <Button type="button" variant="customer-secondary" size="customer" onClick={() => { onClose(); leave?.proceed(); }}>Discard changes</Button>
            <Button type="button" variant="customer-primary" size="customer" disabled={!layout} onClick={() => {
              afterSave.current = leave;
              setConfirm(false);
              setLeave(undefined);
              editor.current?.save();
            }}>Save draft</Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </DialogContent>
  </Dialog>;
}
