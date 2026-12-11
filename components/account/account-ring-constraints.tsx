"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { accountRingConstraintsSchema } from "@/lib/account-ring-constraints";

type Constraints = z.infer<typeof accountRingConstraintsSchema>;
type LimitsView = { state: "idle" | "loading" } | { state: "error"; message: string } |
  { state: "ready"; result: Constraints };
const errorSchema = z.object({ error: z.string() });
const unavailable = "Engraving limits are temporarily unavailable. Please try again.";
const formatNumber = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 20 });

function formatRange({ min, max }: { min: number; max: number }, unit: string) {
  const start = formatNumber.format(min);
  return min === max ? `${start} ${unit}` : `${start}–${formatNumber.format(max)} ${unit}`;
}

export function AccountRingConstraints({ orderId, ringId, versionId, buttonClass }: {
  orderId: string; ringId: string; versionId: string; buttonClass: string;
}) {
  const [view, setView] = useState<LimitsView>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);

  async function readLimits() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setView({ state: "loading" });
    const query = new URLSearchParams({ order: orderId, placement: ringId, placementVersion: versionId });
    const request = () => fetch(`/api/account/orders?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });
    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable });
        return;
      }
      setView({ state: "ready", result: accountRingConstraintsSchema.parse(payload) });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      activeRequest.current = null;
    }
  }

  return (
    <section className="mt-4 border-t border-ring-primary/12 pt-4">
      <h4 className="font-semibold">Fingerprint engraving limits</h4>
      <div className="mt-2 min-w-0 text-sm" aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p role="status">Checking engraving limits…</p>}
        {view.state === "error" && <p role="alert" className="wrap-anywhere">{view.message}</p>}
        {view.state === "ready" && (
          <div role="status">
            <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-ring-primary/75">Engraving size</dt>
                <dd className="wrap-anywhere font-medium">{formatRange(view.result.sizeMm, "mm")}</dd>
              </div>
              {view.result.rotationDeg && (
                <div className="min-w-0">
                  <dt className="text-ring-primary/75">Rotation</dt>
                  <dd className="wrap-anywhere font-medium">{formatRange(view.result.rotationDeg, "°")}</dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </div>
      <button type="button" className={`${buttonClass} mt-3 disabled:cursor-default disabled:opacity-60`}
        disabled={view.state === "loading"} onClick={() => void readLimits()}>
        {view.state === "ready" ? "Refresh engraving limits" : "View engraving limits"}
      </button>
    </section>
  );
}
