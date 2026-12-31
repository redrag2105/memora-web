"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { issuedPreviewLink, revokedDesignCode, sharedRingPreviewPath } from "@/lib/design-code-actions";

const shortButton = buttonVariants({ variant: "customer-secondary", size: "customer" });
const gatewayError = z.object({ error: z.string().min(1).max(250) });
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function usePreviewLink({ scope, draftId, disabled = false }: {
  scope: "account" | "guest"; draftId: string; disabled?: boolean;
}) {
  const label = "preview link";
  const requestRef = useRef<AbortController | null>(null);
  const [issued, setIssued] = useState<z.infer<typeof issuedPreviewLink> | null>(null);
  const [pending, setPending] = useState<"issue" | "revoke" | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
  useEffect(() => () => requestRef.current?.abort(), []);

  useEffect(() => {
    if (!issued) return;
    const expiry = window.setTimeout(() => {
      setIssued(null);
      setFeedback({ message: `This ${label} has expired.` });
    }, Math.max(0, Date.parse(issued.expiresAt) - Date.now()));
    return () => window.clearTimeout(expiry);
  }, [issued, label]);

  async function changeCode(action: "issue" | "revoke") {
    if (disabled || requestRef.current || (action === "revoke" && !issued)) return false;
    const controller = new AbortController();
    requestRef.current = controller;
    setPending(action);
    setFeedback(null);
    const revoke = action === "revoke";
    const unavailable = revoke ? `We could not confirm that the ${label} was revoked.` : `We could not confirm creation of the ${label}.`;
    try {
      const response = await fetch(`/api/${scope}/cart/preview-link`, {
        method: revoke ? "DELETE" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(revoke ? { draftId, linkId: issued?.linkId } : { draftId }),
        credentials: "same-origin", cache: "no-store", redirect: "error", signal: controller.signal,
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setFeedback({ error: true, message: gatewayError.safeParse(payload).data?.error ?? unavailable });
        return false;
      } else if (revoke) {
        revokedDesignCode.parse(payload);
        setIssued(null);
        setFeedback({ message: `This ${label} is no longer active.` });
      } else {
        setIssued(issuedPreviewLink.parse(payload));
        setFeedback({ message: "Preview link created." });
      }
      return true;
    } catch {
      if (!controller.signal.aborted) setFeedback({ error: true, message: unavailable });
      return false;
    } finally {
      requestRef.current = null;
      if (!controller.signal.aborted) setPending(null);
    }
  }

  async function copyCode() {
    if (!issued) return;
    try {
      const value = new URL(sharedRingPreviewPath(issued.code), window.location.origin).href;
      await navigator.clipboard.writeText(value);
      setFeedback({ message: "Preview link copied." });
    } catch {
      setFeedback({ error: true, message: "Clipboard access is unavailable. Open the preview and copy its address." });
    }
  }

  return { label, disabled, issued, pending, feedback, changeCode, copyCode };
}

export function PreviewLinkActions({ action }: { action: ReturnType<typeof usePreviewLink> }) {
  const { label, disabled, issued, pending, feedback, changeCode, copyCode } = action;
  const [confirming, setConfirming] = useState(false);
  const issueButton = useRef<HTMLButtonElement>(null);
  const revokeButton = useRef<HTMLButtonElement>(null);
  const revokeLabel = "Revoke link";
  return (
    <div className="min-w-0">
      {issued ? <div className="space-y-3 rounded-2xl border border-ring-primary/15 bg-ring-background/40 p-3 sm:p-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold">Read-only preview link</p>
          <a href={sharedRingPreviewPath(issued.code)} target="_blank" rel="noreferrer noopener"
            className="inline-block text-sm font-semibold underline underline-offset-4">Open preview in a new tab</a>
          <p className="text-sm text-ring-primary/75">Expires <time dateTime={issued.expiresAt}>{dateFormat.format(new Date(issued.expiresAt))}</time> (Vietnam time).</p>
          <p className="text-sm text-ring-primary/75">Anyone with the link can see the saved preview. You can revoke it from this cart view.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={shortButton} disabled={disabled || pending !== null} onClick={() => void copyCode()}>Copy link</button>
          <button ref={revokeButton} type="button" className={shortButton} disabled={disabled || pending !== null}
            aria-haspopup="dialog" onClick={() => setConfirming(true)}>{revokeLabel}</button>
        </div>
      </div> : <button ref={issueButton} type="button" className={shortButton} disabled={disabled || pending !== null} onClick={() => void changeCode("issue")}>
        {pending === "issue" ? "Creating…" : "Create view-only link"}
      </button>}
      <StandardConfirmation open={confirming} onOpenChange={setConfirming} destructive
        title={`Revoke this ${label}?`}
        description={"Anyone who has the link will lose access on their next visit."}
        cancelLabel={issued ? "Keep link" : "Close"} confirmLabel={revokeLabel}
        disabled={disabled || !issued} onConfirm={() => changeCode("revoke")}
        failureMessage={feedback?.error ? feedback.message : `We could not confirm that the ${label} was revoked.`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (revokeButton.current ?? issueButton.current)?.focus({ preventScroll: true });
        }}>
        {!issued && feedback && <p role="status">{feedback.message}</p>}
      </StandardConfirmation>
      {!issued && <p className="mt-1.5 max-w-60 text-xs leading-snug text-shop-muted">
        Send someone a link to view this ring’s design.
      </p>}
      {feedback && !confirming && <p className={`mt-2 text-sm ${feedback.error ? "text-customer-error" : "text-customer-muted"}`}
        role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
    </div>
  );
}
