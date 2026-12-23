"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { issuedDesignCode, issuedPreviewLink, revokedDesignCode, sharedRingPreviewPath, type DraftSharePurpose } from "@/lib/design-code-actions";

const shortButton = buttonVariants({ variant: "customer-secondary", size: "customer" });
const gatewayError = z.object({ error: z.string().min(1).max(250) });
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function useDesignCodeAction({ scope, draftId, disabled = false, purpose = "DESIGN_CODE" }: {
  scope: "account" | "guest"; draftId: string; disabled?: boolean; purpose?: DraftSharePurpose;
}) {
  const preview = purpose === "PREVIEW_LINK";
  const label = preview ? "preview link" : "Design Code";
  const endpoint = preview ? "preview-link" : "design-code/manage";
  const requestRef = useRef<AbortController | null>(null);
  const [issued, setIssued] = useState<z.infer<typeof issuedDesignCode> | null>(null);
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
      const response = await fetch(`/api/${scope}/cart/${endpoint}`, {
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
        setIssued((preview ? issuedPreviewLink : issuedDesignCode).parse(payload));
        setFeedback({ message: preview ? "Preview link created." : "Design Code created." });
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
      const value = preview ? new URL(sharedRingPreviewPath(issued.code), window.location.origin).href : issued.code;
      await navigator.clipboard.writeText(value);
      setFeedback({ message: preview ? "Preview link copied." : "Design Code copied." });
    } catch {
      setFeedback({ error: true, message: preview ? "Clipboard access is unavailable. Open the preview and copy its address."
        : "Clipboard access is unavailable. Select and copy the code above." });
    }
  }

  return { preview, label, disabled, issued, pending, feedback, changeCode, copyCode };
}

export function DesignCodeActions({ action }: { action: ReturnType<typeof useDesignCodeAction> }) {
  const { preview, label, disabled, issued, pending, feedback, changeCode, copyCode } = action;
  const [confirming, setConfirming] = useState(false);
  const issueButton = useRef<HTMLButtonElement>(null);
  const revokeButton = useRef<HTMLButtonElement>(null);
  const revokeLabel = preview ? "Revoke link" : "Revoke code";
  return (
    <div className="min-w-0">
      {issued ? <div className="space-y-3 rounded-2xl border border-ring-primary/15 bg-ring-background/40 p-3 sm:p-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold">{preview ? "Read-only preview link" : "One-time Design Code"}</p>
          {preview ? <a href={sharedRingPreviewPath(issued.code)} target="_blank" rel="noreferrer noopener"
            className="inline-block text-sm font-semibold underline underline-offset-4">Open preview in a new tab</a>
            : <p className="select-all wrap-anywhere font-mono text-sm" translate="no">{issued.code}</p>}
          <p className="text-sm text-ring-primary/75">Expires <time dateTime={issued.expiresAt}>{dateFormat.format(new Date(issued.expiresAt))}</time> (Vietnam time).</p>
          <p className="text-sm text-ring-primary/75">{preview ? "Anyone with the link can see the saved preview. You can revoke it from this cart view."
            : "Copy the code before leaving. You can revoke this code while this cart view stays open."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={shortButton} disabled={disabled || pending !== null} onClick={() => void copyCode()}>{preview ? "Copy link" : "Copy code"}</button>
          <button ref={revokeButton} type="button" className={shortButton} disabled={disabled || pending !== null}
            aria-haspopup="dialog" onClick={() => setConfirming(true)}>{revokeLabel}</button>
        </div>
      </div> : <button ref={issueButton} type="button" className={shortButton} disabled={disabled || pending !== null} onClick={() => void changeCode("issue")}>
        {pending === "issue" ? "Creating…" : preview ? "Create view-only link" : "Create design code"}
      </button>}
      <StandardConfirmation open={confirming} onOpenChange={setConfirming} destructive
        title={`Revoke this ${label}?`}
        description={preview ? "Anyone who has the link will lose access on their next visit."
          : "Anyone who has the code will lose the ability to use it for a new copy."}
        cancelLabel={issued ? (preview ? "Keep link" : "Keep code") : "Close"} confirmLabel={revokeLabel}
        disabled={disabled || !issued} onConfirm={() => changeCode("revoke")}
        failureMessage={feedback?.error ? feedback.message : `We could not confirm that the ${label} was revoked.`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (revokeButton.current ?? issueButton.current)?.focus({ preventScroll: true });
        }}>
        {!issued && feedback && <p role="status">{feedback.message}</p>}
      </StandardConfirmation>
      {!issued && <p className="mt-1.5 max-w-60 text-xs leading-snug text-shop-muted">
        {preview ? "Send someone a link to view this ring’s design."
          : "Use the code on another device to add an editable copy to its cart."}
      </p>}
      {feedback && !confirming && <p className={`mt-2 text-sm ${feedback.error ? "text-customer-error" : "text-customer-muted"}`}
        role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
    </div>
  );
}
