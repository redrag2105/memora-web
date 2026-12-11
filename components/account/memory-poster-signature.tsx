"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { MemorySignatureView } from "@/lib/memory-templates";
import type { MemoryPosterAccess } from "./memory-poster";

export function MemoryPosterSignature({ fallback, style, access, signature, onReady }: {
  fallback?: string; style: CSSProperties; access?: MemoryPosterAccess; signature?: MemorySignatureView;
  onReady?: (ready: boolean | undefined) => void;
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
    const timeout = window.setTimeout(() => { dispose(); setSource(undefined); onReady?.(false); }, expiresAt - Date.now());
    const read = async () => {
      const request = () => fetch(`${endpoint}?${params}`, { credentials: "same-origin", cache: "no-store", redirect: "error",
        headers: { [header]: view }, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(47_000)]) });
      let response = await request();
      if ((response.status === 409 || response.status >= 500) && !controller.signal.aborted && Date.now() < expiresAt) {
        void response.body?.cancel().catch(() => undefined);
        response = await request();
      }
      if (!response.ok || response.headers.get("Content-Type") !== "image/svg+xml") {
        if (!controller.signal.aborted) onReady?.(false);
        return;
      }
      const blob = await response.blob();
      if (blob.size > 0 && blob.size <= 2 * 1024 * 1024 && !controller.signal.aborted && Date.now() < expiresAt) {
        blobUrl = URL.createObjectURL(blob);
        setSource(blobUrl);
      } else if (!controller.signal.aborted) onReady?.(false);
    };
    void read().catch(() => { if (!controller.signal.aborted) onReady?.(false); });
    return () => { window.clearTimeout(timeout); dispose(); onReady?.(undefined); };
  }, [endpoint, view, header, query, expiresAt, onReady]);
  if (!source && !fallback) return null;
  // An image document keeps its own SVG tree and cannot execute in the poster's DOM.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={source ?? fallback} alt="" decoding="async" referrerPolicy="no-referrer" data-memory-signature={source ? "processed" : "fallback"}
    className="pointer-events-none absolute object-contain" style={style} onLoad={() => { if (source) onReady?.(true); }}
    onError={() => { if (source) { setSource(undefined); onReady?.(false); } }} />;
}
