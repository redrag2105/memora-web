"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { z } from "zod";
import { ArrowLeft, Check, LayoutGrid, Scan } from "lucide-react";
import Image from "next/image";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { accountClient } from "@/lib/account-client";
import { memoryKitNames, memoryKitThumbnail, memoryLayout, type MemoryLayout } from "@/lib/memory-kit";
import { transferPosterDraft, type PosterDraft } from "@/lib/memory-poster-draft";
import { memoryTemplateList, memoryTemplateReceipt, type MemoryTemplate, type MemoryTemplateOption } from "@/lib/memory-templates";

const endpoint = "/api/account/memory/templates";
const availability = z.discriminatedUnion("available", [
  z.object({ available: z.literal(false) }),
  z.object({ available: z.literal(true), options: memoryTemplateList }),
]);
type Options = { state: "loading" | "unavailable" | "error" } | { state: "ready"; items: MemoryTemplateOption[] };
type GalleryItem = { key: string; name: string; layout?: MemoryLayout; option?: MemoryTemplateOption | null };
type Preview = { item: GalleryItem; omitted: number };

function TemplateImage({ item, large, eager }: { item: GalleryItem; large?: boolean; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const preview = item.option?.previewUrl;
  return <div className={`relative aspect-[3/4] overflow-hidden rounded-[.55rem] border border-ring-primary/12 bg-ring-background-warm ${large ? "mx-auto h-full max-h-[46rem] w-auto max-w-full" : "w-full"}`}
    style={{ backgroundColor: item.option?.theme.backgroundColor }}>
    {item.layout ? <Image src={memoryKitThumbnail(item.layout)} alt={large ? `Sample poster for ${item.name}` : ""} fill unoptimized
      loading={large || eager ? "eager" : "lazy"} sizes={large ? "(max-width: 520px) 90vw, 480px" : "(max-width: 640px) 44vw, 200px"} className="object-contain" />
      : preview && !failed ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={preview} alt={large ? `Sample poster for ${item.name}` : ""} width={480} height={640} loading={large || eager ? "eager" : "lazy"}
        decoding="async" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-contain" onError={() => setFailed(true)} />
      ) : <div className="absolute inset-[12%] grid place-content-center justify-items-center gap-2 border border-current/18 px-4 text-center text-sm text-customer-muted">
        <LayoutGrid size={22} aria-hidden />{large && "No sample image is available for this layout."}
      </div>}
  </div>;
}

export function MemoryTemplatePicker({ cardId, orderId, current, locked, initiallyOpen = false, getDraft, onSaved }: {
  cardId: string; orderId?: string; current: MemoryTemplate | null; locked?: boolean; initiallyOpen?: boolean;
  getDraft: () => PosterDraft | undefined;
  onSaved: (template: MemoryTemplate | null, draft?: PosterDraft) => void;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState<"available" | "preview">("available");
  const [options, setOptions] = useState<Options>({ state: "loading" });
  const [preview, setPreview] = useState<Preview>();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<string>();
  const write = useRef<AbortController | null>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const returnTile = useRef<string>(undefined);
  const lastScroll = useRef(0);
  useEffect(() => () => write.current?.abort(), []);
  useEffect(() => {
    if (!open) return;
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
  }, [open, reload]);

  useLayoutEffect(() => {
    if (!open || !scrollArea.current) return;
    scrollArea.current.scrollTop = preview ? 0 : lastScroll.current;
    if (preview) backButton.current?.focus({ preventScroll: true });
    else if (returnTile.current) {
      scrollArea.current.querySelector<HTMLButtonElement>(`[data-template-key="${CSS.escape(returnTile.current)}"]`)?.focus({ preventScroll: true });
    }
  }, [open, preview]);

  function refreshTemplates() {
    setOptions({ state: "loading" });
    setReload((value) => value + 1);
  }

  function inspect(item: GalleryItem) {
    returnTile.current = item.key;
    lastScroll.current = scrollArea.current?.scrollTop ?? 0;
    setFeedback(undefined);
    setPreview({ item, omitted: transferPosterDraft(getDraft(), item.layout)?.omitted ?? 0 });
  }

  function isCurrent(option: GalleryItem["option"]) {
    return Boolean(option && current?.id === option.id && current.templateVersion === option.templateVersion);
  }

  async function apply() {
    if (write.current || locked || !preview || preview.item.option === undefined || isCurrent(preview.item.option)) return;
    const { option, layout } = preview.item;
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
      setOpen(false);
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
  const items = tab === "available" ? available : previews;

  return <Dialog open={open} onOpenChange={(next) => {
    if (pending) return;
    if (next) {
      lastScroll.current = 0;
      returnTile.current = undefined;
      setTab("available");
      setPreview(undefined);
      setFeedback(undefined);
    }
    setOpen(next);
  }}>
    <DialogTrigger asChild>
      <Button type="button" variant="customer-secondary" size="customer" disabled={pending || locked}>
        <LayoutGrid size={16} aria-hidden /> Browse templates
      </Button>
    </DialogTrigger>
    <DialogContent appearance="customer" className={`flex max-w-[min(94vw,56rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(94vw,56rem)] sm:p-0 ${preview ? "h-[calc(100dvh-1.5rem)] sm:h-[calc(100dvh-2rem)]" : "h-[min(90dvh,54rem)]"}`}>
      <header className="shrink-0 border-b border-ring-primary/12 bg-ring-background-warm px-4 py-2.5 pr-12 sm:px-7 sm:pr-14">
        {preview && <Button ref={backButton} type="button" variant="customer-tertiary" size="customer" className="mb-1 min-h-9 px-0"
          disabled={pending} onClick={() => { setPreview(undefined); setFeedback(undefined); }}><ArrowLeft aria-hidden /> Back to templates</Button>}
        <DialogTitle className="font-serif text-3xl font-normal text-ring-primary">{preview?.item.name ?? "Find your template"}</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-customer-muted">{preview ? "Template sample" : "Choose a design for your photos and words."}</DialogDescription>
        {!preview && options.state === "ready" && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Template availability">
          <Button type="button" variant="customer-secondary" size="customer" aria-pressed={tab === "available"}
            onClick={() => { lastScroll.current = 0; if (scrollArea.current) scrollArea.current.scrollTop = 0; setTab("available"); }}
            className="aria-pressed:border-ring-primary aria-pressed:bg-ring-primary aria-pressed:text-white">Available ({available.length})</Button>
          {previews.length > 0 && <Button type="button" variant="customer-secondary" size="customer" aria-pressed={tab === "preview"}
            onClick={() => { lastScroll.current = 0; if (scrollArea.current) scrollArea.current.scrollTop = 0; setTab("preview"); }}
            className="aria-pressed:border-ring-primary aria-pressed:bg-ring-primary aria-pressed:text-white">Preview only ({previews.length})</Button>}
        </div>}
      </header>
      <div ref={scrollArea} data-lenis-prevent data-memory-template-scroll="" role="region" tabIndex={0}
        aria-label={preview ? "Large template preview" : "Template gallery"} aria-busy={options.state === "loading"}
        className={`min-h-0 flex-1 px-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] sm:px-7 ${preview
          ? "overflow-hidden bg-[#eae3d7] py-2 [container-type:size] sm:py-3"
          : "touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain pb-5"}`}>
        {preview ? <div className="grid h-full place-items-center [&>div]:h-auto [&>div]:w-[min(100cqw,75cqh,34.5rem)]"><TemplateImage key={preview.item.key} item={preview.item} large eager /></div> : <>
          {options.state === "loading" && <div role="status" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <span className="sr-only">Loading templates…</span>
            {Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-2">
              <Skeleton className="block aspect-[3/4] w-full" /><Skeleton className="block h-5 w-3/4" />
            </div>)}
          </div>}
          {options.state === "error" && <div className="mt-4 flex flex-wrap items-center gap-3">
            <p role="alert" className="text-sm text-destructive">Templates could not be loaded.</p>
            <Button type="button" variant="customer-tertiary" size="customer" onClick={refreshTemplates}>Try again</Button>
          </div>}
          {options.state === "unavailable" && <p role="status" className="mt-4 text-sm text-customer-muted">Templates are temporarily unavailable.</p>}
          {options.state === "ready" && <>
            {tab === "preview" && <p className="mt-4 text-sm text-customer-muted">These designs are available to preview while Memora prepares them for editing.</p>}
            {items.length === 0 && <p role="status" className="mt-4 text-sm text-customer-muted">No templates are available to edit right now.</p>}
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-5">
              {items.map((item, index) => <li key={item.key} className="min-w-0">
                <button type="button" className="group w-full rounded-[.66rem] text-left motion-safe:transition-transform active:scale-[.98]"
                  aria-label={`Preview ${item.name}`} data-template-key={item.key} onClick={() => inspect(item)}>
                  <div className="relative rounded-[.66rem] border border-transparent group-hover:border-ring-accent">
                    <TemplateImage item={item} eager={index < 4} />
                    <span className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-ring-primary text-white">
                      {isCurrent(item.option) ? <Check size={15} aria-hidden /> : <Scan size={14} aria-hidden />}
                    </span>
                  </div>
                  <span className="mt-2 block wrap-anywhere font-semibold">{item.name}</span>
                  {isCurrent(item.option) && <span className="mt-1 block text-xs text-customer-muted">Current template</span>}
                </button>
              </li>)}
            </ul>
            {tab === "available" && current && <Button type="button" variant="customer-tertiary" size="customer" className="mt-4"
              data-template-key="default" onClick={() => inspect({ key: "default", name: "Default layout", option: null })}>Default layout</Button>}
          </>}
          {feedback && <p className="mt-3 text-sm text-destructive" role="alert">{feedback}</p>}
        </>}
      </div>
      {preview && <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-ring-primary/12 bg-customer-surface px-4 py-3 sm:px-7">
        <div className="max-w-lg text-sm text-customer-muted">
          {feedback ? <p role="alert" className="text-destructive">{feedback}</p>
            : isCurrent(preview.item.option) ? "You’re already using this template."
              : preview.item.option === undefined ? "Available to preview."
                : preview.omitted > 0 ? "Edits to fields or photos this layout doesn’t have will be left out."
                  : preview.item.option === null ? "The default layout shows your saved memories." : "Matching text and photos carry over."}
        </div>
        {preview.item.option !== undefined && !isCurrent(preview.item.option) &&
          <Button type="button" variant="customer-primary" size="customer" disabled={locked || pending} pending={pending}
            pendingLabel="Applying…" onClick={() => void apply()}>{preview.item.option ? "Use this template" : "Use default layout"}</Button>}
      </footer>}
    </DialogContent>
  </Dialog>;
}
