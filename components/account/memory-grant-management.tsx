"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountPrimaryButton } from "@/components/account/account-form";
import { accountClient, withAccountSessionLock } from "@/lib/account-client";
import {
  canRevokeMemoryGrant, memoryGrantReviewSchema, memoryGrantsSchema, type AccountMemoryGrants, type MemoryGrantReview,
} from "@/lib/memory-grants";

type Entry = AccountMemoryGrants["grants"][number];
type Operation = { kind: "list" } | { kind: "review"; grantId: string } | { kind: "revoke"; review: MemoryGrantReview };
const url = "/api/account/memory/grants";
const labels = { ACTIVE: "Active", PENDING: "Invitation pending", REVOKED: "Revoked", EXPIRED: "Expired" };
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const action = "w-fit max-w-full cursor-pointer text-left text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 disabled:cursor-default disabled:opacity-60";
const unavailable = "Access grants are temporarily unavailable. Try again.";
const uncertain = "We could not confirm the change. Refresh access grants to check the current status.";
const apiError = z.object({ error: z.string() });

function GrantTime({ value }: { value: string }) {
  return <time dateTime={value}>{date.format(new Date(value))}</time>;
}

export function MemoryGrantManagement({ cardId }: { cardId: string }) {
  const [grants, setGrants] = useState<Entry[]>();
  const [selected, setSelected] = useState<MemoryGrantReview>();
  const [busy, setBusy] = useState<Operation["kind"]>();
  const [feedback, setFeedback] = useState<{ kind: "status" | "alert"; message: string }>();
  const request = useRef<AbortController | null>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  const statusPanel = useRef<HTMLParagraphElement>(null);
  const selectedButton = useRef<HTMLButtonElement>(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (selected) confirmation.current?.focus(); }, [selected]);
  useEffect(() => { if (feedback?.kind === "status") statusPanel.current?.focus(); }, [feedback]);

  async function update(operation: Operation) {
    if (request.current) return;
    const revoking = operation.kind === "revoke";
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setBusy(operation.kind);
    setFeedback(undefined);
    if (!revoking) setSelected(undefined);
    try {
      const options = { credentials: "same-origin", cache: "no-store", redirect: "error", signal } as const;
      const query = new URLSearchParams({ card: cardId });
      if (operation.kind === "review") query.set("grant", operation.grantId);
      const get = () => fetch(`${url}?${query}`, options);
      let response = revoking
        ? await withAccountSessionLock(() => {
            signal.throwIfAborted();
            return fetch(url, {
              ...options, method: "DELETE", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...operation.review, confirmed: true }),
            });
          })
        : await get();
      if (!revoking && response.status === 401) {
        const session = await accountClient.session();
        signal.throwIfAborted();
        if (session.state === "signed-in") response = await get();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        const failure = apiError.safeParse(payload);
        setFeedback({ kind: "alert", message: failure.success ? failure.data.error : revoking ? uncertain : unavailable });
        setGrants(undefined);
        setSelected(undefined);
        return;
      }
      if (operation.kind === "review") {
        const review = memoryGrantReviewSchema.parse(payload);
        if (review.cardId !== cardId || review.grantId !== operation.grantId) throw new Error("Unexpected access grant");
        setSelected(review);
        return;
      }
      const list = memoryGrantsSchema.parse(payload);
      if (list.cardId !== cardId || (revoking && !list.grants.some(({ id, status }) => id === operation.review.grantId && status === "REVOKED"))) {
        throw new Error("Unexpected access list");
      }
      setGrants(list.grants);
      setSelected(undefined);
      if (revoking) setFeedback({ kind: "status", message: "Access revoked." });
    } catch {
      if (signal.aborted) return;
      setGrants(undefined);
      setSelected(undefined);
      setFeedback({ kind: "alert", message: revoking ? uncertain : unavailable });
    } finally {
      request.current = null;
      if (!signal.aborted) setBusy(undefined);
    }
  }

  function revoke(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected) void update({ kind: "revoke", review: selected });
  }

  return (
    <section aria-labelledby="memory-access-heading" className="mt-5 min-w-0 border-t border-ring-primary/12 pt-4 text-sm">
      <h3 id="memory-access-heading" className="text-base font-semibold">Access grants</h3>
      <button type="button" className={`${action} mt-2`} disabled={!!busy} onClick={() => void update({ kind: "list" })}>
        {busy === "list" ? "Loading access grants…" : grants || feedback ? "Refresh access grants" : "View access grants"}
      </button>
      {busy === "review" && <p className="mt-2" role="status">Checking access grant…</p>}
      {feedback && <p className="mt-2" role={feedback.kind} ref={statusPanel} tabIndex={-1}>{feedback.message}</p>}
      {grants && grants.length === 0 && <p className="mt-2">No access grants have been issued for this card.</p>}
      {!!grants?.length && (
        <ul className="mt-3 divide-y divide-ring-primary/12">
          {grants.map((grant) => (
            <li key={grant.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <p className="min-w-0 break-all font-semibold">{grant.maskedEmail}</p>
                <p className="font-medium">{labels[grant.status]}</p>
              </div>
              <p className="mt-1">Created <GrantTime value={grant.createdAt} /></p>
              {grant.status === "PENDING" && grant.inviteExpiresAt && (
                <p className="mt-1">Invitation expires <GrantTime value={grant.inviteExpiresAt} /></p>
              )}
              {grant.lastAccessedAt && <p className="mt-1">Last accessed <GrantTime value={grant.lastAccessedAt} /></p>}
              {canRevokeMemoryGrant(grant.status) && (
                <button type="button" className={`${action} mt-2`} aria-expanded={selected?.grantId === grant.id} disabled={!!busy}
                  aria-label={`Review revocation for ${grant.maskedEmail}, created ${date.format(new Date(grant.createdAt))}`}
                  onClick={(event) => {
                    selectedButton.current = event.currentTarget;
                    void update({ kind: "review", grantId: grant.id });
                  }}>
                  Review revocation
                </button>
              )}
              {selected?.grantId === grant.id && (
                <form className="mt-3 grid min-w-0 gap-3 rounded-xl border border-ring-primary/15 p-3" onSubmit={revoke} aria-busy={busy === "revoke"}>
                  <p ref={confirmation} tabIndex={-1} className="min-w-0 wrap-anywhere">
                    Revoke access for <strong>{selected.recipientEmail}</strong>?
                  </p>
                  <p>Revoking this grant blocks future access through it. Media links already issued may work until they expire.</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="submit" className={accountPrimaryButton} disabled={!!busy}>
                      {busy === "revoke" ? "Revoking…" : "Revoke access"}
                    </button>
                    <button type="button" className={action} disabled={!!busy} onClick={() => {
                      setSelected(undefined);
                      setFeedback(undefined);
                      selectedButton.current?.focus();
                    }}>Cancel</button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
