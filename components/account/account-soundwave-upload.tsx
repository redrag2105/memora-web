"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { SoundWaveSourceInput } from "@/components/orders/soundwave-source-input";
import { accountClient } from "@/lib/account-client";
import {
  getSoundwaveContentType, soundwaveOfferSchema, type soundwaveUploadOrigin, soundwaveUploadReceipt,
  soundwaveUploadErrorCode, type SoundwaveUploadErrorCode, type SoundwaveUploadScope,
} from "@/lib/account-soundwave";

type PendingUpload = {
  file: Blob;
  offer: ReturnType<typeof soundwaveOfferSchema.parse>;
  stored: boolean;
};
const button = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit" });

class UploadRequestFailure extends Error {
  readonly status: number;
  readonly code?: SoundwaveUploadErrorCode;
  constructor(status: number, message: string, code?: SoundwaveUploadErrorCode) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function submit(body: object, signal: AbortSignal): Promise<unknown> {
  const request = () => fetch("/api/account/orders/soundwave", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    cache: "no-store", credentials: "same-origin", signal,
  });
  let response = await request();
  if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
  const payload: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const value = payload as { error?: unknown; code?: unknown } | null | undefined;
    const code = soundwaveUploadErrorCode.safeParse(value?.code).data;
    throw new UploadRequestFailure(response.status, typeof value?.error === "string" ? value.error : "The upload service is temporarily unavailable.", code);
  }
  return payload;
}

export function AccountSoundwaveUpload({ orderId, scope, refresh, onDirty, onAccepted }: {
  orderId: string; scope: SoundwaveUploadScope; refresh: () => void; onDirty: (value: boolean) => void; onAccepted: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [anchor, sibling] = scope.rings;
  const attempt = useRef<PendingUpload | null>(null);
  const active = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "preparing" | "uploading" | "finishing" | "accepted">("idle");
  const [error, setError] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);

  useEffect(() => () => { active.current?.abort(); attempt.current = null; }, []);

  async function upload(file?: File, durationMs?: number, segmentStartMs?: number, origin?: z.infer<typeof soundwaveUploadOrigin>) {
    if (active.current || writesBlocked) return;
    if (!navigator.locks) {
      setError("Use a browser that supports secure upload coordination.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    let initiated = false;
    setError("");
    setStatus("preparing");
    try {
      await navigator.locks.request(`memora-soundwave-upload-${orderId}`, { ifAvailable: true }, async (lock) => {
        if (!lock) throw new UploadRequestFailure(409, "This order already has an upload running in another tab.");
        signal.throwIfAborted();
        let pending = attempt.current;
        if (!pending && file) {
          const contentType = getSoundwaveContentType(file);
          if (!contentType) throw new UploadRequestFailure(400, "Choose a supported audio file.");
          const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
          const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
          initiated = true;
          const offer = soundwaveOfferSchema.parse(await submit({
            action: "initiate", orderId, ringId: anchor.id, contentType, sizeBytes: file.size, sha256, durationMs, segmentStartMs, origin,
          }, signal));
          pending = { file: file.slice(0, file.size, contentType), offer, stored: false };
          attempt.current = pending;
        }
        if (!pending || pending.offer.expiresAt <= Date.now()) {
          throw new UploadRequestFailure(409, "This upload expired. Refresh the order to check whether a new upload is available.");
        }
        if (!pending.stored) {
          setStatus("uploading");
          const stored = await fetch(pending.offer.url, {
            method: "PUT", body: pending.file, headers: pending.offer.headers, signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)]),
            credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
          }).catch(() => null);
          if (!stored?.ok) throw new UploadRequestFailure(502, "The audio did not reach storage. Retry this upload before the link expires.");
          pending.stored = true;
        }
        signal.throwIfAborted();
        setStatus("finishing");
        soundwaveUploadReceipt.parse(await submit({ action: "complete", orderId, ticket: pending.offer.ticket }, signal));
        attempt.current = null;
      });
      if (!signal.aborted) { setCanRetry(false); setStatus("accepted"); onDirty(false); onAccepted(); }
    } catch (cause) {
      if (signal.aborted) return;
      const pending = attempt.current;
      const failure = cause instanceof UploadRequestFailure ? cause : null;
      if (pending && failure?.code === "UPLOAD_FILE_MISSING") pending.stored = false;
      const chooseNewFile = failure?.code === "UPLOAD_INVALID";
      const unknownInitiation = initiated && !pending && (!failure || failure.status >= 500);
      const refreshOrder = unknownInitiation || failure?.code === "SOURCE_LOCKED_BY_RING" || Boolean(pending && !chooseNewFile &&
        (pending.offer.expiresAt <= Date.now() || (failure && [400, 401, 409].includes(failure.status))));
      if (chooseNewFile || refreshOrder) attempt.current = null;
      setNeedsRefresh(refreshOrder);
      setCanRetry(Boolean(attempt.current));
      setError(unknownInitiation ? "We couldn’t verify the upload request. Check the order before starting again."
        : failure?.message ?? "The upload could not be completed. Please try again.");
      setStatus("idle");
    } finally {
      active.current = null;
    }
  }

  const pending = status !== "idle" && status !== "accepted";
  return (
    <div className="mt-4">
      {status !== "accepted" && !needsRefresh && (
        <>
          {sibling && <p className="mb-4 text-sm text-customer-muted">Rings {anchor.itemNo} and {sibling.itemNo} share this recording. You’ll choose each engraving separately after processing.</p>}
          <SoundWaveSourceInput pending={pending || canRetry || writesBlocked} onDirty={onDirty}
            onConfirm={({ durationMs, startMs, file, origin }) => void upload(file, durationMs, startMs, origin)} />
        </>
      )}
      {pending && <p role="status" className="mt-3 text-sm">{status === "preparing" ? "Preparing audio…" : status === "uploading" ? "Uploading recording…" : "Confirming upload…"}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
      {status === "accepted" && <p role="status" className="mt-3 text-sm">SoundWave audio uploaded. Processing may take a moment.</p>}
      {(canRetry || status === "accepted" || needsRefresh) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {canRetry && <button type="button" className={button} disabled={pending || writesBlocked} onClick={() => void upload()}>
            {attempt.current?.stored ? "Check upload" : "Retry upload"}
          </button>}
          <button type="button" className={button} disabled={pending} onClick={refresh}>Refresh order</button>
        </div>
      )}
    </div>
  );
}
