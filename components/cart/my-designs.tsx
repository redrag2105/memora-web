"use client";

import { myDesignsHref } from "@/lib/my-designs-location";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type Dispatch, type RefObject, type SetStateAction } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, ChevronRight, Ellipsis, Folder, Gem, Info, Maximize2, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import { ConfiguredDesignThumbnail, type DesignThumbnailFrame } from "@/components/cart/configured-design-thumbnail";
import { OperationalDialog, StandardConfirmation } from "@/components/ui/folio-dialogs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { sameStudioOwner, useStudioOwner, type StudioOwner } from "@/components/shop/designer/use-studio-owner";
import { withCurrentAccountSession } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { canDuplicateDeviceDesign, canManageDeviceDesign, deleteDeviceDesign, designInScope, designOrderHref, deviceDesignPresentation,
  duplicateDeviceDesign, readDeviceDesignLibrary, renameDeviceDesign } from "@/lib/catalog/design-library";
import { designPageNumbers, designPageSize, designResultsPage, partitionDesignResults, searchableDesignText } from "@/lib/catalog/design-library-results";
import { originalDesignDisplayTitle, originalDesignTitleLimit } from "@/lib/catalog/original-design-draft";
import { originalMaterialLabel, selectedOriginalEngravings } from "@/lib/catalog/original-shape-session";
import { originalShapeModelPath } from "@/lib/catalog/shape-generation";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { publicRingPackageNames } from "@/lib/catalog/public-catalog";
import { describeCartDesign, designCatalogUrl, designPreviewKey, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { creativeTopics } from "@/lib/catalog/atelier-creative-state";
import { initialRingId } from "@/lib/catalog/studio-draft";
import { cachedCatalogRead, useCatalogRequest } from "@/components/collection/use-catalog-request";
import { customDossierReadiness } from "@/lib/catalog/custom-dossier";
import { commerceLabels, matchProgress, effectiveProgress, type DesignProgress } from "@/lib/catalog/design-progress";
import { DesignNextStep } from "@/components/account/design-next-step";
import { useDesignProgress } from "@/components/account/use-design-progress";
import { DesignTheatre, type TheatreEntry } from "./design-theatre";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { useCollectionEntry } from "@/components/page-transition-layer";
import { restorePageScroll } from "@/components/landing/lenis-scroll-bridge";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountLineTabs } from "@/components/account/account-line-tabs";
import { MyDesignsSkeleton } from "./my-designs-loading";
import { OrderSelect } from "@/components/account/orders/order-fields";
import styles from "./my-designs.module.css";
import commerce from "@/components/ui/luminous-commerce.module.css";

const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const scopes = { "All designs": "all", "In progress": "in-progress", "Ordered designs": "ordered" } as const;
type Filter = keyof typeof scopes;
const filters = Object.keys(scopes) as Filter[];
const filterOptions = filters.map((filter) => [filter, filter] as const);
const viewKey = (owner: string) => `memora:my-designs-view:${owner}`;
const historyKey = "memoraDesignLibrary";
const singlePane = "(width < 1160px)";
const sortOptions = { recent: "Recently updated", oldest: "Oldest updated", name: "Name A–Z" } as const;
const nameOrder = new Intl.Collator(["vi", "en"], { sensitivity: "base", numeric: true });
type LibraryView = { owner: string; filter: Filter; scroll: number; search?: string; sort?: keyof typeof sortOptions;
  type?: "Preset" | "Custom"; status?: Draft["presentation"]["status"]; page?: number; id?: string; detail?: boolean; detailScroll?: number; attentionExpanded?: boolean };

function readLibraryView(owner: string, restore: boolean, explicitReturn: boolean): LibraryView {
  const empty = { owner, filter: "All designs", scroll: 0 } as const;
  try {
    const local = JSON.parse(sessionStorage.getItem(viewKey(owner)) ?? "{}");
    const entry = history.state?.[historyKey];
    const value = restore && !explicitReturn && entry?.owner === owner ? entry : local;
    const filter = filters.find((filter) => filter === value?.filter) ?? empty.filter;
    if (!restore) return empty;
    return {
      owner, filter, scroll: Number.isFinite(value?.scroll) ? Math.max(0, value.scroll) : 0,
      search: typeof value?.search === "string" ? value.search.slice(0, 160) : undefined,
      sort: Object.keys(sortOptions).find((sort) => sort === value?.sort) as LibraryView["sort"],
      type: value?.type === "Preset" || value?.type === "Custom" ? value.type : undefined,
      status: designStatuses.find((status) => status === value?.status),
      page: Number.isSafeInteger(value?.page) && value.page > 0 ? value.page : 1,
      id: typeof value?.id === "string" ? value.id : undefined,
      detail: value?.detail === true,
      attentionExpanded: value?.attentionExpanded === true,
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

type Draft = {
  source: ReturnType<typeof readDeviceDesignLibrary>[number];
  presentation: { status: typeof designStatuses[number]; action: string };
  detail: string;
  progress?: DesignProgress;
  commerce?: Pick<ReturnType<typeof useDesignProgress>, "apply" | "state" | "refresh">;
  id: string;
  title: string;
  origin: "From idea" | "From preset";
  designType: "Custom" | "Preset";
  updatedAt: number;
  preview?: DesignPreviewDescriptor;
  privateShape?: { key: string; modelUrl: string; metalColor: string };
  referencePreview?: boolean;
  references?: { label: string; design: DesignPreviewDescriptor }[];
  href: string;
  details: { label: string; value: string }[];
};
const designStatuses = ["Draft", "Recovered draft", "Review options", "Ready for bag", "Bag reference", "Design complete", ...Object.values(commerceLabels)] as const;
const statusLabel = (status: Draft["presentation"]["status"]) => status === "Draft" ? "Saved draft" : status;
const statusOptions = [["all", "All statuses"], ...designStatuses.map((status) => [status, statusLabel(status)] as const)] as const;
const typeOptions = [["all", "All types"], ["Preset", "Preset"], ["Custom", "Custom"]] as const;
const sortChoices = Object.keys(sortOptions).map((key) => [key as keyof typeof sortOptions, sortOptions[key as keyof typeof sortOptions]] as const);
const refineStyles = { field: styles.refineField, control: styles.refineControl, menu: styles.refineMenu, item: styles.refineOption };
const statusTone = (status: Draft["presentation"]["status"]) =>
  status === "Recovered draft" ? "progress" : status === "Review options" ? "warning" : "neutral";
const needsAttention = (draft: Draft) => draft.progress
  ? ["clarify", "quoted", "expired"].includes(draft.progress.stage)
  : draft.presentation.status === "Review options" &&
  draft.source.lifecycle.currentWork && canManageDeviceDesign(draft.source);
const attentionLimit = 2;
const newestFirst = (a: Draft, b: Draft) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id);
const designOrigin = (draft: Draft) => draft.designType === "Preset" ? "Preset configuration"
  : draft.origin === "From preset" ? "Custom from preset" : "Original design";

const customComplete = {
  presentation: { status: "Design complete", action: "Review in Studio" },
  detail: "Your design is complete. You can still make changes in Studio. We need to verify this version before you can request a quote.",
} as const;

function readDesigns(storage: Storage, owner: string): Draft[] {
  return readDeviceDesignLibrary(storage, owner).map((source): Draft => {
    const { identity, origin, businessType: designType, deviceVersion: { updatedAt } } = source;
    const common = { source, id: identity.key, origin, designType, updatedAt, presentation: deviceDesignPresentation(source),
      detail: source.reviewOptions ? "Review your ring options in Studio before adding it to your bag." : designType === "Preset"
        ? "Finish choosing your options in Studio, then add your ring to the shopping bag."
        : "Finish your design in Studio before requesting a quote." };
    if (source.origin === "From idea") {
      const { id, draft } = source.record;
      const session = draft.shapeSession;
      const selectedId = source.deviceVersion.selectedShapeId;
      const revisionIndex = session?.attempts.findIndex((attempt) => attempt.id === selectedId) ?? -1;
      const selected = session?.attempts[revisionIndex];
      const configuration = selectedId ? session?.configurations[selectedId] : undefined;
      const material = (configuration && originalMaterialLabel(configuration)) || draft.material;
      const stones = configuration?.placements.map(({ stone }) => stone.label) ?? [];
      const requestedStone = configuration?.gemstonePreference?.stone.label;
      const modelUrl = selected?.designId === id && selected.artifact?.kind === "generated-glb" ? originalShapeModelPath(selected) : undefined;
      const services = configuration && selectedOriginalEngravings(configuration);
      const complete = configuration && session?.reviewedId === selectedId && customDossierReadiness(configuration, !!modelUrl).locallyComplete;
      return {
        ...common,
        ...(complete && customComplete), title: originalDesignDisplayTitle(draft), href: `/design/new/${id}?entry=designs`,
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
      };
    }
    const { design, scope, record: { workspace } } = source.record;
    const reference = workspace.rings.find(({ id }) => id === initialRingId);
    const active = workspace.rings.find(({ id }) => id === workspace.active) ?? reference;
    const query = new URLSearchParams({ preset: "1", design, entry: "designs", ...(reference?.chapter && { collection: reference.chapter }) });
    const custom = designType === "Custom";
    const inBag = workspace.rings.every(ring => ring.kind === "cart");
    const complete = !source.reviewOptions && workspace.rings.every(ring => ring.kind === "cart" ||
      (ring.step === "ready" && !ring.checkCart && ring.configuration.variantId && ring.configuration.size));
    const descriptors = workspace.rings.flatMap((ring, index) => {
      const design = ring.templateId && ring.configuration && describeCartDesign({ templateId: ring.templateId }, ring.configuration.variantId,
        ring.configuration.stones.map(({ optionId, ...stone }) => ({ ...stone, gemstoneOptionId: optionId })));
      return design ? [{ id: ring.id, label: workspace.rings.length > 1 ? `Ring ${index + 1} · ` : "", design }] : [];
    });
    return {
      ...common, title: workspace.title ?? "Preset ring design",
      href: `/design/${scope.templateId}?${query}`,
      ...(inBag ? {
        href: active?.kind === "cart" ? "/cart?item=" + active.draftId : "/cart",
        presentation: { status: "Bag reference" as const, action: "Check shopping bag" },
        detail: "Open your shopping bag to check availability and the latest price.",
      } : complete ? custom ? customComplete : {
        presentation: { status: "Ready for bag" as const, action: "Review in Studio" },
        detail: "Your preset is ready. Review it in Studio and add it to your shopping bag.",
      } : {}),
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
          ...(source.requestsByRing.get(ring.id) ?? []).map((note, index) => ({ label: `${label}Request ${index + 1} · ${note.topic ? creativeTopics[note.topic] : "Custom"}`,
            value: [note.text, note.size && note.text !== `Requested size: ${note.size}` && `Requested size ${note.size}`, note.placement].filter(Boolean).join(" · ") })),
        ];
      }),
    };
  });
}

export function MyDesigns() {
  const { owner, checking, failed, retry } = useStudioOwner(true);
  const search = useSearchParams();
  if (checking) return <MyDesignsSkeleton />;
  if (failed) return <div className="grid justify-items-start gap-3 py-6">
    <p role="alert">Your account couldn’t be verified.</p>
    <Button type="button" variant="customer-secondary" size="customer" onClick={retry}>Try again</Button>
  </div>;
  if (!owner?.accountId) return <section className={styles.guestDesigns}>
    <div>
      <h3>Continue in <em>Studio</em></h3>
      <p>Sign in to open your saved designs, request a quote or check a jeweler’s reply.</p>
      <Button asChild variant="customer-primary" size="customer" className={styles.start}>
        <StorefrontLink href={accountSignInHref(myDesignsHref({
          design: search.get("design") ?? undefined, resume: search.get("resume") === "1",
        }))}>Sign in <ArrowUpRight aria-hidden /></StorefrontLink>
      </Button>
      <p>Shopping as a guest? Choose a preset without engraving.</p>
      <Button asChild variant="customer-secondary" size="customer" className="rounded-full">
        <StorefrontLink href="/collection">Explore preset rings <ArrowUpRight size={16} aria-hidden /></StorefrontLink>
      </Button>
    </div>
  </section>;
  return <div className={styles.library}><OwnedDesignLibrary key={owner.key} owner={owner} /></div>;
}

function draftInFilter(draft: Draft, filter: Filter) {
  return designInScope(draft.source.lifecycle, scopes[filter]);
}

function OwnedDesignLibrary({ owner }: { owner: StudioOwner }) {
  const entry = useCollectionEntry();
  const query = useSearchParams().toString();
  const explicitReturn = new URLSearchParams(query).get("resume") === "1";
  const accountOwner = owner.key;
  const compact = useSyncExternalStore(subscribeToPane, readSinglePane, () => false);
  const [deleting, setDeleting] = useState<Draft>();
  const [rename, setRename] = useState<{ draft: Draft; name: string; error?: string }>();
  const [mutationPending, setMutationPending] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean; id?: string }>();
  const [localDrafts, setDrafts] = useState<Draft[] | null>();
  const { records, now, apply, refresh: refreshQuotes, state } = useDesignProgress(accountOwner,
    !!localDrafts?.some(draft => draft.designType === "Custom"));
  const drafts = useMemo(() => localDrafts && localDrafts.map((draft): Draft => {
    if (draft.designType !== "Custom") return draft;
    const match = matchProgress(records, accountOwner, draft.id, draft.updatedAt);
    if (!match) return draft;
    const progress = effectiveProgress(match, now);
    const source = draft.source;
    return {
      ...draft, progress, commerce: { apply, refresh: refreshQuotes, state },
      presentation: { status: commerceLabels[progress.stage], action: "View details" },
      source: progress.stage === "ready" ? source : { ...source, lifecycle: { ...source.lifecycle,
        activeCommerce: "quoteId" in progress ? "quote" : "request" } },
    };
  }), [accountOwner, localDrafts, records, now, apply, refreshQuotes, state]);
  const [refresh, setRefresh] = useState(0);
  const [view, setView] = useState<LibraryView>();
  const [filterOpen, setFilterOpen] = useState(false);
  const [composingSearch, setComposingSearch] = useState<string>();
  const [frames, setFrames] = useState<Record<string, DesignThumbnailFrame>>({});
  const [theatre, setTheatre] = useState<{ designs: readonly { id: string; key: string }[]; owner: string }>();
  const expandButton = useRef<HTMLButtonElement>(null);
  const leavingTheatre = useRef(false);
  const [outgoing, setOutgoing] = useState<{ owner: string; draft: Draft }>();
  const list = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const listScroll = useRef(0);
  const lastScroll = useRef({ list: 0, detail: undefined as number | undefined });
  const initialized = useRef<{ owner: string; query: string }>(undefined);
  const openedDeepLink = useRef<string>(undefined);
  const restored = useRef<LibraryView>(undefined);
  const lastPane = useRef({ compact, selected: undefined as string | undefined });
  const queuedAction = useRef<{ row?: string; focus?: "detail" | "row"; scroll?: "detail" | "list" }>(undefined);
  const mutation = useRef<AbortController>(undefined);
  useLayoutEffect(() => () => mutation.current?.abort(), []);
  const ready = Boolean(view && drafts);
  const filter = view?.filter ?? "All designs";
  const deepLink = new URLSearchParams(query).get("design");
  const search = view?.search ?? "";
  const statusFilter = view?.status;
  const typeFilter = view?.type;
  const sort = view?.sort;
  const refinementCount = Number(Boolean(statusFilter)) + Number(Boolean(typeFilter)) + Number(Boolean(sort && sort !== "recent"));
  const hasSearch = Boolean(search.trim());
  const constrained = hasSearch || Boolean(statusFilter || typeFilter);
  // Device storage has no authoritative order-to-design association reader.
  const orderedUnavailable = filter === "Ordered designs";
  const matches = useMemo(() => {
    const words = searchableDesignText(search).trim().split(/\s+/);
    return (drafts ?? []).filter((draft) => {
    const text = searchableDesignText([draft.title, draft.id, draft.origin, draft.designType, statusLabel(draft.presentation.status),
      ...draft.source.lifecycle.orders.map(({ orderId }) => orderId),
      ...(search.trim() ? (draft.references ?? []).flatMap(({ design }) =>
        [catalogVariant(design, cachedCatalogRead(designCatalogUrl(design)))?.materialName ?? ""]) : []),
      ...draft.details.filter(({ label }) => /^(?:Ring \d+ · )?(?:Reference )?(?:Material|Gemstones|Ring size|Personalization)$/i.test(label))
        .map(({ value }) => value)].join(" "));
      return draftInFilter(draft, filter) && (!typeFilter || draft.designType === typeFilter) &&
        (!statusFilter || draft.presentation.status === statusFilter) && words.every((word) => text.includes(word));
    }).sort((a, b) => sort === "name" ? nameOrder.compare(a.title, b.title) || a.id.localeCompare(b.id)
      : sort === "oldest" ? a.updatedAt - b.updatedAt || a.id.localeCompare(b.id) : newestFirst(a, b));
  }, [drafts, filter, search, sort, statusFilter, typeFilter]);
  const grouped = !orderedUnavailable && !constrained;
  const { attention, normal } = useMemo(() => partitionDesignResults(matches, grouped ? needsAttention : () => false), [matches, grouped]);
  const selectedNormalIndex = view?.detail ? normal.findIndex(({ id }) => id === view.id) : -1;
  const { pageCount, page, offset, visibleDrafts } = designResultsPage(normal,
    selectedNormalIndex < 0 ? view?.page : Math.floor(selectedNormalIndex / designPageSize) + 1);
  const expanded = !!view?.attentionExpanded || (!!view?.detail && attention.findIndex(row => row.id === view.id) >= attentionLimit);
  const shownAttention = expanded ? attention : attention.slice(0, attentionLimit);
  const visible = [...shownAttention, ...visibleDrafts];
  const previewDraft = ready && view?.detail ? visible.find((draft) => draft.id === view.id) : undefined;
  const selected = view?.detail ? previewDraft : undefined;
  const theatreEntries: TheatreEntry[] = (theatre?.owner === accountOwner ? theatre.designs : []).flatMap(({ id, key }) => {
    const draft = visible.find((entry) => entry.id === id && thumbnailKey(entry) === key);
    const url = draft && frames[key]?.url;
    return draft && url ? [{ id, title: draft.title, url }] : [];
  });
  const theatreOpen = Boolean(selected && theatreEntries.some(({ id }) => id === selected.id));
  const repeatedTitles = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { title } of drafts ?? []) counts.set(title, (counts.get(title) ?? 0) + 1);
    return counts;
  }, [drafts]);

  useEffect(() => {
    if (!ready || !view?.detail || selected) return;
    const frame = requestAnimationFrame(() => {
      setView((current) => current === view ? { ...current, id: undefined, detail: false, detailScroll: undefined } : current);
      setOutgoing(undefined);
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, selected, view]);

  useEffect(() => {
    if (!theatre || theatreOpen) return;
    const frame = requestAnimationFrame(() => setTheatre((current) => current === theatre ? undefined : current));
    return () => cancelAnimationFrame(frame);
  }, [theatre, theatreOpen]);

  useEffect(() => {
    if (!deepLink) { openedDeepLink.current = undefined; return; }
    if (!drafts || !view || initialized.current?.query !== query || openedDeepLink.current === query) return;
    const target = drafts.find(({ id }) => id === deepLink);
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      const sorted = drafts.filter((draft) => draftInFilter(draft, "All designs"))
        .sort(newestFirst);
      if (!sorted.includes(target)) return;
      const { attention, normal } = partitionDesignResults(sorted, needsAttention);
      const index = normal.indexOf(target);
      openedDeepLink.current = query;
      setView({ owner: accountOwner, filter: "All designs", scroll: 0, page: index < 0 ? 1 : Math.floor(index / designPageSize) + 1,
        id: target.id, detail: true, attentionExpanded: attention.indexOf(target) >= attentionLimit });
    });
    return () => cancelAnimationFrame(frame);
  }, [deepLink, drafts, view, query, accountOwner]);

  useEffect(() => {
    if (!drafts || !view?.page || view.page <= page) return;
    const frame = requestAnimationFrame(() => setView((current) => current === view ? { ...current, page } : current));
    return () => cancelAnimationFrame(frame);
  }, [drafts, view, page]);

  useEffect(() => {
    if (initialized.current?.owner === accountOwner && initialized.current.query === query) return;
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
  }, [accountOwner, query, explicitReturn, entry]);

  useEffect(() => {
    const sync = () => {
      try { setDrafts(readDesigns(localStorage, accountOwner)); }
      catch { setDrafts(null); }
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
  }, [accountOwner, refresh]);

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
    if (action?.scroll === "detail" && selected && panel.current) {
      const bounds = panel.current.getBoundingClientRect();
      if (compact || bounds.bottom <= 0 || bounds.top >= window.innerHeight) scrollToPreview();
    }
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
    rememberLibraryView({ ...view, page, id: selected?.id, detail: Boolean(selected),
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
    queuedAction.current = { row: selected.id, focus: "row", scroll: "list" };
    setOutgoing(undefined);
    setView({ ...view, page, detail: false });
  }

  const closeOnEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || theatreOpen || deleting || rename ||
        document.querySelector('[role="listbox"][data-state="open"], [data-slot="dropdown-menu-content"][data-state="open"]') ||
        (event.target instanceof HTMLElement && event.target.closest('[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"]'))) return;
    if (filterOpen && !(compact && selected)) {
      event.preventDefault();
      setFilterOpen(false);
      filterTrigger.current?.focus({ preventScroll: true });
      return;
    }
    if (!selected) return;
    event.preventDefault();
    closePreview();
  });
  useEffect(() => {
    if (!selected && !filterOpen) return;
    const keydown = (event: KeyboardEvent) => closeOnEscape(event);
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [selected, filterOpen]);

  if (!view || drafts === undefined) return <MyDesignsSkeleton />;
  if (!drafts) return <div className="grid justify-items-start gap-3 py-6">
    <p role="alert">Designs saved on this device couldn’t be read.</p>
    <Button type="button" variant="customer-secondary" size="customer" onClick={() => setRefresh((value) => value + 1)}>Try again</Button>
  </div>;

  const previewExpanded = Boolean(selected);
  const fading = outgoing?.owner === owner.key && selected &&
    visible.some((draft) => thumbnailKey(draft) === thumbnailKey(outgoing.draft)) ? outgoing : undefined;
  const remember = () => checkpoint();
  const askToDelete = (draft: Draft) => setDeleting(draft);
  function askToRename(draft: Draft) {
    setRename({ draft, name: draft.title });
  }
  async function updateLibrary<T>(run: () => T) {
    if (mutation.current) return;
    const controller = new AbortController();
    mutation.current = controller;
    setMutationPending(true);
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]);
    try {
      return await withCurrentAccountSession(async (session) => {
        signal.throwIfAborted();
        return sameStudioOwner(owner, session) ? run() : undefined;
      });
    } catch {
      return undefined;
    } finally {
      mutation.current = undefined;
      if (!controller.signal.aborted) {
        setMutationPending(false);
        setRefresh((value) => value + 1);
      }
    }
  }
  async function copyDraft(draft: Draft) {
    if (mutation.current) return;
    const id = await updateLibrary(() => duplicateDeviceDesign(localStorage, draft.source, owner.key, crypto.randomUUID()));
    setFeedback(id ? { message: "Copy saved on this device.", id } : { message: "Couldn’t copy this design. Review the current draft and try again.", error: true });
  }
  function draftMenu(draft: Draft, className?: string, onView?: () => void) {
    const editable = canManageDeviceDesign(draft.source);
    if (!editable && !onView) return null;
    return <DraftMenu title={draft.title} className={className} onView={onView} disabled={mutationPending}
      onRename={editable ? () => askToRename(draft) : undefined}
      onCopy={canDuplicateDeviceDesign(draft.source) ? () => void copyDraft(draft) : undefined}
      onDelete={editable ? () => askToDelete(draft) : undefined} />;
  }
  function openPreview(id: string, keyboard = false) {
    if (!view || selected?.id === id) return;
    if (!selected) listScroll.current = window.scrollY;
    setOutgoing(selected && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? { owner: view.owner, draft: selected } : undefined);
    queuedAction.current = { focus: compact || keyboard ? "detail" : undefined, scroll: "detail" };
    setView({ ...view, id, detail: true });
  }
  function changeResults(changes: Partial<LibraryView>, focus = false) {
    if (!view) return;
    setTheatre(undefined);
    setOutgoing(undefined);
    setView({ ...view, scroll: window.scrollY, page: 1, ...changes, id: undefined, detail: false, detailScroll: undefined });
    if (focus) requestAnimationFrame(() => resultsRef.current?.focus());
  }
  function clearSearch() {
    setComposingSearch(undefined);
    changeResults({ search: "" });
    searchInput.current?.focus({ preventScroll: true });
  }
  function openTheatre() {
    if (!selected || !frames[thumbnailKey(selected)]?.url) return;
    leavingTheatre.current = false;
    setTheatre({ owner: accountOwner, designs: visible.map((draft) => ({ id: draft.id, key: thumbnailKey(draft) }))
      .filter(({ key }) => frames[key]?.url) });
  }
  function theatreAction() {
    checkpoint();
    leavingTheatre.current = true;
    setTheatre(undefined);
  }
  function renderRow(draft: Draft, attentionEntry = false) {
    const active = selected?.id === draft.id;
    const frameKey = thumbnailKey(draft);
    const identifyingDetails = (repeatedTitles.get(draft.title) ?? 0) > 1 ? designConfiguration(draft).join(" · ") : "";
    return <li key={draft.id} className={styles.row} data-attention={attentionEntry || undefined} data-selected={active || undefined}>
      <button data-draft-select={draft.id} type="button" aria-expanded={active} aria-controls={active ? "design-preview" : undefined}
        aria-label={`Preview ${draft.title}${identifyingDetails ? `, ${identifyingDetails}` : ""}`} className={cn(customerUi.focus, styles.rowOpen)}
        onClick={(event) => openPreview(draft.id, event.detail === 0)}>
        <LibraryThumbnail key={frameKey} draft={draft} priority={active} setFrames={setFrames} />
        <span className={styles.rowCopy}>
          {attentionEntry && <span className={styles.attentionStatus}>{statusLabel(draft.presentation.status)}</span>}
          <span className={styles.rowIdentity}>
            <span className={styles.rowTitle}>{draft.title}</span>
            {!attentionEntry && <span className={styles.origin}>{designOrigin(draft)}
              {(!draft.preview && !draft.privateShape || frames[frameKey]?.pending === false && !frames[frameKey]?.url)
                ? " · Preview unavailable" : draft.referencePreview ? " · Catalog reference" : ""}
              {identifyingDetails && ` · ${identifyingDetails}`}
            </span>}
            {draft.source.lifecycle.currentWork && draft.source.lifecycle.orders.length > 0 &&
              <span className={styles.origin}>Earlier version ordered</span>}
          </span>
          <span className={styles.statusLine}>
            {!attentionEntry && <span data-tone={statusTone(draft.presentation.status)}>{statusLabel(draft.presentation.status)}</span>}
            <time dateTime={new Date(draft.updatedAt).toISOString()}>Updated {date.format(draft.updatedAt)}</time>
          </span>
        </span>
        <ChevronRight className={styles.rowChevron} size={14} aria-hidden />
      </button>
      {draft.progress ? <Button type="button" variant="customer-tertiary" size="customer-sm" className={cn(styles.resume, touchTarget)}
        onClick={() => openPreview(draft.id, true)}>View details <ChevronRight aria-hidden /></Button> :
      <Button asChild variant="customer-tertiary" size="customer-sm" className={cn(styles.resume, touchTarget, "w-fit")}>
        <StorefrontLink href={draft.href} onNavigate={remember}>{draft.presentation.action} <span className={styles.actionArrow}><ArrowUpRight aria-hidden /></span></StorefrontLink>
      </Button>}
      {draftMenu(draft, styles.rowMenu, active ? undefined : () => openPreview(draft.id))}
    </li>;
  }
  return <>
    {feedback && <p role={feedback.error ? "alert" : "status"} className={cn("mb-3 text-sm", feedback.error && "text-customer-error")}>
      {feedback.message} {feedback.id && <StorefrontLink href={myDesignsHref({ design: feedback.id })}
        className="underline underline-offset-4">View copy</StorefrontLink>}
    </p>}
    <div ref={filtersRef} className={styles.filters}>
      <div className={styles.toolbar}>
        <AccountLineTabs label="Design scope" options={filterOptions} value={filter} onChange={(next) => {
          if (next !== filter) changeResults({ filter: next });
        }} />
        <div className={styles.tools}>
          <div className={styles.search}>
            <Search aria-hidden size={18} className="shrink-0" />
            <Input ref={searchInput} type="search" aria-label="Search designs" placeholder="Search designs" value={composingSearch ?? search}
              maxLength={160} onCompositionStart={(event) => setComposingSearch(event.currentTarget.value)}
              onCompositionEnd={(event) => { setComposingSearch(undefined); changeResults({ search: event.currentTarget.value }); }}
              onChange={(event) => {
                if (composingSearch !== undefined || (event.nativeEvent as InputEvent).isComposing) setComposingSearch(event.target.value);
                else changeResults({ search: event.target.value });
              }} />
            <Button type="button" aria-label="Clear search" variant="customer-icon" size="customer-icon" className={styles.clearSearch}
              disabled={!search && !composingSearch} onClick={clearSearch}><X aria-hidden /></Button>
          </div>
          <Button ref={filterTrigger} type="button" variant="customer-secondary" size="customer" className={styles.filterButton}
            aria-expanded={filterOpen} aria-controls="design-refinements" onClick={() => setFilterOpen(!filterOpen)}>
            <SlidersHorizontal aria-hidden /> Filter {refinementCount > 0 &&
              <span className={styles.filterCount} aria-label={`${refinementCount} active refinements`}>{refinementCount}</span>}
          </Button>
        </div>
      </div>
      <div id="design-refinements" className={styles.refineFold} data-open={filterOpen || undefined} inert={!filterOpen} aria-hidden={!filterOpen}>
        <div><div className={styles.refineFields}>
          <OrderSelect label="Status" options={statusOptions} value={statusFilter ?? "all"} classNames={refineStyles}
            onChange={(value) => changeResults({ status: value === "all" ? undefined : value })} />
          <OrderSelect label="Design type" options={typeOptions} value={typeFilter ?? "all"} classNames={refineStyles}
            onChange={(value) => changeResults({ type: value === "all" ? undefined : value })} />
          <OrderSelect label="Sort by" options={sortChoices} value={sort ?? "recent"} classNames={refineStyles}
            onChange={(value) => changeResults({ sort: value })} />
          {refinementCount > 0 && <Button type="button" variant="customer-secondary" size="customer" className={styles.resetButton}
            onClick={() => {
              changeResults({ status: undefined, type: undefined, sort: undefined });
              filterTrigger.current?.focus({ preventScroll: true });
            }}>Reset filters</Button>}
        </div></div>
      </div>
      {deepLink && !drafts.some(({ id }) => id === deepLink) && <p role="status" className="pb-3">This design is unavailable. You can still browse your designs below.</p>}
    </div>
    {!visible.length ? <div className={styles.empty}>
      {orderedUnavailable ? <Info aria-hidden /> : <Folder aria-hidden />}
      <h2>{orderedUnavailable ? "Ordered design links unavailable" : constrained ? "No matching designs"
        : filter === "In progress" ? "No designs in progress" : "Your collection starts here"}</h2>
      <p role="status">{orderedUnavailable ? "You can search by order number or ring name in Orders."
        : constrained ? hasSearch ? "Try another design name or reference." : "Try adjusting the selected filters."
          : filter === "In progress" ? "Browse your other designs in All designs." : "Start a design in Studio. Drafts you save here are kept on this device."}</p>
      {orderedUnavailable ? <>
        <Button asChild variant="customer-primary" size="customer"><StorefrontLink href="/orders">View orders <ArrowUpRight aria-hidden /></StorefrontLink></Button>
        <Button type="button" variant="customer-tertiary" size="customer" onClick={() => changeResults({ filter: "All designs" })}>Back to all designs</Button>
      </> : constrained ? <>
        {filter !== "All designs" && hasSearch && <Button type="button" variant="customer-secondary" size="customer"
          onClick={() => changeResults({ filter: "All designs" })}>Search all designs</Button>}
        <Button type="button" variant="customer-primary" size="customer" onClick={() => {
          if (!statusFilter && !typeFilter) clearSearch();
          else { changeResults({ search: "", status: undefined, type: undefined, sort: undefined }); searchInput.current?.focus(); }
        }}>{statusFilter || typeFilter ? hasSearch ? "Clear search and filters" : "Reset filters" : "Clear search"}</Button>
      </> : filter !== "All designs" ? <Button type="button" variant="customer-secondary" size="customer"
        onClick={() => changeResults({ filter: "All designs" })}>View all designs</Button>
        : <Button asChild variant="customer-primary" size="customer"><StorefrontLink href="/design">Start a design</StorefrontLink></Button>}
    </div> :
      <div className={styles.workspace} data-my-designs-workspace="" data-open={previewExpanded || undefined}>
        <div ref={list} className={styles.list} inert={compact && previewExpanded}>
        {attention.length > 0 && <section aria-labelledby="attention-heading" className={styles.attentionGroup}>
          <div className={styles.resultsHeading}>
            <h2 id="attention-heading" tabIndex={-1} ref={!normal.length ? resultsRef : undefined}>Needs your attention</h2>
            {attention.length > attentionLimit && <Button type="button" variant="customer-tertiary" size="customer-sm"
              aria-expanded={expanded} aria-controls="attention-list" onClick={() => {
                if (expanded && selected && attention.indexOf(selected) >= attentionLimit) {
                  setOutgoing(undefined);
                  setView({ ...view, attentionExpanded: false, id: undefined, detail: false, detailScroll: undefined });
                } else setView({ ...view, attentionExpanded: !expanded, scroll: window.scrollY });
              }}>{expanded ? "Show less" : `View all (${attention.length})`}</Button>}
          </div>
          <ul id="attention-list" className={styles.attentionEntries}>{shownAttention.map((draft) => renderRow(draft, true))}</ul>
        </section>}
        {normal.length > 0 && <>
          <div className={styles.resultsHeading}>
            <h2 ref={resultsRef} tabIndex={-1}>{attention.length ? "Your designs" : filter === "All designs" ? "Your collection" : filter === "In progress" ? "Designs in progress" : filter}</h2>
            <p role="status">{normal.length} {normal.length === 1 ? "design" : "designs"}</p>
          </div>
        <ul aria-label="Design drafts">
          {visibleDrafts.map((draft) => renderRow(draft))}
          {pageCount > 1 && <li className={cn(styles.pages, "py-4")}>
            <p>Showing {offset + 1}–{offset + visibleDrafts.length} of {normal.length} designs</p>
            <Pagination aria-label="Design pages"><PaginationContent>
              <PaginationItem><Button type="button" variant="customer-secondary" size="customer-icon" aria-label="Previous page" disabled={page === 1}
                onClick={() => changeResults({ page: page - 1 }, true)}><ArrowLeft aria-hidden /></Button></PaginationItem>
              {designPageNumbers(page, pageCount).map((number) =>
                <PaginationItem key={number} className={number === page ? undefined : "hidden sm:block"}>
                  {typeof number === "string" ? <PaginationEllipsis /> : <Button type="button" size="customer-icon" variant={page === number ? "customer-primary" : "customer-secondary"}
                  aria-label={`Page ${number}`} aria-current={page === number ? "page" : undefined}
                  onClick={() => { if (number !== page) changeResults({ page: number }, true); }}>{number}</Button>}</PaginationItem>)}
              <PaginationItem><Button type="button" variant="customer-secondary" size="customer-icon" aria-label="Next page" disabled={page === pageCount}
                onClick={() => changeResults({ page: page + 1 }, true)}><ArrowRight aria-hidden /></Button></PaginationItem>
            </PaginationContent></Pagination>
          </li>}
        </ul></>}
        </div>
        <div className={styles.rail} inert={!previewExpanded}>
          {previewDraft && <aside ref={panel} className={styles.preview} id="design-preview" aria-labelledby="design-preview-title" data-lenis-prevent>
            <div className={styles.backBar}>
              <Button type="button" variant="customer-secondary" size="customer" className="w-fit" onClick={closePreview}>
                Back to My Designs <ArrowLeft aria-hidden />
              </Button>
              {draftMenu(previewDraft)}
            </div>
            <div className="relative">
              <Button type="button" variant="customer-icon" size="customer-icon" className={styles.closePreview}
                aria-label="Close preview" onClick={closePreview}><X aria-hidden /></Button>
              <DesignPreview key={previewDraft.id} draft={previewDraft} frame={frames[thumbnailKey(previewDraft)]} heading={heading}
                remember={remember} onExpand={openTheatre} expandButton={expandButton} />
              {fading && <div key={fading.draft.id} className={styles.outgoing} aria-hidden="true" inert
                onAnimationEnd={(event) => {
                  if (event.target === event.currentTarget) setOutgoing((current) => current === fading ? undefined : current);
                }}>
                <DesignPreview draft={fading.draft} frame={frames[thumbnailKey(fading.draft)]} remember={remember} leaving />
              </div>}
            </div>
          </aside>}
        </div>
      </div>}
    <DesignTheatre open={theatreOpen} entries={theatreEntries} selectedId={selected?.id}
      onSelect={(id) => {
        setOutgoing(undefined);
        setView({ ...view, page, id, detail: true, scroll: window.scrollY });
      }} onClose={() => setTheatre(undefined)}
      restoreFocus={() => {
        if (leavingTheatre.current) return;
        (expandButton.current ?? heading.current ?? resultsRef.current ?? filterTrigger.current)?.focus({ preventScroll: true });
      }}>
      {selected && <DesignPreview key={selected.id} draft={selected} frame={frames[thumbnailKey(selected)]} remember={theatreAction} theatre />}
    </DesignTheatre>
    <StandardConfirmation open={Boolean(deleting)} onOpenChange={(open) => { if (!open) setDeleting(undefined); }}
      title="Delete this draft?" description="This removes the saved Studio draft from this device. Your shopping bag and orders stay as they are."
      cancelLabel="Keep draft" confirmLabel="Delete draft" destructive cancelVariant="customer-secondary" confirmVariant="customer-destructive"
      failureMessage="This draft may have changed or couldn’t be deleted. Try again."
      onCloseAutoFocus={(event) => {
        if (deleting && !list.current?.querySelector(`[data-draft-select="${CSS.escape(deleting.id)}"]`)) {
          event.preventDefault();
          filtersRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus({ preventScroll: true });
        }
      }}
      onConfirm={async () => {
        if (!deleting) return false;
        const result = await updateLibrary(() => deleteDeviceDesign(localStorage, deleting.source, owner.key));
        const removed = result?.state === "confirmed";
        if (removed) {
          setFeedback({ message: "Draft deleted from this device." });
          if (selected?.id === deleting.id) closePreview();
        }
        return removed;
      }} />
    <OperationalDialog open={Boolean(rename)} onOpenChange={(open) => { if (!open) setRename(undefined); }}
      pending={mutationPending} title="Rename design" description="The new name will appear in My Designs on this device."
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        const row = rename && list.current?.querySelector<HTMLElement>(`[data-draft-select="${CSS.escape(rename.draft.id)}"]`);
        (row || resultsRef.current || heading.current)?.focus({ preventScroll: true });
      }}>
      {rename && <form className="grid gap-4" onSubmit={async (event) => {
        event.preventDefault();
        const renamed = await updateLibrary(() => renameDeviceDesign(localStorage, rename.draft.source, owner.key, rename.name));
        if (renamed) {
          setRename(undefined);
          setFeedback({ message: "Design renamed." });
        } else setRename({ ...rename, error: "The design couldn’t be renamed. Close this dialog and open the latest draft to try again." });
      }}>
        <label className={customerUi.label}>Design name
          <Input required className={customerUi.control} value={rename.name}
            maxLength={rename.draft.source.origin === "From idea" ? originalDesignTitleLimit : 160}
            disabled={mutationPending} onChange={(event) => setRename({ ...rename, name: event.target.value, error: undefined })} />
        </label>
        {rename.error && <p role="alert" className="text-sm text-customer-error">{rename.error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="customer-secondary" size="customer" disabled={mutationPending} onClick={() => setRename(undefined)}>Cancel</Button>
          <Button type="submit" variant="customer-primary" size="customer" disabled={!rename.name.trim() || rename.name.trim() === rename.draft.title}
            pending={mutationPending} pendingLabel="Saving…">Save name</Button>
        </div>
      </form>}
    </OperationalDialog>
  </>;
}

const touchTarget = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";
const thumbnailKey = (draft: Draft) => draft.privateShape?.key ??
  JSON.stringify([draft.source.identity.owner, draft.id, draft.preview ? designPreviewKey(draft.preview) : null]);

function LibraryThumbnail({ draft, priority, setFrames }: {
  draft: Draft; priority: boolean; setFrames: Dispatch<SetStateAction<Record<string, DesignThumbnailFrame>>>;
}) {
  const key = thumbnailKey(draft);
  useLayoutEffect(() => () => {
    setFrames((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }, [key, setFrames]);
  return <ConfiguredDesignThumbnail design={draft.preview} privateShape={draft.privateShape} priority={priority}
    className={cn(commerce.thumbnail, styles.thumbnail)} onFrame={(frame) => setFrames((current) =>
      current[key]?.url === frame.url && current[key]?.pending === frame.pending ? current : { ...current, [key]: frame })} />;
}

function designConfiguration(draft: Draft) {
  const material = draft.details.find(({ label }) => label === "Material")?.value;
  const size = draft.details.find(({ label }) => label === "Ring size" || label === "Reference ring size")?.value;
  return [
    ...(material && material !== "Open decision" ? [material] : []),
    ...(size && size !== "Open decision" ? [`${draft.referencePreview ? "Reference size" : "Size"} ${size}`] : []),
  ];
}

function DraftMenu({ title, className, onView, onRename, onCopy, onDelete, disabled }: {
  title: string; className?: string; onView?: () => void; onRename?: () => void; onCopy?: () => void; onDelete?: () => void; disabled?: boolean;
}) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button type="button" variant="customer-icon" size="customer-icon-sm" className={cn(touchTarget, className)} disabled={disabled}
        aria-label={`Options for ${title}`}><Ellipsis aria-hidden /></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" collisionPadding={12} className={styles.rowMenuPopup} data-lenis-prevent>
      {onView && <DropdownMenuItem className={styles.menuItem} onSelect={onView}>Preview design</DropdownMenuItem>}
      {onRename && <DropdownMenuItem className={styles.menuItem} onSelect={onRename}>Rename</DropdownMenuItem>}
      {onCopy && <DropdownMenuItem className={styles.menuItem} onSelect={onCopy}>Duplicate design</DropdownMenuItem>}
      {onDelete && <>
        {(onView || onRename || onCopy) && <DropdownMenuSeparator />}
        <DropdownMenuItem className={styles.menuItem} variant="destructive" onSelect={onDelete}>Delete draft</DropdownMenuItem>
      </>}
    </DropdownMenuContent>
  </DropdownMenu>;
}

function DesignPreview({ draft, frame, heading, remember, leaving = false, theatre = false, onExpand, expandButton }: {
  draft: Draft; frame?: DesignThumbnailFrame; heading?: RefObject<HTMLHeadingElement | null>; remember: () => void; leaving?: boolean;
  theatre?: boolean; onExpand?: () => void; expandButton?: RefObject<HTMLButtonElement | null>;
}) {
  const caption = draft.privateShape ? "Selected shape study" : draft.referencePreview ? "Preset reference" : "Selected configuration";
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = frame?.url === failedUrl ? undefined : frame?.url;
  const pending = frame?.pending ?? Boolean(draft.privateShape || draft.preview);
  const missing = !pending && !url;
  const reference = draft.references?.length === 1 ? draft.references[0] : undefined;
  const configuration = useReferenceConfiguration(reference?.design, !leaving);
  const summary = designConfiguration(draft);
  if (configuration.material && !draft.referencePreview) summary.unshift(configuration.material);
  const orders = draft.source.lifecycle.orders;
  const bagRings = draft.source.origin === "From preset"
    ? draft.source.record.record.workspace.rings.flatMap((ring, index) => ring.kind === "cart" ? [{ id: ring.draftId, index }] : [])
    : [];
  return <div className={leaving ? undefined : styles.previewContent} data-design-preview-content={leaving || theatre ? undefined : ""}>
    <div className={styles.exhibitStage}>
    <figure className={styles.previewPhoto} data-unavailable={missing || undefined}>
      {missing ? <Gem className={styles.missingIcon} strokeWidth={1.4} aria-hidden /> : <div className={styles.previewImage}>
        {url ? <Image src={url} alt={caption} fill unoptimized sizes="(max-width: 1159px) 75vw, 40vw" className="object-contain"
          onError={() => setFailedUrl(url)} />
          : <Skeleton className="size-3/4 rounded-(--radius-action)" />}
      </div>}
      {(!url || draft.referencePreview) && <figcaption>{url
        ? "Catalog reference · not an approved custom render" : pending ? "Loading preview…" : "Preview unavailable"}</figcaption>}
      {onExpand && url && <Button ref={expandButton} type="button" variant="customer-secondary" size="customer"
        className={styles.expandPreview} aria-haspopup="dialog" onClick={onExpand}>
        Expand view <Maximize2 aria-hidden />
      </Button>}
    </figure>
    <section className={styles.previewInfo}>
      <h2 ref={heading} id={leaving || theatre ? undefined : "design-preview-title"} tabIndex={leaving ? undefined : -1} className={styles.previewTitle}
        data-length={draft.title.length > 34 ? "long" : draft.title.length > 22 ? "medium" : draft.title.length <= 3 ? "shortest" : undefined}>
        {draft.title}
      </h2>
      <p className={styles.previewConfig}>{summary.length ? summary.join(" · ")
        : draft.references && draft.references.length > 1 ? "See Design details for each ring" : "Material and size undecided"}</p>
      <div className={styles.previewContext}>
        <span>{designOrigin(draft)}</span>
        <time dateTime={new Date(draft.updatedAt).toISOString()}>Updated {date.format(draft.updatedAt)}</time>
      </div>
      <DesignNextStep key={draft.id + draft.updatedAt + draft.progress?.stage} owner={draft.source.identity.owner}
        progress={draft.progress} label={statusLabel(draft.presentation.status)} detail={draft.detail} action={draft.presentation.action}
        studio={draft.href} remember={remember} leaving={!!leaving} commerce={draft.commerce} />
    </section>
    </div>
    {!leaving && <details className={styles.previewDetails}>
      <summary className={cn(customerUi.disclosure, customerUi.focus)}>Design details <ChevronDown aria-hidden className="size-4" /></summary>
      <dl className={styles.detailsValues}>
        {draft.references?.map(({ label, design }) => <CatalogReferenceDetails key={label} label={label} design={design} reference={draft.referencePreview} />)}
        {draft.details.map(({ label, value }) => <DesignDetailRow key={label} label={label} value={value} />)}
      </dl>
    </details>}
    {!leaving && bagRings.length > 0 && <details className={styles.previewDetails}>
      <summary className={customerUi.focus}>Shopping bag references <ChevronDown aria-hidden className="size-4" /></summary>
      <ul className="divide-y divide-customer-border pb-4">
        {bagRings.map(({ id, index }) => <li key={id}>
          <StorefrontLink href={`/cart?${new URLSearchParams({ item: id })}`} onNavigate={remember}
            className="flex min-h-11 items-center justify-between gap-2 wrap-anywhere">
            {bagRings.length === 1 ? "Check shopping bag" : `Check ring ${index + 1} in shopping bag`} <ArrowUpRight size={16} aria-hidden />
          </StorefrontLink>
        </li>)}
      </ul>
    </details>}
    {!leaving && orders.length > 0 && <details className={styles.previewDetails}>
      <summary className={customerUi.focus}>Related orders <ChevronDown aria-hidden className="size-4" /></summary>
      <ul className="divide-y divide-customer-border pb-4">
        {orders.map((order) => <li key={`${order.orderId}:${order.ringId}:${order.configurationRevision}`}>
          <StorefrontLink href={designOrderHref(order)} onNavigate={remember} className="flex min-h-11 items-center justify-between gap-2 wrap-anywhere">
            Order {order.orderId} <ArrowUpRight size={16} aria-hidden />
          </StorefrontLink>
        </li>)}
      </ul>
    </details>}
  </div>;
}

function DesignDetailRow({ label, value }: { label: string; value: string }) {
  return <div>
    <dt>{label}</dt><dd>{value}</dd>
  </div>;
}

function useReferenceConfiguration(design?: DesignPreviewDescriptor, enabled = true) {
  const request = useCatalogRequest(design && enabled ? designCatalogUrl(design) : undefined);
  const result = studioRingSchema.safeParse(request.data).data;
  const catalog = result?.templateId === design?.templateId ? result : undefined;
  const material = design && matchingVariant(design, catalog)?.materialName;
  return { catalog, material, loading: request.loading };
}

function catalogVariant(design: DesignPreviewDescriptor, data: unknown) {
  if (data === undefined) return;
  const catalog = studioRingSchema.safeParse(data).data;
  return matchingVariant(design, catalog);
}

function matchingVariant(design: DesignPreviewDescriptor, catalog: ReturnType<typeof studioRingSchema.parse> | undefined) {
  if (!catalog || catalog.templateId !== design.templateId) return;
  return catalog.variants.find(({ id }) => id === design.variantId);
}

function CatalogReferenceDetails({ label, design, reference }: { label: string; design: DesignPreviewDescriptor; reference?: boolean }) {
  const { catalog, material, loading } = useReferenceConfiguration(design);
  const gems = design.stones.map(({ optionId, certified, slotNumber }) => (certified ? catalog?.certifiedOptions : catalog?.standardStones)
    ?.find((option) => option.variantId === design.variantId && option.optionId === optionId && option.slotNumber === slotNumber)?.name);
  return <>
    {catalog && <DesignDetailRow label={`${label}Source preset`} value={catalog.name} />}
    <DesignDetailRow label={`${label}${reference ? "Reference material" : "Material"}`} value={material ?? (loading ? "Loading…" : "Catalog details unavailable")} />
    <DesignDetailRow label={`${label}${reference ? "Reference gemstones" : "Gemstones"}`}
      value={gems.length ? gems.every(Boolean) ? gems.join(", ") : `${gems.length} selected` : "None selected"} />
  </>;
}
