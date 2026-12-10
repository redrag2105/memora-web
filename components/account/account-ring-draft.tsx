"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { ringDraftView, type ringDraftPatch } from "@/lib/account-ring-draft";
import { Button } from "@/components/ui/button";
import { actionClass } from "./orders/order-actions";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";

const endpoint = "/api/account/orders/ring-draft";
const failure = z.object({ error: z.string().max(300), code: z.literal("VERSION_CONTENT_CHANGED").optional() });
const saved = z.object({ state: z.literal("saved") });
const noResponse = "The ring draft could not be loaded. Try again.";
type Draft = z.infer<typeof ringDraftView>;

export function AccountRingDraft({ order, ring, version, revision, buttonClass, onSaved, onDirtyChange, onWriting }: {
  order: string; ring: string; version: string; revision: string; buttonClass: string;
  onSaved: () => void | Promise<unknown>; onDirtyChange?: (dirty: boolean) => void;
  onWriting?: (pending: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Draft>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [refreshRequired, setRefreshRequired] = useState(false);
  const [reloadDraft, setReloadDraft] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [leave, setLeave] = useState(false);
  const openedAtRevision = useRef(revision);
  const revisionChanged = draft && openedAtRevision.current !== revision;
  const stale = refreshRequired || revisionChanged;
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (draft) heading.current?.focus(); }, [draft]);

  function updateDirty(changed: boolean) {
    setDirty(changed);
    onDirtyChange?.(changed);
  }

  function closeOrReload() {
    if (reloadDraft || revisionChanged) { void run(); return; }
    setDraft(undefined);
    setError("");
    updateDirty(false);
    if (stale) onSaved();
  }

  async function run(body?: Pick<z.infer<typeof ringDraftPatch>, "targetSize" | "memoryEnabled" | "gemstoneSelections">) {
    if (request.current || (body && writesBlocked)) return;
    const controller = new AbortController();
    request.current = controller;
    if (body) onWriting?.(true);
    setPending(true);
    setError("");
    setReloadDraft(false);
    try {
      const selection = { order, ring, version };
      const response = await fetch(body ? endpoint : `${endpoint}?${new URLSearchParams(selection)}`, {
        method: body ? "PATCH" : "GET", signal: controller.signal, cache: "no-store", redirect: "error",
        ...(body && { headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...selection, revision: draft?.revision, ...body }) }),
      });
      const data: unknown = await response.json().catch(() => undefined);
      controller.signal.throwIfAborted();
      if (!response.ok) {
        const issue = failure.safeParse(data).data;
        setError(issue?.error ?? noResponse);
        setRefreshRequired(response.status === 409 || Boolean(body && response.status >= 500) || Boolean(draft && !body));
        setReloadDraft((response.status === 409 && issue?.code === "VERSION_CONTENT_CHANGED") || Boolean(draft && !body));
        if ([401, 403, 404, 410].includes(response.status)) {
          setDraft(undefined);
          updateDirty(false);
          onSaved();
        }
        return;
      }
      if (body) {
        saved.parse(data);
        setDraft(undefined);
        updateDirty(false);
        await onSaved();
        return;
      }
      const result = ringDraftView.parse(data);
      if (result.version !== version) throw new Error(noResponse);
      openedAtRevision.current = revision;
      setRefreshRequired(false);
      formElement.current?.reset();
      setDraft(result);
      updateDirty(false);
    } catch {
      if (!controller.signal.aborted) setError(body ? "The save could not be confirmed. Refresh the draft before editing again." : noResponse);
      if ((body || draft) && !controller.signal.aborted) {
        setRefreshRequired(true);
        setReloadDraft(true);
      }
    } finally {
      if (body) onWriting?.(false);
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || stale || request.current || writesBlocked) return;
    const form = new FormData(event.currentTarget);
    const targetSize = form.has("size") ? Number(form.get("size")) : undefined;
    const memoryEnabled = form.has("memory");
    const sizeChanged = targetSize !== undefined && targetSize !== draft.targetSize;
    const memoryChanged = memoryEnabled !== draft.memoryEnabled;
    const gemstoneSelections = changedGemstones(form, draft);
    if (!sizeChanged && !memoryChanged && !gemstoneSelections?.length) {
      setError("Choose a change before saving.");
      return;
    }
    void run({ ...(sizeChanged && { targetSize }), ...(memoryChanged && { memoryEnabled }),
      ...(gemstoneSelections?.length && { gemstoneSelections }) });
  }

  return <div className="mt-4" aria-busy={pending}>
    {draft ? <form ref={formElement} key={draft.revision} className="grid gap-3 border-t border-customer-border/30 py-4" onSubmit={submit} onChange={(event) => {
      const fields = new FormData(event.currentTarget);
      updateDirty((fields.has("size") && Number(fields.get("size")) !== draft.targetSize) ||
        fields.has("memory") !== draft.memoryEnabled || changedGemstones(fields, draft).length > 0);
    }}>
      <h4 ref={heading} tabIndex={-1} className="font-semibold">Edit ring draft</h4>
      {draft.sizeRange && <label className="grid w-full max-w-44 gap-1 font-medium">
        Ring size
        <input name="size" type="number" min={draft.sizeRange.min} max={draft.sizeRange.max} step="0.01"
          defaultValue={draft.targetSize} required disabled={pending || stale}
          className="min-h-10 rounded-lg border border-ring-primary/20 bg-white px-3 py-2" />
        <span className="text-xs font-normal text-ring-primary/75">Available size range {draft.sizeRange.min}–{draft.sizeRange.max}</span>
      </label>}
      {!draft.sizeRange && <p>Size editing is unavailable for this ring.</p>}
      {draft.gemstoneSlots?.map((stone) => <label key={stone.slotNumber} className="grid min-w-0 gap-1 font-medium">
        Gemstone · Slot {stone.slotNumber}
        <select name={`gemstone-${stone.slotNumber}`} defaultValue={stone.gemstoneOptionId} disabled={pending || stale}
          className="min-h-10 w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2">
          <option value={stone.gemstoneOptionId}>{stone.optionName}</option>
          {stone.options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>)}
      <label className="flex cursor-pointer items-start gap-2 has-disabled:cursor-default">
        <input name="memory" type="checkbox" defaultChecked={draft.memoryEnabled} disabled={pending || stale} className="mt-1 cursor-pointer accent-ring-primary disabled:cursor-default" />
        Include Digital Memory and WebAR at no extra charge
      </label>
      <div className="flex flex-wrap gap-2">
        {!stale && <Button type="submit" variant="customer-primary" size="customer" disabled={writesBlocked} pending={pending} pendingLabel="Saving…">Save changes</Button>}
        <button type="button" className={actionClass} disabled={pending} onClick={() => {
          if (dirty) setLeave(true);
          else closeOrReload();
        }}>
          {reloadDraft || revisionChanged ? "Reload latest draft" : stale ? "Refresh ring" : "Cancel"}
        </button>
      </div>
    </form> : <button type="button" className={buttonClass} disabled={pending} onClick={() => stale ? onSaved() : void run()}>
      {pending ? "Loading draft…" : stale ? "Refresh ring" : "Edit ring draft"}
    </button>}
    {error && <p role="alert" className="mt-2 wrap-anywhere text-red-800">{error}</p>}
    {revisionChanged && <p role="alert" className="mt-2 text-sm">This draft changed. Refresh the ring before saving.</p>}
    <AlertDialog open={leave} onOpenChange={setLeave}>
      <AlertDialogContent appearance="customer">
        <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
        <AlertDialogDescription>Your saved ring draft will be kept.</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction variant="customer-destructive" onClick={closeOrReload}>Discard changes</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}

function changedGemstones(form: FormData, draft: Draft) {
  return draft.gemstoneSlots?.flatMap(({ slotNumber, gemstoneOptionId }) => {
    const option = form.get(`gemstone-${slotNumber}`);
    return typeof option === "string" && option !== gemstoneOptionId ? [{ slotNumber, gemstoneOptionId: option }] : [];
  }) ?? [];
}
