"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PriceAmount } from "@/components/ui/price-amount";
import { accountClient } from "@/lib/account-client";
import { designCodeInput, designPreviewSchema, savedDesignCode } from "@/lib/design-code-preview";
import { ensureGuestSession } from "@/lib/guest-session-client";
import { cartMutationScope, confirmCartIds, notifyCartChanged } from "@/lib/catalog/studio-picker-cart";
import { ConfiguredDesignThumbnail } from "./configured-design-thumbnail";

const errorSchema = z.object({ error: z.string().min(1).max(250) });
const unavailable = "The design preview is temporarily unavailable.";
const packageNames = { NONE: "No personalization", FINGERPRINT: "Fingerprint", SOUNDWAVE: "Soundwave" };
const planNames = { POLISHING_3Y: "3-year polishing", LIFETIME_POLISHING: "Lifetime polishing" };
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
type View =
  | { state: "idle" | "loading" }
  | { state: "ready"; preview: z.infer<typeof designPreviewSchema> }
  | { state: "error"; message: string };

export function DesignCodePreview({ scope, disabled, code, onCodeChange, onPendingChange, onSaved }: {
  scope: "guest" | "account"; disabled: boolean; code: string; onCodeChange: (code: string) => void;
  onPendingChange: (pending: boolean) => void; onSaved: (draftId: string) => void;
}) {
  const id = useId();
  const requestRef = useRef<AbortController | null>(null);
  const [view, setView] = useState<View>({ state: "idle" });
  const [saving, setSaving] = useState(false);
  useEffect(() => () => requestRef.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || requestRef.current) return;
    const input = designCodeInput.safeParse({ code });
    if (!input.success) {
      setView({ state: "error", message: "Enter a valid Design Code starting with DC-." });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    requestRef.current = controller;
    onPendingChange(true);
    setView({ state: "loading" });

    const request = () => fetch(`/api/${scope}/cart/design-code`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
      credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    });
    try {
      if (scope === "guest") await ensureGuestSession(signal);
      let response = await request();
      if (scope === "account" && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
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
      if (!signal.aborted) onPendingChange(false);
    }
  }

  async function save() {
    if (disabled || requestRef.current || view.state !== "ready" || !view.preview.review) return;
    const controller = new AbortController();
    const { signal } = controller;
    requestRef.current = controller;
    onPendingChange(true);
    setSaving(true);
    const failure = "Saving could not be confirmed. Check your cart before trying again.";
    try {
      const actor = cartMutationScope(scope);
      const response = await fetch(`/api/${scope}/cart/design-code`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code.trim(), review: view.preview.review }),
        credentials: "same-origin", cache: "no-store", redirect: "error", signal,
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        if (response.status >= 500) notifyCartChanged();
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? failure });
        return;
      }
      const { draftId } = savedDesignCode.parse(payload);
      confirmCartIds(actor, { add: [draftId] });
      onCodeChange("");
      setView({ state: "idle" });
      onSaved(draftId);
    } catch {
      notifyCartChanged();
      if (!signal.aborted) setView({ state: "error", message: failure });
    } finally {
      requestRef.current = null;
      if (!signal.aborted) { setSaving(false); onPendingChange(false); }
    }
  }

  const busy = saving || view.state === "loading";
  const valid = designCodeInput.shape.code.safeParse(code).success;

  return (
    <div className="min-w-0">
      <form className="grid gap-2" onSubmit={(event) => void submit(event)}>
        <label className="text-sm font-semibold" htmlFor={id}>Design Code</label>
        <Input id={id} appearance="customer" className="bg-customer-surface text-base"
          value={code} onChange={(event) => { onCodeChange(event.target.value); setView({ state: "idle" }); }}
          onBlur={() => {
            if (!busy && code.trim() && !valid) setView({ state: "error", message: "Enter a valid Design Code starting with DC-." });
          }}
          placeholder="Enter Design Code" aria-describedby={view.state === "error" ? `${id}-error` : undefined}
          aria-invalid={view.state === "error" && !valid} required maxLength={80} autoComplete="off" autoCapitalize="off"
          spellCheck={false} disabled={disabled} readOnly={busy} />
        {view.state === "error" && <p id={`${id}-error`} className="text-sm text-customer-error" role="alert">{view.message}</p>}
        <Button type="submit" variant={view.state === "ready" ? "customer-secondary" : "customer-primary"} size="customer" className="mt-3 w-full"
          disabled={disabled || busy || !valid}>
          {view.state === "loading" ? "Loading preview…" : "Preview design"}
        </Button>
      </form>
      <span role="status" className="sr-only">{saving ? "Adding a copy to your cart…" :
        view.state === "loading" ? "Loading design preview…" : view.state === "ready" ? "Design preview ready." : ""}</span>
      {view.state === "ready" && <DesignCodeResult preview={view.preview} disabled={disabled || busy} saving={saving} save={() => void save()} />}
    </div>
  );
}

function DesignCodeResult({ preview, disabled, saving, save }: {
  preview: z.infer<typeof designPreviewSchema>; disabled: boolean; saving: boolean; save: () => void;
}) {
  return (
    <div className="mt-4 grid gap-3 border-t border-customer-border/35 pt-3 text-sm motion-safe:animate-in motion-safe:duration-180 motion-safe:fade-in-0 motion-safe:slide-in-from-top-1">
      {preview.thumbnail && <ConfiguredDesignThumbnail design={preview.thumbnail} className="w-20" />}
      <dl className="grid grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)] gap-x-2 gap-y-1.5 wrap-anywhere [&>dt]:text-customer-secondary">
        <dt>Material</dt><dd>{preview.materialName ?? "Unavailable"}</dd>
        <dt>Ring size</dt><dd>{preview.targetSize}</dd>
        <dt>Personalization</dt><dd>{packageNames[preview.personalizationPackage]}</dd>
        {preview.gemstoneCount > 0 && <><dt>Gemstones</dt><dd>{preview.gemstoneCount}</dd></>}
        {preview.maintenancePlan && preview.maintenancePlan !== "NONE" && (
          <><dt>Care plan</dt><dd>{planNames[preview.maintenancePlan]}</dd></>
        )}
        {preview.estimatedPrice !== undefined && (
          <><dt>Current estimate</dt><dd className="text-right"><PriceAmount amount={preview.estimatedPrice} variant="deposit" /></dd></>
        )}
        <dt>Code expires</dt><dd><time dateTime={preview.expiresAt}>{dateFormat.format(new Date(preview.expiresAt))}</time> (Vietnam time)</dd>
      </dl>
      {preview.requiredCertifiedSlots.length > 0 && <p>This design needs replacement certified stones before an estimate is available.</p>}
      {preview.review && <Button type="button" variant="customer-primary" size="customer" className="w-full"
        disabled={disabled} onClick={save}>{saving ? "Adding to cart…" : "Add a copy to cart"}</Button>}
    </div>
  );
}
