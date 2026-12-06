"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountPrimaryButton } from "@/components/account/account-form";
import { withAccountSessionLock } from "@/lib/account-client";
import { canAddClaimEvidence, claimEvidenceNote, claimEvidenceReceipt, type AccountClaimView, type ClaimStatus } from "@/lib/account-claims";

type ClaimDetail = AccountClaimView["detail"];
type Attempt = { requestId: string; evidenceNote: string };
const errorResponse = z.object({ error: z.string() });
const unavailable = "We could not confirm whether the note was saved. Try again with the same note.";
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function AccountClaimEvidence({ detail, page, listStatus, refresh, className }: {
  detail: ClaimDetail;
  page: number;
  listStatus?: ClaimStatus;
  refresh: () => void;
  className: string;
}) {
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "status" | "alert"; text: string }>();
  const [savedNotes, setSavedNotes] = useState<ClaimDetail["evidence"]>([]);
  const attempt = useRef<Attempt | null>(null);
  const active = useRef<AbortController | null>(null);
  const added = [...detail.evidence, ...savedNotes.filter(({ evidenceId }) =>
    !detail.evidence.some((record) => record.evidenceId === evidenceId),
  )];

  useEffect(() => () => active.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current) return;
    const parsed = claimEvidenceNote.safeParse(note);
    if (!parsed.success) {
      setFeedback({ kind: "alert", text: "Enter a note of up to 1,000 characters." });
      return;
    }
    const sent = attempt.current?.evidenceNote === parsed.data ? attempt.current
      : { requestId: crypto.randomUUID(), evidenceNote: parsed.data };
    attempt.current = sent;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setFeedback(undefined);
    setPending(true);
    try {
      const response = await withAccountSessionLock(() => {
        signal.throwIfAborted();
        return fetch("/api/account/claims", {
          method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ claimId: detail.summary.claimId, page, listStatus, ...sent }),
        });
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        const rejected = errorResponse.safeParse(payload);
        setUncertain(response.status >= 500);
        setFeedback({ kind: "alert", text: rejected.success ? rejected.data.error : unavailable });
        if (response.status === 409) refresh();
        return;
      }
      const receipt = claimEvidenceReceipt.parse(payload);
      if (response.status !== 201 || receipt.evidenceId !== sent.requestId) throw new Error(unavailable);
      attempt.current = null;
      setSavedNotes((current) => [...current, { ...receipt, evidenceNote: sent.evidenceNote }]);
      setNote("");
      setUncertain(false);
      setFeedback({ kind: "status", text: "Your note was added." });
      refresh();
    } catch {
      if (signal.aborted) return;
      setUncertain(true);
      setFeedback({ kind: "alert", text: unavailable });
    } finally {
      active.current = null;
      if (!signal.aborted) setPending(false);
    }
  }

  return (
    <section className={className} aria-labelledby="claim-evidence-heading">
      <h3 id="claim-evidence-heading" className="text-lg font-semibold">Evidence notes</h3>
      {added.length ? (
        <ul className="mt-3 divide-y divide-ring-primary/12">
          {added.map(({ evidenceId, evidenceNote, createdAt }) => (
            <li key={evidenceId} className="py-2 text-sm">
              <p className="wrap-anywhere whitespace-pre-wrap">{evidenceNote}</p>
              <time dateTime={createdAt} className="mt-1 block text-ring-primary/75">{dateFormat.format(new Date(createdAt))}</time>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm">There are no evidence notes yet.</p>}
      {feedback && <p className="mt-3 text-sm" role={feedback.kind}>{feedback.text}</p>}
      {(canAddClaimEvidence(detail.summary.status) || uncertain) && (
        <form method="post" onSubmit={submit} className="mt-4 grid gap-3" aria-busy={pending}>
          <label className="grid gap-1.5 text-sm font-medium">
            Evidence note
            <textarea className="min-h-24 min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3.5 py-3 text-base focus:border-ring-primary focus:outline-none focus:ring-1 focus:ring-ring-primary"
              name="evidenceNote" aria-describedby="claim-evidence-help" maxLength={1000} required readOnly={pending || uncertain}
              value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <p id="claim-evidence-help" className="text-sm text-ring-primary/75">Up to 1,000 characters.</p>
          <button type="submit" className={`${accountPrimaryButton} justify-self-start`} disabled={pending}>
            {pending ? "Saving note…" : uncertain ? "Try saving again" : "Add evidence note"}
          </button>
        </form>
      )}
    </section>
  );
}
