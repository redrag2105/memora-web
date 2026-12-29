"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { accountSignInHref } from "@/lib/account-destination";
import { Button } from "@/components/ui/button";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { presetProductHref, presetStudioPath, presetStudioSignInLimit, readPresetStudioHandoff } from "@/lib/catalog/preset-studio-handoff";
import { readPresetStudioSignIn, storePresetStudioSignIn } from "@/lib/catalog/preset-studio-session";
import { StudioOwnerContext, useStudioOwner } from "@/components/shop/designer/use-studio-owner";
import { AtelierLoading } from "@/components/shop/designer/atelier-shell";
import { OriginalDesignLoading } from "@/components/shop/designer/atelier-creative";
import styles from "./preset-product.module.css";
import { CustomReferenceLoading } from "./custom-reference-loading";

export function CustomDesignAccess({ destination, returnHref, children, original }: { destination: string; returnHref?: string; children: ReactNode; original?: boolean }) {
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
    {!showContent && presetStudioPath.test(destination.split("?", 1)[0]) && <AtelierLoading
      back={{ href: returnHref ?? "/collection", label: returnHref ? "Back to product" : "Collection" }}
      message={handoffFailed ? "This tab couldn’t keep your setup through sign-in." : failed ? "Your account couldn’t be checked." : "Preparing your ring…"}
      actions={failed || handoffFailed ? <Button type="button" size="customer" variant="customer-secondary" className="mt-3"
        onClick={() => { setHandoffFailed(false); retry(); }}>Try again</Button> : undefined} />}
    {!showContent && original && <OriginalDesignLoading message={failed ? "Your account couldn’t be checked." : "Opening your design…"}>
      {failed && <Button type="button" className="mt-3" size="customer" variant="customer-secondary" onClick={retry}>Try again</Button>}
    </OriginalDesignLoading>}
    {!showContent && !original && !presetStudioPath.test(destination.split("?", 1)[0]) && (!failed && !handoffFailed
      ? <CustomReferenceLoading message="Opening design reference…" returnHref={returnHref} />
      : <main className={`${styles.boutique} ${styles.referencePage}`}>
    <div className={styles.referenceInner}>
        <p role="alert">{handoffFailed
          ? "This tab could not keep your full setup through sign-in. Your selections are still available on the product page."
          : "We couldn’t check your account. Try again to open the design reference."}</p>
        <Button type="button" size="customer" variant="customer-secondary" className="mt-3"
          onClick={() => { setHandoffFailed(false); retry(); }}>Try again</Button>
      {returnHref && <Link href={returnHref} className="mt-3 inline-flex underline">Back to product</Link>}
    </div>
    </main>)}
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
  return <AtelierLoading back={{ href: "/collection", label: "Collection" }}
    message={expired ? "This Studio link expired or belongs to another tab." : "Opening your ring in Studio…"}
    actions={expired ? <Link href="/collection" className="mt-3 inline-flex min-h-11 items-center underline">Back to collections</Link> : undefined} />;
}

export function PresetStudioSignInBack({ templateId, reference, productPath, className }: { templateId: string; reference: string; productPath?: string; className: string }) {
  const [href, setHref] = useState<string>();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const destination = readPresetStudioSignIn(sessionStorage, templateId, reference, Date.now(), productPath);
        if (!destination) return;
        if (productPath) { setHref(destination); return; }
        const source = readPresetStudioHandoff(templateId, new URL(destination, location.origin).searchParams)?.source;
        if (source) setHref(presetProductHref(source));
      } catch { /* The tab history remains available when storage is blocked. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [templateId, reference, productPath]);
  const back = href ?? productPath ?? "/collection";
  return <Link href={back} className={className}>
    <ArrowLeft aria-hidden />{back === "/collection" ? "Back to collections" : "Back to your ring"}
  </Link>;
}
