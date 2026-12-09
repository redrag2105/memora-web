"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { ringDraftView } from "@/lib/account-ring-draft";

const endpoint = "/api/account/orders/ring-draft";
const failure = z.object({ error: z.string().max(300) });
const saved = z.object({ state: z.literal("saved") });
const noResponse = "The ring draft could not be loaded. Try again.";
type Draft = z.infer<typeof ringDraftView>;

export function AccountRingDraft({ order, ring, version, revision, buttonClass, onSaved, onDirtyChange }: {
  order: string; ring: string; version: string; revision: string; buttonClass: string; onSaved: () => void; onDirtyChange?: (dirty: boolean) => void;
}) {
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [draft, setDraft] = useState<Draft>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [refreshRequired, setRefreshRequired] = useState(false);
  const revisionChanged = draft && draft.revision !== revision;
  const stale = refreshRequired || revisionChanged;
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (draft) heading.current?.focus(); }, [draft]);

  async function run(body?: { targetSize?: number; memoryEnabled?: boolean }) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    setRefreshRequired(false);
    try {
      const selection = { order, ring, version };
      const response = await fetch(body ? endpoint : `${endpoint}?${new URLSearchParams(selection)}`, {
        method: body ? "PATCH" : "GET", signal: controller.signal, cache: "no-store", redirect: "error",
        ...(body && { headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...selection, revision: draft?.revision, ...body }) }),
      });
      const data: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setError(failure.safeParse(data).data?.error ?? noResponse);
        setRefreshRequired(response.status === 409 || Boolean(body && response.status >= 500));
        if ([401, 403, 404, 410].includes(response.status)) {
          setDraft(undefined);
          onDirtyChange?.(false);
          onSaved();
        }
        return;
      }
      if (body) {
        saved.parse(data);
        setDraft(undefined);
        onDirtyChange?.(false);
        onSaved();
        return;
      }
      const result = ringDraftView.parse(data);
      if (result.version !== version) throw new Error(noResponse);
      setDraft(result);
    } catch {
      if (!controller.signal.aborted) setError(body ? "The save could not be confirmed. Refresh the draft before editing again." : noResponse);
      if (body && !controller.signal.aborted) setRefreshRequired(true);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || stale || request.current) return;
    const form = new FormData(event.currentTarget);
    const targetSize = form.has("size") ? Number(form.get("size")) : undefined;
    const memoryEnabled = form.has("memory");
    const sizeChanged = targetSize !== undefined && targetSize !== draft.targetSize;
    const memoryChanged = memoryEnabled !== draft.memoryEnabled;
    if (!sizeChanged && !memoryChanged) {
      setError("Change the size or Digital Memory before saving.");
      return;
    }
    void run({ ...(sizeChanged && { targetSize }), ...(memoryChanged && { memoryEnabled }) });
  }

  return <div className="mt-4" aria-busy={pending}>
    {draft ? <form className="grid gap-3 border-t border-customer-border/30 py-4" onSubmit={submit} onChange={(event) => {
      const fields = new FormData(event.currentTarget);
      onDirtyChange?.((fields.has("size") && Number(fields.get("size")) !== draft.targetSize) || fields.has("memory") !== draft.memoryEnabled);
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
      <label className="flex items-start gap-2">
        <input name="memory" type="checkbox" defaultChecked={draft.memoryEnabled} disabled={pending || stale} className="mt-1 accent-ring-primary" />
        Include Digital Memory
      </label>
      <div className="flex flex-wrap gap-2">
        {!stale && <button type="submit" className={buttonClass} disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>}
        <button type="button" className={buttonClass} disabled={pending} onClick={() => {
          setDraft(undefined); setError(""); onDirtyChange?.(false);
          if (stale) onSaved();
        }}>
          {stale ? "Refresh ring" : "Cancel"}
        </button>
      </div>
    </form> : <button type="button" className={buttonClass} disabled={pending} onClick={() => stale ? onSaved() : void run()}>
      {pending ? "Loading draft…" : stale ? "Refresh ring" : "Edit ring draft"}
    </button>}
    {error && <p role="alert" className="mt-2 wrap-anywhere text-red-800">{error}</p>}
    {revisionChanged && <p role="alert" className="mt-2 text-sm">This draft changed. Refresh the ring before saving.</p>}
  </div>;
}
