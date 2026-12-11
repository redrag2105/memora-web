"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { MemorySignatureView } from "@/lib/memory-templates";
import type { MemoryPosterAccess } from "./memory-poster";

export function MemoryPosterSignature({ fallback, style, access, signature }: {
  fallback: string; style: CSSProperties; access?: MemoryPosterAccess; signature?: MemorySignatureView;
}) {
  const [source, setSource] = useState<string>();
  const endpoint = access?.endpoint, view = access?.view, header = access?.header;
  const query = JSON.stringify(access?.query);
  const expiresAt = signature && access ? Math.min(signature.expiresAt, access.expiresAt) : undefined;
  useEffect(() => {
    if (!endpoint || !view || !header || !expiresAt || expiresAt <= Date.now()) return;
    const controller = new AbortController();
    const params = new URLSearchParams(query ? JSON.parse(query) : undefined);
    params.set("signature", "1");
    let blobUrl: string | undefined;
    function dispose() {
      controller.abort();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    }
    const timeout = window.setTimeout(() => { dispose(); setSource(undefined); }, expiresAt - Date.now());
    void fetch(`${endpoint}?${params}`, { credentials: "same-origin", cache: "no-store", redirect: "error",
      headers: { [header]: view }, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) }).then(async (response) => {
      if (!response.ok || response.headers.get("Content-Type") !== "image/svg+xml") return;
      const blob = await response.blob();
      if (blob.size > 0 && blob.size <= 2 * 1024 * 1024 && !controller.signal.aborted && Date.now() < expiresAt) {
        blobUrl = URL.createObjectURL(blob);
        setSource(blobUrl);
      }
    }).catch(() => undefined);
    return () => { window.clearTimeout(timeout); dispose(); };
  }, [endpoint, view, header, query, expiresAt]);
  // An image document keeps its own SVG tree and cannot execute in the poster's DOM.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={source ?? fallback} alt="" decoding="async" referrerPolicy="no-referrer" data-memory-signature={source ? "processed" : "fallback"}
    className="pointer-events-none absolute object-contain" style={style} onError={() => { if (source) setSource(undefined); }} />;
}
