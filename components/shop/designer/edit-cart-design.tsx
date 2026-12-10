"use client";

import { useEffect, useState } from "react";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CustomerMasthead, CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { cartDesignEditor } from "@/lib/catalog/cart-design";
import { StudioWorkspace } from "./published-ring-designer";
import { CatalogRouteLoading } from "@/components/collection/catalog-route-loading";
import { useStudioOwner, type StudioOwner } from "./use-studio-owner";

export function EditCartDesign({ draftId, scope }: { draftId: string; scope: "guest" | "account" }) {
  const { owner, generation, checking } = useStudioOwner();
  return <>{checking && <CatalogRouteLoading page="studio" />}
    {owner !== undefined && <div className={checking ? "hidden" : "contents"} inert={checking}>
      <LoadCartDesign key={`${scope}:${draftId}:${owner?.key}:${generation}`} draftId={draftId} scope={scope} owner={owner} suspended={checking} />
    </div>}</>;
}

function LoadCartDesign({ draftId, scope, owner, suspended }: {
  draftId: string; scope: "guest" | "account"; owner: StudioOwner | null; suspended: boolean;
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
  if (result?.data) return <StudioWorkspace initialRing={result.data.ring} collectionHref="/cart" owner={owner}
    suspended={suspended} edit={{ scope, seed: result.data.seed }} onReloadSavedDesign={reloadSavedDesign} />;
  if (!result) return <CatalogRouteLoading page="studio" />;
  return <main className={customerUi.page}>
    <CustomerMasthead back={{ href: "/cart", label: "Back to cart" }} />
    <div className="mx-auto grid max-w-xl gap-6 px-5 py-12 sm:py-16">
      <CustomerPageHeading>Edit your ring</CustomerPageHeading>
      {result.signIn
        ? <CustomerAccess title="Open your saved design" description="Sign in and we’ll bring you back to this ring in Studio."
          href={accountSignInHref(`/design/edit/${draftId}?scope=account`)} />
        : <CustomerNotice tone="error">{result.error}</CustomerNotice>}
    </div>
  </main>;
}
