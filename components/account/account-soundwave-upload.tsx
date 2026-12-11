"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { SoundWaveSourceInput } from "@/components/orders/soundwave-source-input";
import { accountClient } from "@/lib/account-client";
import {
  getSoundwaveContentType, soundwaveOfferSchema, type soundwaveUploadOrigin, soundwaveUploadReceipt,
  soundwaveUploadErrorCode, soundwaveUploadScopeSchema, type SoundwaveUploadErrorCode, type SoundwaveUploadScope,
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
    cache: "no-store", credentials: "same-origin", signal: AbortSignal.any([signal, AbortSignal.timeout(24_000)]),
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

async function readAcceptedUpload(orderId: string, ringId: string, signal: AbortSignal) {
  const query = new URLSearchParams({ order: orderId, ring: ringId });
  const response = await fetch(`/api/account/orders/soundwave?${query}`, {
    credentials: "same-origin", cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
  });
  if (!response.ok) return false;
  const context = soundwaveUploadScopeSchema.extend({ hasSource: z.literal(true).optional() }).parse(await response.json());
  return context.hasSource && context.rings.some(({ id }) => id === ringId);
}

export function AccountSoundwaveUpload({ orderId, scope, refresh, onDirty, onAccepted, replaceRecording, onBusy }: {
  orderId: string; scope: SoundwaveUploadScope; refresh: () => void; onDirty: (value: boolean) => void; onAccepted: () => void;
  replaceRecording?: boolean;
  onBusy?: (busy: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [anchor, sibling] = scope.rings;
  const attempt = useRef<PendingUpload | null>(null);
  const active = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "preparing" | "uploading" | "finishing" | "accepted">("idle");
  const [error, setError] = useState("");
  const [canRetry, setCanRetry] = useState(false);

  useEffect(() => () => { active.current?.abort(); attempt.current = null; }, []);

  async function upload(file?: File, durationMs?: number, origin?: z.infer<typeof soundwaveUploadOrigin>) {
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
    const accept = () => {
      if (signal.aborted) return;
      attempt.current = null;
      setCanRetry(false);
      setStatus("accepted");
      onDirty(false);
      onAccepted();
    };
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
            action: "initiate", orderId, ringId: anchor.id, contentType, sizeBytes: file.size, sha256, durationMs, origin,
            ...(replaceRecording && { replaceRecording: true }),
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
          if (!stored?.ok) throw new UploadRequestFailure(502, stored
            ? `Storage refused the recording (HTTP ${stored.status}). Try the upload again.`
            : "The browser couldn’t reach audio storage. Try the upload again.");
          pending.stored = true;
        }
        signal.throwIfAborted();
        setStatus("finishing");
        const complete = async () => soundwaveUploadReceipt.parse(await submit({ action: "complete", orderId, ticket: pending.offer.ticket }, signal));
        try { await complete(); }
        catch (cause) {
          if (cause instanceof UploadRequestFailure && cause.status < 500) throw cause;
          signal.throwIfAborted();
          // Completing the same upload ticket is idempotent. A dropped receipt
          // can be recovered without creating a new upload or sending bytes again.
          await complete();
        }
      });
      accept();
    } catch (cause) {
      if (signal.aborted) return;
      const pending = attempt.current;
      const failure = cause instanceof UploadRequestFailure ? cause : null;
      if (pending && failure?.code === "UPLOAD_FILE_MISSING") pending.stored = false;
      const chooseNewFile = failure?.code === "UPLOAD_INVALID";
      const unknownInitiation = initiated && !pending && (!failure || failure.status >= 500);
      const refreshOrder = unknownInitiation || failure?.code === "SOURCE_LOCKED_BY_RING" || Boolean(pending && !chooseNewFile &&
        (pending.offer.expiresAt <= Date.now() || (failure && [400, 401, 409].includes(failure.status))));
      if (!replaceRecording && (refreshOrder || pending?.stored)) {
        if (await readAcceptedUpload(orderId, anchor.id, signal).catch(() => false)) { accept(); return; }
        if (signal.aborted) return;
      }
      if (chooseNewFile || refreshOrder) attempt.current = null;
      setCanRetry(Boolean(attempt.current));
      setError(unknownInitiation ? "We couldn’t open an upload. Your recording is still here. Try uploading again."
        : failure?.message ?? "The upload could not be completed. Please try again.");
      setStatus("idle");
    } finally {
      active.current = null;
    }
  }

  const pending = status !== "idle" && status !== "accepted";
  useEffect(() => { onBusy?.(pending); return () => onBusy?.(false); }, [pending, onBusy]);
  return (
    <div>
      {status !== "accepted" && (
        <>
          {sibling && <p className="mb-4 text-sm text-customer-muted">Rings {anchor.itemNo} and {sibling.itemNo} share this recording. You’ll choose each engraving separately after processing.</p>}
          <SoundWaveSourceInput pending={pending || canRetry || writesBlocked} onDirty={onDirty} onInputChange={() => setError("")}
            onConfirm={({ durationMs, file, origin }) => void upload(file, durationMs, origin)} />
        </>
      )}
      {pending && <p role="status" className="mt-3 text-sm">{status === "preparing" ? "Preparing audio…" : status === "uploading" ? "Uploading recording…" : "Confirming upload…"}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
      {status === "accepted" && <p role="status" className="mt-3 text-sm">SoundWave audio uploaded. Processing may take a moment.</p>}
      {canRetry && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={button} disabled={pending || writesBlocked} onClick={() => void upload()}>Retry upload</button>
          <button type="button" className={button} disabled={pending} onClick={refresh}>Start over</button>
        </div>
      )}
    </div>
  );
}
