"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { SoundWaveSourceInput } from "@/components/orders/soundwave-source-input";
import { accountClient } from "@/lib/account-client";
import {
  getSoundwaveContentType, maxSoundwaveBytes, soundwaveAccept, soundwaveOfferSchema,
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

function validateFile(file: File) {
  if (file.size > maxSoundwaveBytes) return "Choose an audio file that is 10 MB or smaller.";
  if (!getSoundwaveContentType(file)) return "Choose a WAV, MP3, M4A or AAC file.";
}

export function AccountSoundwaveUpload({ orderId, scope, refresh }: { orderId: string; scope: SoundwaveUploadScope; refresh: () => void }) {
  const writesBlocked = useOrderWritesBlocked();
  const [anchor, sibling] = scope.rings;
  const attempt = useRef<PendingUpload | null>(null);
  const active = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "finishing" | "accepted">("idle");
  const [error, setError] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);

  useEffect(() => () => { active.current?.abort(); attempt.current = null; }, []);

  async function upload(file?: File, durationMs?: number, segmentStartMs?: number) {
    if (active.current || writesBlocked) return;
    if (!navigator.locks) {
      setError("Use a browser that supports secure upload coordination.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setError("");
    setStatus("uploading");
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
          const offer = soundwaveOfferSchema.parse(await submit({
            action: "initiate", orderId, ringId: anchor.id, contentType, sizeBytes: file.size, sha256, durationMs, segmentStartMs,
          }, signal));
          pending = { file: file.slice(0, file.size, contentType), offer, stored: false };
          attempt.current = pending;
        }
        if (!pending || pending.offer.expiresAt <= Date.now()) {
          throw new UploadRequestFailure(409, "This upload expired. Refresh the order to check whether a new upload is available.");
        }
        if (!pending.stored) {
          const stored = await fetch(pending.offer.url, {
            method: "PUT", body: pending.file, headers: pending.offer.headers, signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)]),
            credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
          }).catch(() => null);
          if (!stored?.ok) throw new UploadRequestFailure(502, "The audio did not reach storage. Retry this upload before the link expires.");
          pending.stored = true;
        }
        signal.throwIfAborted();
        setStatus("finishing");
        await submit({ action: "complete", orderId, ticket: pending.offer.ticket }, signal);
        attempt.current = null;
      });
      if (!signal.aborted) { setCanRetry(false); setStatus("accepted"); }
    } catch (cause) {
      if (signal.aborted) return;
      const pending = attempt.current;
      const failure = cause instanceof UploadRequestFailure ? cause : null;
      if (pending && failure?.code === "UPLOAD_FILE_MISSING") pending.stored = false;
      const chooseNewFile = failure?.code === "UPLOAD_INVALID";
      const refreshOrder = failure?.code === "SOURCE_LOCKED_BY_RING" || Boolean(pending && !chooseNewFile &&
        (pending.offer.expiresAt <= Date.now() || (failure && [400, 401, 409].includes(failure.status))));
      if (chooseNewFile || refreshOrder) attempt.current = null;
      setNeedsRefresh(refreshOrder);
      setCanRetry(Boolean(attempt.current));
      setError(failure?.message ?? "The upload could not be completed. Please try again.");
      setStatus("idle");
    } finally {
      active.current = null;
    }
  }

  const pending = status === "uploading" || status === "finishing";
  return (
    <div className="mt-4">
      {status !== "accepted" && !canRetry && !needsRefresh && !attempt.current && (
        <>
          <p className="text-sm">Choose a WAV, MP3, M4A or AAC file between 3 and 30 seconds, up to 10 MB. Uploading sends the recording for processing.</p>
          {sibling && <p className="mt-2 text-sm">Both rings use this recording. Each ring can have its own segment and style after processing.</p>}
          <SoundWaveSourceInput rings={[{ id: anchor.id, number: anchor.itemNo }]}
            upload={{ accept: soundwaveAccept, maxDurationMs: 30_000, validateFile, pending: pending || writesBlocked }}
            onConfirm={({ durationMs, startMsByRing }, file) => void upload(file, durationMs, startMsByRing[anchor.id])} />
        </>
      )}
      {pending && <p role="status" className="mt-3 text-sm">{status === "uploading" ? "Uploading audio…" : "Confirming upload…"}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
      {status === "accepted" && <p role="status" className="mt-3 text-sm">SoundWave audio uploaded. Processing may take a moment.</p>}
      {(canRetry || status === "accepted" || needsRefresh) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {canRetry && <button type="button" className={button} disabled={pending || writesBlocked} onClick={() => void upload()}>Retry upload</button>}
          <button type="button" className={button} disabled={pending} onClick={refresh}>Refresh order</button>
        </div>
      )}
    </div>
  );
}
