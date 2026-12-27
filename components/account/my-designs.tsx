"use client";

import { useEffect, useRef, useState } from "react";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfiguredDesignThumbnail } from "@/components/cart/configured-design-thumbnail";
import { OperationalDialog, StandardConfirmation } from "@/components/ui/folio-dialogs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStudioOwner, verifyStudioAccount } from "@/components/shop/designer/use-studio-owner";
import { accountSignInHref } from "@/lib/account-destination";
import { deleteOriginalDesign, listOriginalDesigns, originalDesignDisplayTitle } from "@/lib/catalog/original-design-draft";
import { originalMaterialLabel, selectedOriginalEngravings } from "@/lib/catalog/original-shape-session";
import { publicRingPackageNames } from "@/lib/catalog/public-catalog";
import { describeCartDesign, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { emptyCreative, presetDesignRequests } from "@/lib/catalog/atelier-creative-state";
import { deleteSavedPresetDesign, initialRingId, listSavedPresetDesigns } from "@/lib/catalog/studio-draft";
import { MyDesignsSkeleton } from "./my-designs-loading";

const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const href = "/account/designs";
const filters = ["All designs", "Drafts", "Requests", "Quoted"] as const;
type Filter = typeof filters[number];
const viewKey = (owner: string) => `memora:my-designs-view:${owner}`;

function readLibraryView(owner: string): { filter: Filter; scroll: number } {
  try {
    const value = JSON.parse(sessionStorage.getItem(viewKey(owner)) ?? "{}");
    return {
      filter: filters.find((filter) => filter === value.filter) ?? "All designs",
      scroll: Number.isFinite(value.scroll) ? Math.max(0, value.scroll) : 0,
    };
  } catch {
    return { filter: "All designs", scroll: 0 };
  }
}

function rememberLibraryView(owner: string, filter: Filter, scroll: number) {
  try { sessionStorage.setItem(viewKey(owner), JSON.stringify({ filter, scroll })); } catch { /* View preferences are optional. */ }
}

type Draft = {
  lifecycle: "draft";
  id: string;
  title: string;
  origin: "From idea" | "From preset";
  designType: "Custom" | "Preset";
  updatedAt: number;
  saved: boolean;
  preview?: DesignPreviewDescriptor;
  href: string;
  details: { label: string; value: string }[];
  remove: () => boolean;
};

function readDesigns(storage: Storage, owner: string): Draft[] {
  const original = listOriginalDesigns(storage, owner).map(({ id, draft, updatedAt, savedAt }): Draft => {
    const session = draft.shapeSession;
    const configuration = session?.selectedId ? session.configurations[session.selectedId] : undefined;
    const services = configuration && selectedOriginalEngravings(configuration);
    return {
      id: `original:${id}`, title: originalDesignDisplayTitle(draft), origin: "From idea", designType: "Custom", lifecycle: "draft",
      updatedAt, href: `/design/new/${id}?entry=designs`, saved: Boolean(savedAt),
      details: [
        { label: "Shape", value: session?.selectedId ? "Selected" : "In progress" },
        { label: "Material", value: (configuration && originalMaterialLabel(configuration)) || draft.material || "Open decision" },
        { label: "Gemstones", value: configuration?.placements.length ? `${configuration.placements.length} placed in preview`
          : configuration?.gemstonePreference ? "Preference for jeweler review" : configuration?.gemstoneChoice === "none" ? "None" : "Open decision" },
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
    const query = new URLSearchParams({ preset: "1", design, ...(reference?.chapter && { collection: reference.chapter }) });
    return {
      id: `preset:${scope.templateId}:${design}`, title: workspace.title ?? "Preset ring design", origin: "From preset", updatedAt, lifecycle: "draft",
      designType: workspace.rings.some((ring) => ring.kind === "design" &&
        presetDesignRequests(workspace.creativeByRing?.[ring.id] ?? emptyCreative).applied.length > 0) ? "Custom" : "Preset",
      href: `/design/${scope.templateId}?${query}`,
      saved: Boolean(savedAt),
      preview: active?.templateId && active.configuration ? describeCartDesign({ templateId: active.templateId }, active.configuration.variantId,
        active.configuration.stones.map(({ optionId, ...stone }) => ({ ...stone, gemstoneOptionId: optionId }))) : undefined,
      details: workspace.rings.flatMap((ring, index) => {
        const label = workspace.rings.length > 1 ? `Ring ${index + 1} · ` : "";
        if (!ring.configuration) return [{ label: label + "Shopping bag", value: "Bag reference saved" }];
        const { size, package: engraving, stones, includeMemory, textEngraving } = ring.configuration;
        return [
          { label: label + "Ring size", value: size || "Open decision" },
          { label: label + "Gemstones", value: stones.length ? `${stones.length} selected` : "None selected" },
          { label: label + "Personalization", value: [engraving && (engraving !== "NONE" || !textEngraving) && publicRingPackageNames[engraving], textEngraving && "Text engraving", includeMemory && "Digital Memory preview"]
            .filter(Boolean).join(" · ") || "Open decision" },
        ];
      }),
      remove: () => deleteSavedPresetDesign(storage, scope, updatedAt),
    };
  });
  return [...original, ...preset].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function MyDesigns() {
  const { owner, checking, failed, retry } = useStudioOwner(true);
  const [view, setView] = useState<string>();
  const [deleting, setDeleting] = useState<Draft>();
  const [data, setData] = useState<{ owner: string; drafts: Draft[] | null }>();
  const [refresh, setRefresh] = useState(0);
  const [libraryView, setLibraryView] = useState<{ owner: string; filter: Filter; scroll: number }>();
  const restoredOwner = useRef<string>(undefined);
  const accountOwner = owner?.accountId && owner.key;

  useEffect(() => {
    if (!accountOwner || checking || failed) return;
    const frame = requestAnimationFrame(() => setLibraryView({ owner: accountOwner, ...readLibraryView(accountOwner) }));
    return () => cancelAnimationFrame(frame);
  }, [accountOwner, checking, failed]);

  useEffect(() => {
    if (!libraryView || !data?.drafts || checking || failed || accountOwner !== libraryView.owner ||
        data.owner !== libraryView.owner || restoredOwner.current === libraryView.owner) return;
    const frame = requestAnimationFrame(() => {
      restoredOwner.current = libraryView.owner;
      if (libraryView.scroll) window.scrollTo({ top: libraryView.scroll, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [accountOwner, checking, data, failed, libraryView]);

  useEffect(() => {
    if (!owner?.accountId || checking || failed) return;
    const sync = () => {
      try { setData({ owner: owner.key, drafts: readDesigns(localStorage, owner.key) }); }
      catch { setData({ owner: owner.key, drafts: null }); }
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
  }, [owner, checking, failed, refresh]);

  if (checking) return <MyDesignsSkeleton />;
  if (failed) return <div className="grid justify-items-start gap-3">
    <p role="alert">Your account couldn’t be verified.</p>
    <Button type="button" variant="customer-secondary" size="customer" onClick={retry}>Try again</Button>
  </div>;
  if (!owner?.accountId) return <div className="grid justify-items-start gap-3">
    <p className="text-customer-muted">Sign in to view designs saved for your account on this device.</p>
    <Button asChild variant="customer-primary" size="customer"><StorefrontLink href={accountSignInHref(href)}>Sign in</StorefrontLink></Button>
  </div>;
  if (data?.owner !== owner.key || libraryView?.owner !== owner.key) return <MyDesignsSkeleton />;
  if (!data.drafts) return <div className="grid justify-items-start gap-3">
    <p role="alert">Designs saved on this device couldn’t be read.</p>
    <Button type="button" variant="customer-secondary" size="customer" onClick={() => setRefresh((value) => value + 1)}>Try again</Button>
  </div>;

  const { filter } = libraryView;
  const drafts = filter === "Drafts" ? data.drafts.filter(({ lifecycle }) => lifecycle === "draft") : data.drafts;
  const requestsUnavailable = filter === "Requests" || filter === "Quoted";
  const selected = drafts.find(({ id }) => id === view);
  const removal = deleting && drafts.find(({ id, updatedAt }) => id === deleting.id && updatedAt === deleting.updatedAt);
  const remember = () => rememberLibraryView(owner.key, filter, window.scrollY);
  return <>
    <p className="mb-5 max-w-xl text-customer-muted">Drafts are saved on this device for your account.</p>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-customer-border pb-4">
      <div role="group" aria-label="Filter designs" className="flex flex-wrap gap-x-2">
        {filters.map((next) => <Button key={next} type="button" variant={next === filter ? "customer-secondary" : "customer-tertiary"}
          size="customer" aria-pressed={next === filter} onClick={() => {
            rememberLibraryView(owner.key, next, 0);
            setLibraryView({ owner: owner.key, filter: next, scroll: 0 });
          }}>{next}</Button>)}
      </div>
      <Button asChild variant="customer-secondary" size="customer"><StorefrontLink href="/design">Start a design</StorefrontLink></Button>
    </div>
    {requestsUnavailable ? <p role="status" className="py-8 text-customer-muted">Online quotation {filter === "Requests" ? "requests" : "records"} are temporarily unavailable.</p>
      : !drafts.length ? <p className="py-8 text-customer-muted">You don’t have any drafts on this device yet.</p>
        : <ul className="divide-y divide-customer-border">{drafts.map((draft) => <li key={draft.id}
          className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
          <div className="flex min-w-0 items-center gap-4">
            <div role={!draft.preview ? "img" : undefined} aria-label={!draft.preview ? "Design preview unavailable" : undefined}>
              <ConfiguredDesignThumbnail design={draft.preview} className="w-20 rounded-md sm:w-28" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif text-2xl wrap-anywhere">{draft.title}</h3>
              <p className="mt-1 text-sm text-customer-muted">{draft.designType} · {draft.origin} · {draft.saved ? "Saved draft" : "Recovery draft"} ·{" "}
                <time dateTime={new Date(draft.updatedAt).toISOString()}>{date.format(draft.updatedAt)}</time>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="customer-primary" size="customer"><StorefrontLink href={draft.href} onNavigate={remember}>Continue designing</StorefrontLink></Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="customer-tertiary" size="customer" aria-label={`Options for ${draft.title}`}><Ellipsis aria-hidden /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setView(draft.id)}>View design</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(draft)}>Delete draft</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </li>)}</ul>}
    <OperationalDialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setView(undefined); }}
      title={selected?.title ?? "Saved design"} description="Read-only summary of the draft saved on this device."
      actions={selected && <Button asChild variant="customer-primary" size="customer"><StorefrontLink href={selected.href} onNavigate={remember}>Continue designing</StorefrontLink></Button>}>
      <dl className="divide-y divide-customer-border text-left">{selected?.details.map(({ label, value }) => <div key={label}
        className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
        <dt className="text-sm text-customer-muted">{label}</dt><dd className="text-sm font-medium">{value}</dd>
      </div>)}</dl>
    </OperationalDialog>
    <StandardConfirmation open={Boolean(removal)} onOpenChange={(open) => { if (!open) setDeleting(undefined); }}
      title="Delete this draft?" description="This removes the saved Studio draft from this device. It does not change your shopping bag or orders."
      cancelLabel="Keep draft" confirmLabel="Delete draft" destructive
      failureMessage="This draft may have changed or couldn’t be deleted. Try again."
      onConfirm={async () => {
        if (!removal) return false;
        await verifyStudioAccount(owner, AbortSignal.timeout(10_000));
        const removed = removal.remove();
        setRefresh((value) => value + 1);
        return removed;
      }} />
  </>;
}
