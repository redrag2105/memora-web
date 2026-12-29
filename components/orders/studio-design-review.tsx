"use client";

import { hasFingerprint } from "@/lib/orders/mainflow";
import { useEffect, useEffectEvent, useState } from "react";
import { AccountDesignReview } from "@/components/account/account-design-review";
import { CustomerState } from "@/components/ui/customer-feedback";
import { CustomerAccess } from "@/components/ui/customer-access";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { accountRingHistorySchema, type AccountRingHistory } from "@/lib/account-orders";
import { currentRingVersion } from "@/lib/orders/ring-review-context";
import type { designPreview } from "@/lib/account-design-review";
import type { z } from "zod";

export function StudioDesignReview({ orderId, ringId, versionId, onWriting, onPreview }: {
  orderId: string; ringId: string; versionId?: string; backHref: string;
  onWriting?: (value: boolean) => void;
  onPreview?: (value: z.output<typeof designPreview> | undefined) => void;
}) {
  const [history, setHistory] = useState<AccountRingHistory>();
  const [failed, setFailed] = useState<"unavailable" | "sign-in">();
  const [attempt, setAttempt] = useState(0);
  async function refresh(signal?: AbortSignal, expectedVersion = versionId) {
    const request = () => fetch(`/api/account/orders?${new URLSearchParams({ order: orderId, ring: ringId })}`, {
      cache: "no-store", credentials: "same-origin", redirect: "error",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20_000)]) : AbortSignal.timeout(20_000),
    });
    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
      const result = response.ok ? accountRingHistorySchema.safeParse(await response.json()).data : undefined;
      const current = result && currentRingVersion(result, orderId, ringId);
      signal?.throwIfAborted();
      if (response.status === 401) { setHistory(undefined); setFailed("sign-in"); return; }
      if (!result || !current || !hasFingerprint(current.personalizationPackage) || (expectedVersion && expectedVersion !== current.id) || !result.designEdit) { setFailed("unavailable"); return; }
      setFailed(undefined);
      if (!versionId || current.id === versionId) setHistory(result);
      return result;
    } catch { if (!signal?.aborted) setFailed("unavailable"); }
  }
  const initial = useEffectEvent((signal: AbortSignal) => { void refresh(signal); });
  useEffect(() => {
    const controller = new AbortController();
    initial(controller.signal);
    return () => controller.abort();
  }, [attempt, orderId, ringId, versionId]);

  const version = history && currentRingVersion(history, orderId, ringId);
  if (failed === "sign-in") return <CustomerAccess title="Open your engraving" description="Sign in to continue reviewing this ring."
    href={accountSignInHref(window.location.pathname + window.location.search)} />;
  if (failed) return <CustomerState appearance="story" title="Design unavailable" description="We couldn’t verify this version of your ring. Try loading it again." error>
    <Button type="button" variant="customer-secondary" size="customer" onClick={() => { setFailed(undefined); setAttempt((value) => value + 1); }}>Try again</Button></CustomerState>;
  if (!history?.designEdit || !version) return <div className="grid gap-3" role="status"><span className="sr-only">Loading saved design…</span>
    <Skeleton className="h-28 w-full" /><Skeleton className="h-11 w-40" /></div>;
  return <AccountDesignReview order={orderId} ring={ringId} version={version} history={history} design={history.designEdit} workspace
    buttonClass={buttonVariants({ variant: "customer-secondary", size: "customer" })} onRefresh={(expected) => refresh(undefined, expected)}
    onWriting={onWriting} onPreview={onPreview} />;
}
