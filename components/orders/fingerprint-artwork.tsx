"use client";

import { useEffect, useState } from "react";
import { accountClient } from "@/lib/account-client";
import { customerFingerprintArtwork } from "@/lib/customer-fingerprint-artwork";

type Preview = { svg?: string; image: string; accepted: true };

export function FingerprintArtwork({ order, ring, version, buttonClass, onPreview }: {
  order: string; ring: string; version: string; buttonClass: string;
  onPreview: (preview: Preview | undefined) => void;
}) {
  const [retry, setRetry] = useState(0);
  const [preview, setPreview] = useState<Preview>();
  const [message, setMessage] = useState("Checking your fingerprint…");
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(24000)]);
    const request = () => fetch(`/api/account/orders/fingerprint-artwork?${new URLSearchParams({ order, ring, version })}`,
      { cache: "no-store", credentials: "same-origin", redirect: "error", signal });
    let timer: number | undefined;
    async function load() {
      let response = await request();
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
      if (!response.ok) throw new Error();
      const data = customerFingerprintArtwork.parse(await response.json());
      signal.throwIfAborted();
      const selected = data.versions.find(v => v.versionId === data.acceptedVersionId);
      const image = selected?.previewPngUrl ?? selected?.previewSvgUrl;
      if (!image) throw new Error();
      const current = { svg: selected?.previewSvgUrl ?? undefined, image, accepted: true as const };
      onPreview(current);
      setPreview(current);
      timer = window.setTimeout(() => {
        onPreview(undefined);
        setPreview(undefined);
        setMessage("Your private preview expired. Reload it to continue.");
      }, 295000);
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setMessage("Your preview is unavailable. Check that you’ve selected a fingerprint at Memora.");
    });
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [order, ring, version, onPreview, retry]);
  return preview ? <figure>
    {/* Signed private previews must not pass through the shared image cache. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={preview.image} alt="Fingerprint selected at Memora" referrerPolicy="no-referrer" className="mx-auto size-36 object-contain" />
    <figcaption>Selected in store. You can adjust the scale and rotation on your ring.</figcaption>
  </figure> : <div role="status"><p>{message}</p>
    <button type="button" className={buttonClass} onClick={() => setRetry(n => n + 1)}>Reload fingerprint</button>
  </div>;
}
