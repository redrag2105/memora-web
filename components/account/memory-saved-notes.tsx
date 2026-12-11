"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { MemoryPhotos } from "@/components/account/memory-photos";
import { MemoryMedia } from "@/components/account/memory-media";
import { PinField } from "@/components/account/memory-pin-settings";
import { accountClient, withAccountSessionLock } from "@/lib/account-client";
import { memoryNoteEditInput, memoryNotesSchema } from "@/lib/memory-notes";
import { memoryPin } from "@/lib/memory-pin-reset";

type Notes = { state: "idle" | "loading" } | { state: "error"; message: string; refresh?: boolean } |
  ({ state: "ready" } & z.infer<typeof memoryNotesSchema>);

const errorSchema = z.object({ error: z.string() });
const unavailable = "Saved notes are temporarily unavailable. Please try again.";
const saveUncertain = "We could not confirm that the note was saved. Refresh the saved notes to check before trying again.";
const actionClass = "mt-2 w-fit cursor-pointer text-left font-semibold underline underline-offset-4 focus-visible:outline-2 disabled:cursor-default disabled:opacity-60";
const fieldClass = "w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-ring-primary";

export function MemorySavedNotes({ cardId, hasPin, onRefresh }: { cardId: string; hasPin: boolean; onRefresh: () => void }) {
  const editorId = useId();
  const [view, setView] = useState<Notes>({ state: "idle" });
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<{ message: string; needsRefresh?: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const pinForm = useRef<HTMLFormElement>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);
  const hideNotes = useCallback(() => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    pinForm.current?.reset();
    setView({ state: "idle" });
  }, []);
  useEffect(() => {
    if (!hasPin) return;
    function onVisibility() {
      if (document.visibilityState === "hidden") hideNotes();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", hideNotes);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", hideNotes);
    };
  }, [hasPin, hideNotes]);
  const expiresAt = view.state === "ready" ? view.expiresAt : undefined;
  useEffect(() => {
    if (expiresAt === undefined) return;
    const timeout = window.setTimeout(hideNotes, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [expiresAt, hideNotes]);

  async function loadNotes(pin?: string) {
    if (activeRequest.current || hasPin !== (pin !== undefined)) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setView({ state: "loading" });
    setEditorOpen(false);
    setSaveError(null);
    setSaved(false);
    const query = new URLSearchParams({ card: cardId });
    const path = "/api/account/memory/notes";
    const read = () => fetch(pin === undefined ? `${path}?${query}` : path, {
      credentials: "same-origin", cache: "no-store", redirect: "error", signal,
      ...(pin !== undefined && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardId, pin }) }),
    });
    try {
      let response = await (pin === undefined ? read() : withAccountSessionLock(() => {
        signal.throwIfAborted();
        return read();
      }));
      if (pin === undefined && response.status === 401) {
        const session = await accountClient.recoverSession();
        signal.throwIfAborted();
        if (session.state === "signed-in") response = await read();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        const error = errorSchema.safeParse(payload);
        setView({ state: "error", message: error.success ? error.data.error : unavailable,
          refresh: [401, 404, 409].includes(response.status) });
        return;
      }
      const result = memoryNotesSchema.parse(payload);
      if (result.cardId !== cardId || (hasPin && (!result.expiresAt || result.expiresAt <= Date.now()))) throw new Error("Unexpected card notes");
      setView({ ...result, state: "ready" });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const pin = memoryPin.safeParse(new FormData(form).get("currentPin"));
    if (!pin.success) {
      setView({ state: "error", message: "Enter a PIN of 4 to 6 digits." });
      return;
    }
    form.reset();
    void loadNotes(pin.data);
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activeRequest.current || hasPin || view.state !== "ready" || !view.edit || saveError?.needsRefresh) return;
    const form = new FormData(event.currentTarget);
    const input = memoryNoteEditInput.safeParse({ cardId, ...view.edit, title: form.get("title") || undefined, text: form.get("text") });
    if (!input.success) {
      setSaveError({ message: "Enter valid note text and a short title." });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setSaving(true);
    setSaveError(null);
    try {
      const response = await withAccountSessionLock(() => {
        signal.throwIfAborted();
        return fetch("/api/account/memory/notes", {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
          credentials: "same-origin", cache: "no-store", redirect: "error", signal,
        });
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setSaveError({ message: errorSchema.safeParse(payload).data?.error ?? saveUncertain,
          needsRefresh: [401, 404, 409].includes(response.status) || response.status >= 500 });
        return;
      }
      const result = memoryNotesSchema.parse(payload);
      if (result.cardId !== cardId || result.notes.length !== 1 || result.edit?.noteId !== result.notes[0].id) throw new Error(saveUncertain);
      setView({ ...result, state: "ready" });
      setEditorOpen(false);
      setSaved(true);
    } catch {
      if (!signal.aborted) setSaveError({ message: saveUncertain, needsRefresh: true });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      if (!signal.aborted) setSaving(false);
    }
  }

  const editable = !hasPin && view.state === "ready" ? view.edit : undefined;
  const note = view.state === "ready" ? view.notes.find(({ id }) => id === editable?.noteId) : undefined;

  return (
    <section aria-labelledby="memory-notes-heading" className="mt-5 min-w-0 border-t border-ring-primary/12 pt-4 text-sm">
      <h3 id="memory-notes-heading" className="text-base font-semibold">Saved memories</h3>
      {hasPin ? view.state === "ready" ? (
        <button type="button" className={actionClass} onClick={hideNotes}>Hide saved memories</button>
      ) : (
        <form ref={pinForm} method="post" onSubmit={unlock} className="mt-3 max-w-sm">
          <fieldset className="grid gap-2" disabled={view.state === "loading" || (view.state === "error" && view.refresh)}>
            <PinField label="Memory PIN" name="currentPin" />
            <button type="submit" className={actionClass}>Unlock saved memories</button>
          </fieldset>
        </form>
      ) : !editorOpen && (
        <button type="button" disabled={view.state === "loading"} onClick={() => void loadNotes()} className={actionClass}>
          {view.state === "ready" ? "Refresh saved memories" : view.state === "error" ? "Try again" : "View saved memories"}
        </button>
      )}
      <div aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p role="status" className="mt-2">Loading saved memories…</p>}
        {view.state === "error" && <>
          <p role="alert" className="mt-2">{view.message}</p>
          {view.refresh && <button type="button" className={actionClass} onClick={onRefresh}>Refresh card</button>}
        </>}
        {view.state === "ready" && !editorOpen && (view.notes.length > 0 ? (
          <ul className="mt-3 divide-y divide-ring-primary/12">
            {view.notes.map((note) => (
              <li key={note.id} className="min-w-0 space-y-2 py-3 wrap-anywhere">
                {note.title && <h4 className="font-semibold">{note.title}</h4>}
                <p className="whitespace-pre-wrap">{note.text}</p>
              </li>
            ))}
          </ul>
        ) : !view.photos && !view.media?.length && <p role="status" className="mt-2">This card has no viewable content.</p>)}
        {view.state === "ready" && !editorOpen && view.photos && view.expiresAt && (
          <MemoryPhotos key={view.photos.view} gallery={view.photos} expiresAt={view.expiresAt} cardId={cardId}
            onAccessChanged={() => {
              hideNotes();
              setView({ state: "error", message: "The card or your access changed. Open it again to check for updates." });
            }} />
        )}
        {view.state === "ready" && !editorOpen && Boolean(view.media?.length) && view.expiresAt && (
          <MemoryMedia key={`${cardId}:${view.expiresAt}`} items={view.media ?? []} expiresAt={view.expiresAt} cardId={cardId} />
        )}
      </div>
      {saved && !editorOpen && <p role="status" className="mt-2">Note saved.</p>}
      {saveError?.needsRefresh && !editorOpen && <p role="alert" className="mt-2 text-red-800">{saveError.message}</p>}
      {editable && !editorOpen && !saveError?.needsRefresh && <button type="button" className={`${actionClass} block`} onClick={() => {
        setSaved(false);
        setSaveError(null);
        setEditorOpen(true);
      }}>{note ? "Edit note" : "Write a note"}</button>}
      {editable && editorOpen && <form method="post" className="mt-3 grid max-w-lg gap-3" onSubmit={saveNote} aria-busy={saving}>
        <fieldset disabled={saving} className="grid gap-3">
          <div className="grid gap-1.5">
            <label className="font-medium" htmlFor={`${editorId}-title`}>Title (optional)</label>
            <input className={fieldClass} id={`${editorId}-title`} name="title" maxLength={400} defaultValue={note?.title} />
          </div>
          <div className="grid gap-1.5">
            <label className="font-medium" htmlFor={`${editorId}-text`}>Note</label>
            <textarea className={fieldClass} id={`${editorId}-text`} name="text" rows={5} maxLength={32_000} defaultValue={note?.text} required />
          </div>
          <div className="flex flex-wrap gap-4">
            <button type="submit" className={actionClass} disabled={saveError?.needsRefresh}>{saving ? "Saving…" : "Save note"}</button>
            <button type="button" className={actionClass} onClick={() => setEditorOpen(false)}>Cancel</button>
          </div>
        </fieldset>
        {saveError && <p role="alert" className="text-red-800">{saveError.message}</p>}
        {saveError?.needsRefresh && <button type="button" className={actionClass} onClick={() => void loadNotes()}>Refresh saved notes</button>}
      </form>}
    </section>
  );
}
