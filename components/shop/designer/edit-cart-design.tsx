"use client";

import { useEffect, useState } from "react";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { CustomerAccess } from "@/components/ui/customer-access";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { ArrowLeft } from "lucide-react";
import scene from "@/components/ui/customer-scene.module.css";
import { CustomerState } from "@/components/ui/customer-feedback";
import { cartDesignEditor } from "@/lib/catalog/cart-design";
import { studioCartEditBack } from "@/lib/catalog/studio-retail";
import { StudioWorkspace } from "./published-ring-designer";
import { CatalogRouteLoading } from "@/components/collection/catalog-route-loading";
import { useStudioOwner, type StudioOwner } from "./use-studio-owner";

export function EditCartDesign({ draftId, scope, from }: { draftId: string; scope: "guest" | "account"; from?: string }) {
  const { owner, generation, checking } = useStudioOwner();
  return <>{checking && <CatalogRouteLoading page="studio" studioFrom={from} />}
    {owner !== undefined && <div className={checking ? "hidden" : "contents"} inert={checking}>
      <LoadCartDesign key={`${scope}:${draftId}:${owner?.key}:${generation}`} draftId={draftId} scope={scope} from={from} owner={owner} suspended={checking} />
    </div>}</>;
}

function LoadCartDesign({ draftId, scope, from, owner, suspended }: {
  draftId: string; scope: "guest" | "account"; from?: string; owner: StudioOwner | null; suspended: boolean;
}) {
  const [result, setResult] = useState<{ data?: ReturnType<typeof cartDesignEditor.parse>; error?: string; signIn?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  function reloadSavedDesign() {
    setResult(undefined);
    setAttempt((current) => current + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]);
    void (async () => {
      try {
        const read = () => fetch(`/api/${scope}/cart/design?draft=${draftId}`, {
          cache: "no-store", credentials: "same-origin", redirect: "error", signal,
        });
        let response = await read();
        if (scope === "account" && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
          response = await read();
        }
        const payload = await response.json();
        if (!response.ok) {
          if (!signal.aborted) setResult({ error: typeof payload?.error === "string" ? payload.error : "This design could not be loaded.",
            signIn: scope === "account" && response.status === 401 });
          return;
        }
        const data = cartDesignEditor.parse(payload);
        if (data.seed.draftId !== draftId) throw new Error("This design could not be verified.");
        if (!controller.signal.aborted) setResult({ data });
      } catch (cause) {
        if (!controller.signal.aborted) setResult({ error: cause instanceof Error ? cause.message : "This design could not be loaded." });
      }
    })();
    return () => controller.abort();
  }, [attempt, draftId, scope]);
  const back = studioCartEditBack(from);
  if (result?.data) return <StudioWorkspace initialRing={result.data.ring} collectionHref={back.href} backLabel={back.label} owner={owner}
    suspended={suspended} edit={{ scope, seed: result.data.seed }} onReloadSavedDesign={reloadSavedDesign} />;
  if (!result) return <CatalogRouteLoading page="studio" studioFrom={from} />;
  return <main className={scene.design}>
    <StorefrontLink className={scene.back} href={back.href}><ArrowLeft size={20} aria-hidden />{back.label}</StorefrontLink>
    <h1 className="sr-only">Edit your ring</h1>
      {result.signIn
        ? <CustomerAccess artwork="design" title="Your saved design" description="Sign in to reopen this ring from your bag and continue editing in Studio."
          href={accountSignInHref(`/design/edit/${draftId}?${new URLSearchParams({ scope, ...(from && { from }) })}`)} />
        : <CustomerState appearance="story" artwork="design" title="Design unavailable" description={result.error} error>
          <button type="button" onClick={reloadSavedDesign}>Try again</button>
        </CustomerState>}
  </main>;
}
