"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { customerUi } from "@/lib/ui/memora-tw";
import { withAccountSessionLock } from "@/lib/account-client";
import { claimPhotoLimit, claimPhotoMaxBytes, claimPhotoStaged, claimPhotoTypes } from "@/lib/account-claim-photos";
import { canAddClaimEvidence, claimEvidenceNote, claimEvidenceReceipt, claimWorkspacePath, type AccountClaimView, type ClaimAudience, type ClaimStatus } from "@/lib/account-claims";

type ClaimDetail = AccountClaimView["detail"];
type Attempt = { requestId: string; evidenceNote?: string; tickets: string[] };
type EvidenceRow = { evidenceId: string; createdAt: string; evidenceNote?: string; count?: number };
const errorResponse = z.object({ error: z.string() });
const unavailable = "We could not confirm whether the evidence was saved. Try again with the same evidence.";
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function AccountClaimEvidence({ detail, page, listStatus, refresh, className, audience }: {
  detail: ClaimDetail;
  page: number;
  listStatus?: ClaimStatus;
  refresh: () => void;
  className: string;
  audience: ClaimAudience;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "status" | "alert"; text: string }>();
  const [savedEvidence, setSavedEvidence] = useState<EvidenceRow[]>([]);
  const attempt = useRef<Attempt | null>(null);
  const active = useRef<AbortController | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const added = new Map<string, EvidenceRow>(savedEvidence.map((item) => [item.evidenceId, item]));
  for (const item of [...detail.evidence, ...(detail.photoEvidence ?? [])]) {
    added.set(item.evidenceId, { ...added.get(item.evidenceId), ...item });
  }

  useEffect(() => () => active.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current || writesBlocked) return;
    const parsed = claimEvidenceNote.safeParse(note);
    if ((!parsed.success && note.trim()) || (!parsed.success && !files.length)) {
      setFeedback({ kind: "alert", text: "Enter a note of up to 1,000 characters or choose photos." });
      return;
    }
    const sent = attempt.current ?? { requestId: crypto.randomUUID(), evidenceNote: parsed.data, tickets: [] };
    attempt.current = sent;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setFeedback(undefined);
    setPending(true);
    try {
      const response = await withAccountSessionLock(async () => {
        signal.throwIfAborted();
        const common = { method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal } as const;
        const target = { claimId: detail.summary.claimId, page, listStatus };
        if (files.length) {
          const query = new URLSearchParams({ claim: target.claimId, page: String(page), photo: "upload" });
          if (listStatus) query.set("status", listStatus);
          for (const file of files.slice(sent.tickets.length)) {
            const uploaded = await fetch(`${claimWorkspacePath(audience)}?${query}`, { ...common, headers: { "Content-Type": file.type }, body: file });
            if (uploaded.status !== 201) return uploaded;
            sent.tickets.push(claimPhotoStaged.parse(await uploaded.json()).ticket);
          }
        }
        const evidence = { requestId: sent.requestId, evidenceNote: sent.evidenceNote };
        return fetch(claimWorkspacePath(audience), {
          ...common,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...target, ...evidence, ...(files.length && { action: "attachPhotos", tickets: sent.tickets }) }),
        });
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        const rejected = errorResponse.safeParse(payload);
        setUncertain(response.status >= 500);
        setFeedback({ kind: "alert", text: rejected.success ? rejected.data.error : unavailable });
        if (response.status === 409) {
          attempt.current = null;
          refresh();
        }
        return;
      }
      const receipt = claimEvidenceReceipt.parse(payload);
      if (response.status !== 201 || receipt.evidenceId !== sent.requestId) throw new Error(unavailable);
      attempt.current = null;
      setSavedEvidence((current) => [...current, { ...receipt, evidenceNote: sent.evidenceNote, count: files.length }]);
      setNote("");
      setFiles([]);
      if (photoInput.current) photoInput.current.value = "";
      setUncertain(false);
      setFeedback({ kind: "status", text: files.length ? "Your photos were attached." : "Your note was added." });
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

  function chooseFiles(input: HTMLInputElement) {
    const selected = Array.from(input.files ?? []);
    attempt.current = null;
    if (selected.length > claimPhotoLimit || selected.some((file) => !claimPhotoTypes.safeParse(file.type).success ||
        file.size < 1 || file.size > claimPhotoMaxBytes)) {
      input.value = "";
      setFiles([]);
      setFeedback({ kind: "alert", text: "Choose up to five JPEG, PNG or WebP photos, each up to 10 MB." });
      return;
    }
    setFeedback(undefined);
    setFiles(selected);
  }

  return (
    <section className={className} aria-labelledby="claim-evidence-heading">
      <h3 id="claim-evidence-heading" className="text-lg font-semibold">Evidence</h3>
      {added.size ? (
        <ul className="mt-3 divide-y divide-ring-primary/12">
          {[...added.values()].map(({ evidenceId, evidenceNote, createdAt, count }) => (
            <li key={evidenceId} className="py-2 text-sm">
              {evidenceNote && <p className="wrap-anywhere whitespace-pre-wrap">{evidenceNote}</p>}
              {Boolean(count) && <p>{count} {count === 1 ? "photo attached" : "photos attached"}</p>}
              <time dateTime={createdAt} className="mt-1 block text-ring-primary/75">{dateFormat.format(new Date(createdAt))}</time>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm">There is no evidence yet.</p>}
      {feedback && <p className="mt-3 text-sm" role={feedback.kind}>{feedback.text}</p>}
      {(canAddClaimEvidence(detail.summary.status) || uncertain) && (
        <form method="post" onSubmit={submit} className="mt-4 grid gap-3" aria-busy={pending}>
          <label className={customerUi.label}>
            Evidence note
            <Textarea appearance="customer"
              name="evidenceNote" aria-describedby="claim-evidence-help" maxLength={1000} readOnly={pending || uncertain}
              value={note} onChange={(event) => { attempt.current = null; setNote(event.target.value); }} />
          </label>
          <p id="claim-evidence-help" className="text-sm text-ring-primary/75">Up to 1,000 characters.</p>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">
            Photos
            <input ref={photoInput} type="file" multiple accept={claimPhotoTypes.options.join(",")} aria-describedby="claim-photo-help"
              className="w-full min-w-0 text-sm" disabled={pending || uncertain} onChange={(event) => chooseFiles(event.currentTarget)} />
          </label>
          <p id="claim-photo-help" className="text-sm text-ring-primary/75">Up to five JPEG, PNG or WebP photos, 10 MB each.</p>
          <Button type="submit" variant="customer-primary" size="customer" className="justify-self-start"
            disabled={writesBlocked} pending={pending} pendingLabel="Saving evidence…">
            {uncertain ? "Try saving again" : "Add evidence"}
          </Button>
        </form>
      )}
    </section>
  );
}
