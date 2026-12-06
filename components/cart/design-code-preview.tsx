"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { designCodeInput, designPreviewSchema } from "@/lib/design-code-preview";
import { ensureGuestSession } from "@/lib/guest-session-client";

const errorSchema = z.object({ error: z.string().min(1).max(250) });
const unavailable = "The design preview is temporarily unavailable.";
const packageNames = { NONE: "No personalization", FINGERPRINT: "Fingerprint", SOUNDWAVE: "Soundwave" };
const planNames = { POLISHING_3Y: "3-year polishing", LIFETIME_POLISHING: "Lifetime polishing" };
const priceFormat = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
type View =
  | { state: "idle" | "loading" }
  | { state: "ready"; preview: z.infer<typeof designPreviewSchema> }
  | { state: "error"; message: string };

export function DesignCodePreview({ scope }: { scope: "guest" | "account" }) {
  const id = useId();
  const requestRef = useRef<AbortController | null>(null);
  const [code, setCode] = useState("");
  const [view, setView] = useState<View>({ state: "idle" });
  useEffect(() => () => requestRef.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestRef.current) return;
    const input = designCodeInput.safeParse({ code });
    if (!input.success) {
      setView({ state: "error", message: "Enter a valid Design Code starting with DC-." });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    requestRef.current = controller;
    setView({ state: "loading" });

    const request = () => fetch(`/api/${scope}/cart/design-code`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
      credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    });
    try {
      if (scope === "guest") await ensureGuestSession(signal);
      let response = await request();
      if (scope === "account" && response.status === 401 && (await accountClient.session()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable });
        return;
      }
      setView({ state: "ready", preview: designPreviewSchema.parse(payload) });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      requestRef.current = null;
    }
  }

  return (
    <section className="min-w-0 rounded-[1.75rem] border border-ring-primary/15 bg-white/60 p-5 sm:p-6" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="font-serif text-2xl">Preview a shared design</h2>
      <form className="mt-3" onSubmit={(event) => void submit(event)}>
        <label className="text-sm font-semibold" htmlFor={id}>Design Code</label>
        <div className="mt-2 flex min-w-0 flex-col items-start gap-2 sm:flex-row">
          <input id={id} className="w-full min-w-0 rounded-xl border border-ring-primary/25 bg-white px-3 py-2.5 font-mono text-sm sm:flex-1"
            value={code} onChange={(event) => { setCode(event.target.value); setView({ state: "idle" }); }}
            required maxLength={80} autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={view.state === "loading"} />
          <button type="submit" disabled={view.state === "loading"}
            className="rounded-full border border-ring-primary/25 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-ring-background disabled:opacity-60">
            {view.state === "loading" ? "Loading preview…" : "Preview design"}
          </button>
        </div>
      </form>
      {view.state === "error" && <p className="mt-3 text-sm text-red-800" role="alert">{view.message}</p>}
      {view.state === "ready" && (
        <div className="mt-4 space-y-2 text-sm" role="status">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
            <dt>Ring size</dt><dd>{view.preview.targetSize}</dd>
            <dt>Personalization</dt><dd>{packageNames[view.preview.personalizationPackage]}</dd>
            <dt>Gemstones</dt><dd>{view.preview.gemstoneCount}</dd>
            {view.preview.maintenancePlan && view.preview.maintenancePlan !== "NONE" && (
              <><dt>Care plan</dt><dd>{planNames[view.preview.maintenancePlan]}</dd></>
            )}
            {view.preview.estimatedPrice !== undefined && (
              <><dt>Current estimate</dt><dd>{priceFormat.format(view.preview.estimatedPrice)}</dd></>
            )}
            <dt>Code expires</dt><dd><time dateTime={view.preview.expiresAt}>{dateFormat.format(new Date(view.preview.expiresAt))}</time> (Vietnam time)</dd>
          </dl>
          {view.preview.requiredCertifiedSlots.length > 0 && (
            <p>This design needs replacement certified stones before an estimate is available.</p>
          )}
        </div>
      )}
    </section>
  );
}
