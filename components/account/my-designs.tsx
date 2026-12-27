"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Ellipsis, Gem, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfiguredDesignThumbnail, type DesignThumbnailFrame } from "@/components/cart/configured-design-thumbnail";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStudioOwner, verifyStudioAccount } from "@/components/shop/designer/use-studio-owner";
import { accountSignInHref } from "@/lib/account-destination";
import { deleteOriginalDesign, listOriginalDesigns, originalDesignDisplayTitle } from "@/lib/catalog/original-design-draft";
import { originalMaterialLabel, selectedOriginalEngravings } from "@/lib/catalog/original-shape-session";
import { originalShapeModelPath } from "@/lib/catalog/shape-generation";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { publicRingPackageNames } from "@/lib/catalog/public-catalog";
import { describeCartDesign, designCatalogUrl, designPreviewKey, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { creativeTopics, emptyCreative, presetDesignRequests } from "@/lib/catalog/atelier-creative-state";
import { deleteSavedPresetDesign, initialRingId, listSavedPresetDesigns } from "@/lib/catalog/studio-draft";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { useCollectionEntry } from "@/components/page-transition-layer";
import { restorePageScroll } from "@/components/landing/lenis-scroll-bridge";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountLineTabs } from "./account-line-tabs";
import { MyDesignsSkeleton } from "./my-designs-loading";
import styles from "./my-designs.module.css";

const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const href = "/account/designs";
const filters = ["All designs", "Drafts", "Requests", "Quoted"] as const;
type Filter = typeof filters[number];
const filterOptions = filters.map((filter) => [filter, filter] as const);
const viewKey = (owner: string) => `memora:my-designs-view:${owner}`;
const historyKey = "memoraDesignLibrary";
const singlePane = "(width < 64rem)";
type LibraryView = { owner: string; filter: Filter; scroll: number; id?: string; detail?: boolean; detailScroll?: number };

function readLibraryView(owner: string, restore: boolean, explicitReturn: boolean): LibraryView {
  const empty = { owner, filter: "All designs", scroll: 0 } as const;
  try {
    const local = JSON.parse(sessionStorage.getItem(viewKey(owner)) ?? "{}");
    const entry = history.state?.[historyKey];
    const value = restore && !explicitReturn && entry?.owner === owner ? entry : local;
    const filter = filters.find((filter) => filter === value?.filter) ?? empty.filter;
    if (!restore) return { ...empty, filter };
    return {
      owner, filter, scroll: Number.isFinite(value?.scroll) ? Math.max(0, value.scroll) : 0,
      id: typeof value?.id === "string" ? value.id : undefined,
      detail: value?.detail === true,
      detailScroll: Number.isFinite(value?.detailScroll) ? Math.max(0, value.detailScroll) : undefined,
    };
  } catch {
    return empty;
  }
}

function rememberLibraryView(view: LibraryView, currentEntry: boolean) {
  try { sessionStorage.setItem(viewKey(view.owner), JSON.stringify(view)); } catch { /* Storage is optional. */ }
  if (currentEntry) {
    try { history.replaceState({ ...history.state, [historyKey]: view }, ""); } catch { /* Navigation remains available. */ }
  }
}

function subscribeToPane(change: () => void) {
  const media = window.matchMedia(singlePane);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

const readSinglePane = () => window.matchMedia(singlePane).matches;
const isLocalFilter = (filter: Filter) => filter === "All designs" || filter === "Drafts";

type Draft = {
  lifecycle: "draft";
  id: string;
  title: string;
  origin: "From idea" | "From preset";
  designType: "Custom" | "Preset";
  updatedAt: number;
  saved: boolean;
  preview?: DesignPreviewDescriptor;
  privateShape?: { key: string; modelUrl: string; metalColor: string };
  referencePreview?: boolean;
  references?: { label: string; design: DesignPreviewDescriptor }[];
  href: string;
  details: { label: string; value: string }[];
  remove: () => boolean;
};

function readDesigns(storage: Storage, owner: string): Draft[] {
  const original = listOriginalDesigns(storage, owner).map(({ id, draft, updatedAt, savedAt }): Draft => {
    const session = draft.shapeSession;
    const revisionIndex = session?.attempts.findIndex((attempt) => attempt.id === session.selectedId) ?? -1;
    const selected = session?.attempts[revisionIndex];
    const configuration = session?.selectedId ? session.configurations[session.selectedId] : undefined;
    const material = (configuration && originalMaterialLabel(configuration)) || draft.material;
    const stones = configuration?.placements.map(({ stone }) => stone.label) ?? [];
    const requestedStone = configuration?.gemstonePreference?.stone.label;
    const modelUrl = selected?.designId === id && selected.artifact?.kind === "generated-glb" ? originalShapeModelPath(selected) : undefined;
    const services = configuration && selectedOriginalEngravings(configuration);
    return {
      id: `original:${id}`, title: originalDesignDisplayTitle(draft), origin: "From idea", designType: "Custom", lifecycle: "draft",
      updatedAt, href: `/design/new/${id}?entry=designs`, saved: Boolean(savedAt),
      privateShape: modelUrl && selected ? { key: JSON.stringify([owner, id, selected.artifact, material]), modelUrl,
        metalColor: metalPreviewColor(material ?? "White Gold") } : undefined,
      details: [
        { label: "Shape", value: selected ? `Revision ${revisionIndex + 1} · ${selected.artifact?.kind === "fixture-glb" ? "Sample shape" : "Selected shape"}` : "No shape selected" },
        { label: "Material", value: material || "Open decision" },
        { label: "Gemstones", value: [stones.length > 0 && `${stones.join(", ")} · Placed in preview`,
          requestedStone && `${requestedStone} · Requested for jeweler review`].filter(Boolean).join("\n") ||
          (configuration?.gemstoneChoice === "none" ? "None" : "Open decision") },
        { label: "Ring size", value: configuration?.size || draft.size || "Open decision" },
        { label: "Personalization", value: services?.map((service) => ({ FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave", TEXT: "Text" })[service]).join(", ") ||
          (services ? "None" : "Open decision") },
      ],
      remove: () => deleteOriginalDesign(storage, owner, id, updatedAt),
    };
  });
  const preset = listSavedPresetDesigns(storage, owner).map(({ design, scope, record }): Draft => {
    const { updatedAt, workspace, savedAt } = record;
    const reference = workspace.rings.find(({ id }) => id === initialRingId);
    const active = workspace.rings.find(({ id }) => id === workspace.active) ?? reference;
    const query = new URLSearchParams({ preset: "1", design, entry: "designs", ...(reference?.chapter && { collection: reference.chapter }) });
    const requests = (id: string) => presetDesignRequests(workspace.creativeByRing?.[id] ?? emptyCreative).applied;
    const custom = workspace.rings.some((ring) => ring.kind === "design" && requests(ring.id).length > 0);
    const descriptors = workspace.rings.flatMap((ring, index) => {
      const design = ring.templateId && ring.configuration && describeCartDesign({ templateId: ring.templateId }, ring.configuration.variantId,
        ring.configuration.stones.map(({ optionId, ...stone }) => ({ ...stone, gemstoneOptionId: optionId })));
      return design ? [{ id: ring.id, label: workspace.rings.length > 1 ? `Ring ${index + 1} · ` : "", design }] : [];
    });
    return {
      id: `preset:${scope.templateId}:${design}`, title: workspace.title ?? "Preset ring design", origin: "From preset", updatedAt, lifecycle: "draft",
      designType: custom ? "Custom" : "Preset",
      href: `/design/${scope.templateId}?${query}`,
      saved: Boolean(savedAt),
      preview: descriptors.find(({ id }) => id === active?.id)?.design,
      referencePreview: custom,
      references: descriptors,
      details: workspace.rings.flatMap((ring, index) => {
        const label = workspace.rings.length > 1 ? `Ring ${index + 1} · ` : "";
        if (!ring.configuration) return [{ label: label + "Shopping bag", value: "Bag reference saved" }];
        const { size, package: engraving, includeMemory, textEngraving } = ring.configuration;
        return [
          { label: label + (custom ? "Reference ring size" : "Ring size"), value: size || "Open decision" },
          { label: label + "Personalization", value: [engraving && (engraving !== "NONE" || !textEngraving) && publicRingPackageNames[engraving], textEngraving && "Text engraving", includeMemory && "Digital Memory preview"]
            .filter(Boolean).join(" · ") || "Open decision" },
          ...requests(ring.id).map((note, index) => ({ label: `${label}Request ${index + 1} · ${note.topic ? creativeTopics[note.topic] : "Custom"}`,
            value: [note.text, note.size && note.text !== `Requested size: ${note.size}` && `Requested size ${note.size}`, note.placement].filter(Boolean).join(" · ") })),
        ];
      }),
      remove: () => deleteSavedPresetDesign(storage, scope, updatedAt),
    };
  });
  return [...original, ...preset].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function MyDesigns() {
  const entry = useCollectionEntry();
  const query = useSearchParams().toString();
  const explicitReturn = new URLSearchParams(query).get("resume") === "1";
  const { owner, checking, failed, retry } = useStudioOwner(true);
  const accountOwner = owner?.accountId && owner.key;
  const compact = useSyncExternalStore(subscribeToPane, readSinglePane, () => false);
  const [deleting, setDeleting] = useState<{ owner: string; id: string; updatedAt: number }>();
  const [data, setData] = useState<{ owner: string; drafts: Draft[] | null }>();
  const [refresh, setRefresh] = useState(0);
  const [view, setView] = useState<LibraryView>();
  const [frames, setFrames] = useState<Record<string, DesignThumbnailFrame>>({});
  const [outgoing, setOutgoing] = useState<{ owner: string; draft: Draft; frame?: DesignThumbnailFrame }>();
  const list = useRef<HTMLUListElement>(null);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  const lastScroll = useRef({ list: 0, detail: undefined as number | undefined });
  const initialized = useRef<{ owner: string; query: string }>(undefined);
  const restored = useRef<LibraryView>(undefined);
  const lastPane = useRef({ compact, selected: undefined as string | undefined });
  const queuedAction = useRef<{ row?: string; focus?: "detail" | "row"; scroll?: "detail" | "list" }>(undefined);
  const ready = Boolean(!checking && !failed && accountOwner && view?.owner === accountOwner && data?.owner === accountOwner && data.drafts);
  const filter = view?.filter ?? "All designs";
  const previewDraft = ready && view?.id ? data?.drafts?.find(({ id }) => id === view.id) : undefined;
  const selected = view?.detail && isLocalFilter(filter) ? previewDraft : undefined;

  useEffect(() => {
    if (!accountOwner || checking || failed || (initialized.current?.owner === accountOwner && initialized.current.query === query)) return;
    const frame = requestAnimationFrame(() => {
      const startedFromHistory = performance.getEntriesByType("navigation").some((navigation) => {
        const { type } = navigation as PerformanceNavigationTiming;
        return (type === "reload" || type === "back_forward") && navigation.name === location.href;
      });
      const restoreEntry = history.state?.[historyKey]?.owner === accountOwner && (entry === "restore" || startedFromHistory);
      initialized.current = { owner: accountOwner, query };
      setView(readLibraryView(accountOwner, explicitReturn || restoreEntry, explicitReturn));
    });
    return () => cancelAnimationFrame(frame);
  }, [accountOwner, checking, failed, query, explicitReturn, entry]);

  useEffect(() => {
    if (!accountOwner || checking || failed) return;
    const sync = () => {
      try { setData({ owner: accountOwner, drafts: readDesigns(localStorage, accountOwner) }); }
      catch { setData({ owner: accountOwner, drafts: null }); }
    };
    const frame = requestAnimationFrame(sync);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("focus", sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("focus", sync);
    };
  }, [accountOwner, checking, failed, refresh]);

  function scrollToPreview() {
    if (!panel.current) return;
    const offset = parseFloat(getComputedStyle(panel.current).scrollMarginTop) || 0;
    restorePageScroll(window.scrollY + panel.current.getBoundingClientRect().top - offset);
  }

  useLayoutEffect(() => {
    if (!ready || !view) return;
    const previous = lastPane.current;
    lastPane.current = { compact, selected: selected?.id };
    if (selected && previous.selected && previous.compact !== compact) {
      if (compact) {
        listScroll.current = window.scrollY;
        scrollToPreview();
        heading.current?.focus({ preventScroll: true });
      } else restorePageScroll(listScroll.current);
    }
    if (compact && previous.selected && !selected && !queuedAction.current) restorePageScroll(listScroll.current);
    if (!queuedAction.current && restored.current !== view) {
      listScroll.current = view.scroll;
      if (compact && selected) {
        if (view.detailScroll !== undefined) restorePageScroll(view.detailScroll);
        else scrollToPreview();
      } else restorePageScroll(view.scroll);
    }
    const action = queuedAction.current;
    queuedAction.current = undefined;
    restored.current = view;
    if (action?.scroll === "detail" && compact && selected) scrollToPreview();
    if (action?.scroll === "list") restorePageScroll(listScroll.current);
    if (action?.focus === "detail") heading.current?.focus({ preventScroll: true });
    if (action?.focus === "row") {
      const row = action.row && list.current?.querySelector<HTMLElement>(`[data-draft-select="${CSS.escape(action.row)}"]`);
      (row || filtersRef.current?.querySelector<HTMLElement>("[aria-pressed=true]"))?.focus({ preventScroll: true });
    }
  }, [compact, ready, view, selected]);

  function checkpoint(currentEntry = true) {
    if (!ready || !view) return;
    const scrollingDetail = Boolean(compact && selected);
    if (currentEntry) {
      const top = window.scrollY;
      lastScroll.current = scrollingDetail ? { list: listScroll.current, detail: top } : { list: top, detail: undefined };
    }
    rememberLibraryView({ owner: view.owner, filter: view.filter, id: selected?.id, detail: Boolean(selected),
      scroll: lastScroll.current.list, detailScroll: lastScroll.current.detail }, currentEntry);
  }

  const checkpointEvent = useEffectEvent(checkpoint);
  useEffect(() => {
    if (!ready) return;
    const locationAtEntry = location.href;
    let timer = 0;
    const currentEntry = () => location.href === locationAtEntry;
    const persist = () => {
      if (currentEntry()) checkpointEvent();
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(persist, 160);
    };
    const onPop = () => {
      if (!currentEntry()) checkpointEvent(false);
    };
    const onLink = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (link && !event.defaultPrevented) persist();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", persist);
    window.addEventListener("popstate", onPop);
    document.addEventListener("click", onLink, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", persist);
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("click", onLink, true);
    };
  }, [query, ready]);
  useEffect(() => { if (ready) checkpointEvent(); }, [ready, view, compact, selected?.id]);

  function closePreview() {
    if (!selected || !view) return;
    queuedAction.current = { row: selected.id, focus: "row", scroll: compact ? "list" : undefined };
    setOutgoing(undefined);
    setView({ ...view, detail: false });
  }

  const closeOnEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || deleting ||
        (event.target instanceof HTMLElement && event.target.closest('[role="menu"], [role="alertdialog"]'))) return;
    event.preventDefault();
    closePreview();
  });
  useEffect(() => {
    if (!selected) return;
    const keydown = (event: KeyboardEvent) => closeOnEscape(event);
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [selected]);

  if (checking) return <MyDesignsSkeleton />;
  if (failed) return <div className="grid justify-items-start gap-3 py-6">
    <p role="alert">Your account couldn’t be verified.</p>
    <Button type="button" variant="customer-secondary" size="customer" onClick={retry}>Try again</Button>
  </div>;
  if (!owner?.accountId) return <div className="grid justify-items-start gap-3 py-6">
    <p className="text-customer-muted">Sign in to view designs saved for your account on this device.</p>
    <Button asChild variant="customer-primary" size="customer"><StorefrontLink href={accountSignInHref(href)}>Sign in</StorefrontLink></Button>
  </div>;
  if (data?.owner !== owner.key || view?.owner !== owner.key) return <MyDesignsSkeleton />;
  if (!data.drafts) return <div className="grid justify-items-start gap-3 py-6">
    <p role="alert">Designs saved on this device couldn’t be read.</p>
    <Button type="button" variant="customer-secondary" size="customer" onClick={() => setRefresh((value) => value + 1)}>Try again</Button>
  </div>;

  const drafts = filter === "Drafts" ? data.drafts.filter(({ lifecycle }) => lifecycle === "draft") : data.drafts;
  const removal = deleting?.owner === owner.key ? data.drafts.find(({ id, updatedAt }) => id === deleting.id && updatedAt === deleting.updatedAt) : undefined;
  const previewExpanded = Boolean(selected);
  const fading = outgoing?.owner === owner.key && selected ? outgoing : undefined;
  const remember = () => checkpoint();
  const askToDelete = (draft: Draft) => setDeleting({ owner: owner.key, id: draft.id, updatedAt: draft.updatedAt });
  function openPreview(id: string, keyboard = false) {
    if (!view || selected?.id === id) return;
    if (!selected) listScroll.current = window.scrollY;
    setOutgoing(selected && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? { owner: view.owner, draft: selected, frame: frames[thumbnailKey(selected)] } : undefined);
    queuedAction.current = { focus: compact || keyboard ? "detail" : undefined, scroll: "detail" };
    setView({ ...view, id, detail: true });
  }
  function changeFilter(next: Filter) {
    if (!view || next === filter) return;
    const keep = isLocalFilter(next) && Boolean(selected);
    if (!keep) listScroll.current = 0;
    if (!keep) setOutgoing(undefined);
    queuedAction.current = { scroll: keep ? undefined : "list" };
    setView({ ...view, filter: next, detail: keep });
  }
  return <>
    <div ref={filtersRef} className={cn(styles.filters, "mb-4 border-b border-customer-border/60")}>
      <AccountLineTabs label="Filter designs" options={filterOptions} value={filter} onChange={changeFilter} />
    </div>
    {!isLocalFilter(filter) ? <p role="status" className="py-8 text-customer-muted">
      {filter === "Requests" ? "Online quotation requests are currently unavailable." : "Online quotation records are currently unavailable."}
    </p> : !drafts.length ? <p className="py-8 text-customer-muted">You don’t have any drafts on this device yet.</p> :
      <div className={styles.workspace} data-my-designs-workspace="" data-open={previewExpanded || undefined}>
        <ul ref={list} className={cn(styles.list, "divide-y divide-customer-border/50")} aria-label="Design drafts" inert={compact && previewExpanded}>
          {drafts.map((draft) => {
            const active = selected?.id === draft.id;
            const frameKey = thumbnailKey(draft);
            return <li key={draft.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-x-4 sm:py-4">
              <button data-draft-select={draft.id} type="button" aria-expanded={active} aria-controls={active ? "design-preview" : undefined}
                aria-label={`Preview ${draft.title}`} className={cn(customerUi.focus, "flex w-full min-w-0 items-center gap-3 rounded-(--radius-action) px-1.5 py-1.5 text-left hover:bg-customer-disabled/35 sm:gap-5 sm:px-2",
                  "sm:min-h-28", active && "bg-customer-disabled/60 shadow-[inset_2px_0_0_var(--memora-navy)]")}
                onClick={(event) => openPreview(draft.id, event.detail === 0)}>
                <ConfiguredDesignThumbnail key={frameKey} design={draft.preview} privateShape={draft.privateShape} priority={view.id === draft.id}
                  className="w-16 rounded-(--radius-action) sm:w-24" onFrame={(frame) => {
                    setFrames((previous) => previous[frameKey]?.url === frame.url && previous[frameKey]?.pending === frame.pending
                      ? previous : { ...previous, [frameKey]: frame });
                  }} />
                <span className="grid min-w-0 gap-1">
                  <span className="line-clamp-2 font-serif text-xl leading-tight font-medium wrap-anywhere sm:text-2xl lg:text-[1.75rem]">{draft.title}</span>
                  <span className="text-xs leading-tight text-customer-muted sm:text-sm">{draft.designType} · {draft.origin}</span>
                  <span className="flex flex-wrap items-baseline gap-x-2 text-xs leading-tight">
                    <span className="font-semibold">{draftStatus(draft)}</span>
                    <time className="text-customer-muted" dateTime={new Date(draft.updatedAt).toISOString()}>{date.format(draft.updatedAt)}</time>
                  </span>
                </span>
              </button>
              <Button asChild variant="customer-secondary" size="customer-sm" className={cn(styles.resume, touchTarget, "col-start-1 row-start-2 ml-[4.875rem] w-fit sm:col-start-2 sm:row-start-1 sm:ml-0")}>
                <StorefrontLink href={draft.href} onNavigate={remember}>Continue designing</StorefrontLink>
              </Button>
              <DraftMenu title={draft.title} className="col-start-2 row-start-1 sm:col-start-3"
                onView={() => openPreview(draft.id)} onDelete={() => askToDelete(draft)} />
            </li>;
          })}
        </ul>
        <div className={styles.rail} inert={!previewExpanded}>
          {previewDraft && <aside ref={panel} className={styles.preview} id="design-preview" aria-labelledby="design-preview-title" data-lenis-prevent>
            <div className="mb-4 flex items-center justify-between gap-2 lg:hidden">
              <Button type="button" variant="customer-secondary" size="customer" className="w-fit" onClick={closePreview}>
                <ArrowLeft aria-hidden /> Back to My Designs
              </Button>
              <DraftMenu title={previewDraft.title} onDelete={() => askToDelete(previewDraft)} />
            </div>
            <div className="relative border border-customer-border/55 bg-customer-elevated">
              <Button type="button" variant="customer-icon" size="customer-icon-sm" className={cn(touchTarget, "absolute top-2 right-2 z-10 hidden lg:inline-flex")}
                aria-label="Close preview" onClick={closePreview}><X aria-hidden /></Button>
              <DesignPreview key={previewDraft.id} draft={previewDraft} frame={frames[thumbnailKey(previewDraft)]} heading={heading} remember={remember} />
              {fading && <div key={fading.draft.id} className={styles.outgoing} aria-hidden="true" inert
                onAnimationEnd={(event) => {
                  if (event.target === event.currentTarget) setOutgoing((current) => current === fading ? undefined : current);
                }}>
                <DesignPreview draft={fading.draft} frame={fading.frame} remember={remember} leaving />
              </div>}
            </div>
          </aside>}
        </div>
      </div>}
    <StandardConfirmation open={Boolean(removal)} onOpenChange={(open) => { if (!open) setDeleting(undefined); }}
      title="Delete this draft?" description="This removes the saved Studio draft from this device. Your shopping bag and orders stay as they are."
      cancelLabel="Keep draft" confirmLabel="Delete draft" destructive cancelVariant="customer-secondary" confirmVariant="customer-destructive"
      failureMessage="This draft may have changed or couldn’t be deleted. Try again."
      onCloseAutoFocus={(event) => {
        if (removal && !list.current?.querySelector(`[data-draft-select="${CSS.escape(removal.id)}"]`)) {
          event.preventDefault();
          filtersRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus({ preventScroll: true });
        }
      }}
      onConfirm={async () => {
        if (!removal) return false;
        await verifyStudioAccount(owner, AbortSignal.timeout(10_000));
        const removed = removal.remove();
        if (removed && selected?.id === removal.id) closePreview();
        setRefresh((value) => value + 1);
        return removed;
      }} />
  </>;
}

const touchTarget = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";
const draftStatus = (draft: Draft) => draft.saved ? "Saved draft" : "Recovery draft";
const thumbnailKey = (draft: Draft) => draft.privateShape?.key ??
  JSON.stringify([draft.id, draft.preview ? designPreviewKey(draft.preview) : null]);

function DraftMenu({ title, className, onView, onDelete }: { title: string; className?: string; onView?: () => void; onDelete: () => void }) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button type="button" variant="customer-icon" size="customer-icon-sm" className={cn(touchTarget, className)}
        aria-label={`Options for ${title}`}><Ellipsis aria-hidden /></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {onView && <DropdownMenuItem onSelect={onView}>View design</DropdownMenuItem>}
      <DropdownMenuItem variant="destructive" onSelect={onDelete}>Delete draft</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}

function DesignPreview({ draft, frame, heading, remember, leaving = false }: {
  draft: Draft; frame?: DesignThumbnailFrame; heading?: RefObject<HTMLHeadingElement | null>; remember: () => void; leaving?: boolean;
}) {
  const caption = draft.privateShape ? "Selected shape study" : draft.referencePreview ? "Preset reference" : "Selected configuration";
  const pending = frame?.pending ?? Boolean(draft.privateShape || draft.preview);
  return <div className={leaving ? undefined : styles.previewContent} data-design-preview-content={leaving ? undefined : ""}>
    <figure className="grid min-h-42 place-items-center gap-1 bg-(--memora-ivory) px-6 pt-4 pb-3 sm:min-h-52 lg:min-h-58">
      <div className="relative grid aspect-square w-36 max-w-full place-items-center sm:w-44 lg:w-48">
        {frame?.url ? <Image src={frame.url} alt={caption} fill unoptimized sizes="192px" className="object-contain mix-blend-multiply" />
          : pending ? <Skeleton className="size-3/4 rounded-(--radius-action)" />
            : <Gem className="size-8 text-customer-muted" strokeWidth={1.2} aria-hidden />}
      </div>
      <figcaption className="text-center text-xs text-customer-muted">{frame?.url ? caption : pending ? "Loading preview…" : "Preview unavailable"}</figcaption>
    </figure>
    <section className="bg-(--memora-navy) px-5 py-5 text-txt-inverse sm:px-7 sm:py-6">
      <p className="mb-2 text-sm text-txt-inverse/85">{draft.designType} · {draft.origin}</p>
      <h2 ref={heading} id={leaving ? undefined : "design-preview-title"} tabIndex={leaving ? undefined : -1} className="font-serif text-3xl leading-tight font-medium wrap-anywhere sm:text-4xl">
        {draft.title}
      </h2>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold">{draftStatus(draft)}</span>
        <time className="text-txt-inverse/80" dateTime={new Date(draft.updatedAt).toISOString()}>{date.format(draft.updatedAt)}</time>
      </div>
      {leaving ? <span className="mt-5 inline-block h-11" /> :
        <Button asChild variant="customer-inverse" size="customer" className="mt-5 w-fit">
          <StorefrontLink href={draft.href} onNavigate={remember}>Continue designing</StorefrontLink>
        </Button>}
    </section>
    {!leaving && <details className="bg-customer-surface px-5 py-1 sm:px-7">
      <summary className={cn(customerUi.disclosure, customerUi.focus)}>Design details</summary>
      <dl className="divide-y divide-customer-border pb-4 text-left">
        {draft.references?.map(({ label, design }) => <CatalogReferenceDetails key={label} label={label} design={design} reference={draft.referencePreview} />)}
        {draft.details.map(({ label, value }) => <DesignDetailRow key={label} label={label} value={value} />)}
      </dl>
    </details>}
  </div>;
}

function DesignDetailRow({ label, value }: { label: string; value: string }) {
  return <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
    <dt className="text-sm text-customer-muted">{label}</dt><dd className="min-w-0 whitespace-pre-wrap wrap-anywhere text-sm font-medium">{value}</dd>
  </div>;
}

function CatalogReferenceDetails({ label, design, reference }: { label: string; design: DesignPreviewDescriptor; reference?: boolean }) {
  const request = useCatalogRequest(designCatalogUrl(design));
  const result = studioRingSchema.safeParse(request.data).data;
  const catalog = result?.templateId === design.templateId ? result : undefined;
  const material = catalog?.variants.find(({ id }) => id === design.variantId)?.materialName;
  const gems = design.stones.map(({ optionId, certified, slotNumber }) => (certified ? catalog?.certifiedOptions : catalog?.standardStones)
    ?.find((option) => option.variantId === design.variantId && option.optionId === optionId && option.slotNumber === slotNumber)?.name);
  return <>
    {catalog && <DesignDetailRow label={`${label}Source preset`} value={catalog.name} />}
    <DesignDetailRow label={`${label}${reference ? "Reference material" : "Material"}`} value={material ?? (request.loading ? "Loading…" : "Catalog details unavailable")} />
    <DesignDetailRow label={`${label}${reference ? "Reference gemstones" : "Gemstones"}`}
      value={gems.length ? gems.every(Boolean) ? gems.join(", ") : `${gems.length} selected` : "None selected"} />
  </>;
}
