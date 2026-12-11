"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { accountOrderStatusHref } from "@/lib/account-orders";

const unavailable = "This document is temporarily unavailable. Please try again.";
const signIn = "Sign in to download this document.";

export function AccountDocumentDownload({ orderId, transactionId, className, guest = false }: {
  orderId: string;
  transactionId?: string;
  className: string;
  guest?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const activeRequest = useRef<AbortController | null>(null);
  const kind = transactionId ? "receipt" : "invoice";

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function download() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setError(undefined);
    setPending(true);
    try {
      const query = new URLSearchParams({ order: orderId, download: "pdf" });
      if (transactionId) query.set("receipt", transactionId);
      const ordersPath = guest ? "/api/guest/orders" : "/api/account/orders";
      const request = () => fetch(`${ordersPath}?${query}`, {
        credentials: "same-origin", cache: "no-store", redirect: "error", signal,
      });
      let response = await request();
      if (!guest && response.status === 401) {
        const session = await accountClient.recoverSession();
        signal.throwIfAborted();
        if (session.state === "signed-out") {
          setError(signIn);
          return;
        }
        response = await request();
      }
      if (!response.ok) {
        const reverify = guest ? "Verify your email again to download this document." : signIn;
        setError(response.status === 401 ? reverify : response.status === 404 ? "This order or document is unavailable." : unavailable);
        return;
      }
      if (response.headers.get("Content-Type") !== "application/pdf") throw new Error(unavailable);
      const pdf = await response.blob();
      signal.throwIfAborted();
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${kind}-${transactionId ?? orderId}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      if (!signal.aborted) setError(unavailable);
    } finally {
      activeRequest.current = null;
      if (!signal.aborted) setPending(false);
    }
  }

  return (
    <div className="mt-4 min-w-0" aria-busy={pending}>
      <button type="button" className={`${className} disabled:cursor-wait disabled:opacity-60`} disabled={pending} onClick={download}>
        <Download size={16} aria-hidden /> {pending ? "Preparing download…" : `Download ${kind} PDF`}
      </button>
      {error && <p className="mt-2 text-sm" role="alert">{error}</p>}
      {error === signIn && <Link className={`${className} mt-2`}
        href={accountSignInHref(accountOrderStatusHref({ orderId, transactionId, page: 1 }))}>Sign in</Link>}
    </div>
  );
}
