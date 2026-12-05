"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { memoryNotesSchema, type MemoryNote } from "@/lib/memory-notes";

type Notes = { state: "idle" | "loading" } | { state: "error"; message: string } | { state: "ready"; notes: MemoryNote[] };

const errorSchema = z.object({ error: z.string() });
const unavailable = "Saved notes are temporarily unavailable. Please try again.";

export function MemorySavedNotes({ cardId }: { cardId: string }) {
  const [view, setView] = useState<Notes>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function loadNotes() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setView({ state: "loading" });
    const query = new URLSearchParams({ card: cardId });
    const read = () => fetch(`/api/account/memory/notes?${query}`, {
      credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    });
    try {
      let response = await read();
      if (response.status === 401) {
        const session = await accountClient.session();
        signal.throwIfAborted();
        if (session.state === "signed-in") response = await read();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        const error = errorSchema.safeParse(payload);
        setView({ state: "error", message: error.success ? error.data.error : unavailable });
        return;
      }
      const result = memoryNotesSchema.parse(payload);
      if (result.cardId !== cardId) throw new Error("Unexpected card notes");
      setView({ state: "ready", notes: result.notes });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      activeRequest.current = null;
    }
  }

  return (
    <section aria-labelledby="memory-notes-heading" className="mt-5 min-w-0 border-t border-ring-primary/12 pt-4 text-sm">
      <h3 id="memory-notes-heading" className="text-base font-semibold">Saved notes</h3>
      <button type="button" disabled={view.state === "loading"} onClick={() => void loadNotes()}
        className="mt-2 cursor-pointer text-left font-semibold underline underline-offset-4 focus-visible:outline-2 disabled:cursor-default disabled:opacity-60">
        {view.state === "ready" ? "Refresh notes" : view.state === "error" ? "Try again" : "View saved notes"}
      </button>
      <div aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p role="status" className="mt-2">Loading saved notes…</p>}
        {view.state === "error" && <p role="alert" className="mt-2">{view.message}</p>}
        {view.state === "ready" && (view.notes.length > 0 ? (
          <ul className="mt-3 divide-y divide-ring-primary/12">
            {view.notes.map((note) => (
              <li key={note.id} className="min-w-0 space-y-2 py-3 wrap-anywhere">
                {note.title && <h4 className="font-semibold">{note.title}</h4>}
                <p className="whitespace-pre-wrap">{note.text}</p>
              </li>
            ))}
          </ul>
        ) : <p role="status" className="mt-2">This card has no saved notes.</p>)}
      </div>
    </section>
  );
}
