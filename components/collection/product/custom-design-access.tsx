"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { accountSignInHref } from "@/lib/account-destination";
import { Button } from "@/components/ui/button";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { presetProductHref, presetStudioPath, presetStudioSignInLimit, readPresetStudioHandoff } from "@/lib/catalog/preset-studio-handoff";
import { readPresetStudioSignIn, storePresetStudioSignIn } from "@/lib/catalog/preset-studio-session";
import { StudioOwnerContext, useStudioOwner } from "@/components/shop/designer/use-studio-owner";
import styles from "./preset-product.module.css";

export function CustomDesignAccess({ destination, returnHref, children }: { destination: string; returnHref?: string; children: ReactNode }) {
  const router = useRouter();
  const session = useStudioOwner(true);
  const { owner, failed, checking, retry } = session;
  const [handoffFailed, setHandoffFailed] = useState(false);

  useEffect(() => {
    if (failed || checking || owner?.key !== "guest") return;
    const frame = requestAnimationFrame(() => {
      let next: string | undefined = destination;
      if (destination.length > presetStudioSignInLimit && presetStudioPath.test(destination.split("?", 1)[0])) {
        try { next = storePresetStudioSignIn(sessionStorage, destination, crypto.randomUUID()); }
        catch { next = undefined; }
      }
      if (next) router.replace(accountSignInHref(next));
      else setHandoffFailed(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [owner, failed, checking, destination, router]);

  const showContent = Boolean(owner?.accountId && !checking && !failed);
  return <>
    {owner?.accountId && <StudioOwnerContext.Provider value={session}>
      <div className={showContent ? "contents" : "hidden"} inert={!showContent}>{children}</div>
    </StudioOwnerContext.Provider>}
    {!showContent && <main className={`${styles.boutique} ${styles.referencePage}`}>
    <div className={styles.referenceInner}>
      {!failed && !handoffFailed ? <p role="status">Checking your account…</p> : <>
        <p role="alert">{handoffFailed
          ? "This tab could not keep your full setup through sign-in. Your selections are still available on the product page."
          : "We couldn’t check your account. Try again to open the design reference."}</p>
        <Button type="button" size="customer" variant="customer-secondary" className="mt-3"
          onClick={() => { setHandoffFailed(false); retry(); }}>Try again</Button>
      </>}
      {returnHref && <Link href={returnHref} className="mt-3 inline-flex underline">Back to product</Link>}
    </div>
  </main>}
  </>;
}

export function PresetStudioResume({ templateId, reference }: { templateId: string; reference: string }) {
  const router = useRouter();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    let destination: string | undefined;
    try { destination = readPresetStudioSignIn(sessionStorage, templateId, reference); } catch { /* Storage may be blocked. */ }
    const frame = requestAnimationFrame(() => {
      if (destination) router.replace(destination);
      else setExpired(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [templateId, reference, router]);
  return <main className={`${styles.boutique} ${styles.referencePage}`}>
    <div className={styles.referenceInner}>
      {expired ? <><p role="alert">This Studio link expired or belongs to another tab.</p>
        <Link href="/collection" className="underline">Back to collections</Link></> : <p role="status">Opening your ring in Studio…</p>}
    </div>
  </main>;
}

export function PresetStudioSignInBack({ templateId, reference }: { templateId: string; reference: string }) {
  const [href, setHref] = useState<string>();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const destination = readPresetStudioSignIn(sessionStorage, templateId, reference);
        if (!destination) return;
        const source = readPresetStudioHandoff(templateId, new URL(destination, location.origin).searchParams)?.source;
        if (source) setHref(presetProductHref(source));
      } catch { /* The tab history remains available when storage is blocked. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [templateId, reference]);
  return href ? <Link href={href} className="mt-3 inline-flex py-2 font-medium text-customer-ink underline underline-offset-4">
    Back to product
  </Link> : null;
}
