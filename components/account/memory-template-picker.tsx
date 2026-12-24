"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { accountClient } from "@/lib/account-client";
import { memoryKitNames, memoryLayout, type MemoryLayout } from "@/lib/memory-kit";
import { transferPosterDraft, type PosterDraft } from "@/lib/memory-poster-draft";
import { memoryTemplateList, memoryTemplateReceipt, type MemoryTemplate, type MemoryTemplateOption } from "@/lib/memory-templates";
import { ConfirmLetterChange, KeepsakeGallery, type KeepsakeLetter } from "./keepsake-atelier";

const endpoint = "/api/account/memory/templates";
const availability = z.discriminatedUnion("available", [
  z.object({ available: z.literal(false) }),
  z.object({ available: z.literal(true), options: memoryTemplateList }),
]);
type Options = { state: "loading" | "unavailable" | "error" } | { state: "ready"; items: MemoryTemplateOption[] };
type GalleryItem = { key: string; name: string; layout?: MemoryLayout; option?: MemoryTemplateOption | null };

export function useKeepsakeCatalog(enabled: boolean) {
  const [reload, setReload] = useState(0);
  const [options, setOptions] = useState<Options>({ state: "loading" });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const request = () => fetch(endpoint, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) });
    async function load() {
      let response = await request();
      if (response.status === 401) {
        const session = await accountClient.recoverSession().catch(() => undefined);
        if (session?.state === "signed-in" && !controller.signal.aborted) response = await request();
      }
      if (!response.ok) throw new Error("Template list unavailable");
      const result = availability.parse(await response.json());
      if (!controller.signal.aborted) setOptions(result.available
        ? { state: "ready", items: result.options } : { state: "unavailable" });
    }
    void load().catch(() => { if (!controller.signal.aborted) setOptions({ state: "error" }); });
    return () => controller.abort();
  }, [enabled, reload]);
  function refreshTemplates() {
    setOptions({ state: "loading" });
    setReload((value) => value + 1);
  }
  return { options, refreshTemplates };
}

export function MemoryTemplatePicker({ cardId, orderId, current, locked, onContinue, getDraft, onSaved, draftActions }: {
  cardId: string; orderId?: string; current: MemoryTemplate | null; locked?: boolean; onContinue?: () => void;
  getDraft: () => PosterDraft | undefined;
  draftActions?: ReactNode;
  onSaved: (template: MemoryTemplate | null, draft?: PosterDraft) => void;
}) {
  const { options, refreshTemplates } = useKeepsakeCatalog(true);
  const [preview, setPreview] = useState<GalleryItem>();
  const [pending, setPending] = useState(false);
  const [confirmChange, setConfirmChange] = useState<GalleryItem>();
  const [feedback, setFeedback] = useState<string>();
  const write = useRef<AbortController | null>(null);
  useEffect(() => () => write.current?.abort(), []);

  function inspect(item: GalleryItem) {
    setFeedback(undefined);
    setPreview(item);
  }

  function isCurrent(option: GalleryItem["option"]) {
    return Boolean(option && current?.id === option.id && current.templateVersion === option.templateVersion);
  }

  async function apply(item: GalleryItem) {
    if (write.current || locked || item.option === undefined || isCurrent(item.option)) return;
    const { option, layout } = item;
    const transfer = transferPosterDraft(getDraft(), layout);
    const controller = new AbortController();
    write.current = controller;
    setPending(true);
    setFeedback(undefined);
    try {
      const response = await fetch(endpoint, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId, orderId, templateId: option?.id ?? null, templateVersion: option?.templateVersion }),
        cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]),
      });
      const data: unknown = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        const failure = z.object({ code: z.string().optional(), error: z.string() }).parse(data);
        setFeedback(failure.error);
        if (failure.code === "MEMORY_TEMPLATE_VERSION_CHANGED") {
          setPreview(undefined);
          refreshTemplates();
        }
        return;
      }
      const saved = memoryTemplateReceipt.parse(data).template;
      if ((saved?.id ?? null) !== (option?.id ?? null) || (option?.templateVersion !== undefined && option.templateVersion !== saved?.templateVersion)) {
        throw new Error("Template changed");
      }
      onSaved(saved, transfer?.draft);
      setPreview(undefined);
    } catch {
      if (!controller.signal.aborted) setFeedback("We couldn’t confirm the change. Reopen the card to check its template.");
    } finally {
      if (write.current === controller) write.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const available: GalleryItem[] = options.state === "ready" ? options.items.flatMap((option) => {
    const layout = memoryLayout(option);
    return !option.kitTemplateId || layout ? [{ key: option.id, name: option.name, option, layout }] : [];
  }) : [];
  const knownIds = new Set(available.map(({ layout }) => layout?.id));
  const previews: GalleryItem[] = Object.entries(memoryKitNames).flatMap(([id, name]) => {
    const layout = memoryLayout({ kitTemplateId: id, templateVersion: 1 });
    return !knownIds.has(id) && layout ? [{ key: id, name, layout }] : [];
  });
  const fallback = current && !available.some(({ key }) => key === current.id)
    ? [{ key: current.id, name: current.name, option: current, layout: memoryLayout(current) }] : [];
  const choices = [...available, ...fallback, ...previews, ...(current ? [{ key: "default", name: "Default layout", option: null }] : [])];
  const letters: KeepsakeLetter[] = choices.map((item) => ({ ...item, previewOnly: !("option" in item) }));
  const selected = preview ?? choices.find(({ key }) => key === current?.id) ?? available[0];
  return <>
    {options.state === "loading" && <p role="status" className="mb-3 text-sm text-customer-muted">Checking available letters…</p>}
    {(options.state === "error" || options.state === "unavailable") && <div className="mb-3 flex flex-wrap items-center gap-3">
      <p role="status" className="text-sm text-customer-muted">Current template availability couldn’t be checked.</p>
      <Button type="button" variant="customer-tertiary" size="customer" onClick={refreshTemplates}>Try again</Button>
    </div>}
    <KeepsakeGallery items={letters} selected={selected?.key} disabled={pending} onSelect={(id) => {
      const item = choices.find(({ key }) => key === id);
      if (item) inspect(item);
    }}>
      {feedback && <p className="text-sm text-customer-error" role="alert">{feedback}</p>}
      {draftActions}
      {selected && (isCurrent(selected.option) ? (onContinue && <Button type="button" variant="customer-primary" size="customer" onClick={onContinue}>Personalize</Button>)
        : selected.option !== undefined && <Button type="button" variant="customer-primary" size="customer" disabled={locked || pending}
          pending={pending} pendingLabel="Applying…" onClick={() => {
            if (transferPosterDraft(getDraft(), selected.layout)?.omitted) setConfirmChange(selected);
            else void apply(selected);
          }}>
          {selected.option ? "Use this letter" : "Use default layout"}
        </Button>)}
    </KeepsakeGallery>
    <ConfirmLetterChange open={Boolean(confirmChange)} onOpenChange={(open) => { if (!open) setConfirmChange(undefined); }}
      onConfirm={() => { if (confirmChange) void apply(confirmChange); }} />
  </>;

}
