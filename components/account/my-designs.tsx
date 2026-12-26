"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { OperationalDialog, StandardConfirmation } from "@/components/ui/folio-dialogs";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStudioOwner, verifyStudioAccount } from "@/components/shop/designer/use-studio-owner";
import { accountSignInHref } from "@/lib/account-destination";
import { deleteOriginalDesign, listOriginalDesigns, originalDesignDisplayTitle } from "@/lib/catalog/original-design-draft";
import { originalMaterialLabel, selectedOriginalEngravings } from "@/lib/catalog/original-shape-session";
import { publicRingPackageNames } from "@/lib/catalog/public-catalog";
import { deleteSavedPresetDesign, initialRingId, listSavedPresetDesigns } from "@/lib/catalog/studio-draft";
import { MyDesignsSkeleton } from "./my-designs-loading";

const filters = ["All designs", "Drafts", "Quotation requests", "Quoted"] as const;
const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const href = "/account/designs";

type Draft = {
  id: string;
  title: string;
  origin: "Original" | "Preset";
  updatedAt: number;
  href: string;
  details: { label: string; value: string }[];
  remove: () => boolean;
};

function readDesigns(storage: Storage, owner: string): Draft[] {
  const original = listOriginalDesigns(storage, owner).map(({ id, draft, updatedAt }): Draft => {
    const session = draft.shapeSession;
    const configuration = session?.selectedId ? session.configurations[session.selectedId] : undefined;
    const services = configuration && selectedOriginalEngravings(configuration);
    return {
      id: `original:${id}`, title: originalDesignDisplayTitle(draft), origin: "Original", updatedAt, href: `/design/new/${id}`,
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
    const { updatedAt, workspace } = record;
    const reference = workspace.rings.find(({ id }) => id === initialRingId);
    const query = new URLSearchParams({ preset: "1", design, ...(reference?.chapter && { collection: reference.chapter }) });
    return {
      id: `preset:${scope.templateId}:${design}`, title: workspace.title ?? "Preset ring design", origin: "Preset", updatedAt,
      href: `/design/${scope.templateId}?${query}`,
      details: workspace.rings.flatMap((ring, index) => {
        const label = workspace.rings.length > 1 ? `Ring ${index + 1} · ` : "";
        if (ring.kind === "cart") return [{ label: label + "Shopping bag", value: "Bag reference saved" }];
        const { size, package: engraving, stones, includeMemory, textEngraving } = ring.configuration;
        return [
          { label: label + "Ring size", value: size || "Open decision" },
          { label: label + "Gemstones", value: stones.length ? `${stones.length} selected` : "None selected" },
          { label: label + "Personalization", value: [engraving && publicRingPackageNames[engraving], textEngraving && "Text for review", includeMemory && "Digital Memory preview"]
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
  const [filter, setFilter] = useState<typeof filters[number]>("All designs");
  const [view, setView] = useState<string>();
  const [deleting, setDeleting] = useState<Draft>();
  const [data, setData] = useState<{ owner: string; drafts: Draft[] | null }>();
  const [refresh, setRefresh] = useState(0);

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
  if (data?.owner !== owner.key) return <MyDesignsSkeleton />;
  if (!data.drafts) return <div className="grid justify-items-start gap-3">
    <p role="alert">Designs saved on this device couldn’t be read.</p>
    <Button type="button" variant="customer-secondary" size="customer" onClick={() => setRefresh((value) => value + 1)}>Try again</Button>
  </div>;

  const drafts = data.drafts;
  const selected = drafts.find(({ id }) => id === view);
  const removal = deleting && drafts.find(({ id, updatedAt }) => id === deleting.id && updatedAt === deleting.updatedAt);
  const quotations = filter === "Quotation requests" || filter === "Quoted";
  return <>
    <p className="mb-5 max-w-xl text-customer-muted">Drafts are saved on this device for your account.</p>
    <div role="group" aria-label="Filter designs" className="flex flex-wrap gap-2 border-b border-customer-border pb-4">
      {filters.map((label) => <Button key={label} type="button" size="customer"
        variant={filter === label ? "customer-primary" : "customer-secondary"} aria-pressed={filter === label}
        onClick={() => setFilter(label)}>{label}</Button>)}
    </div>
    {quotations ? <p role="status" className="py-8 text-customer-muted">Online design quotations are currently unavailable.</p>
      : !drafts.length ? <p className="py-8 text-customer-muted">You don’t have any drafts saved on this device yet.</p>
        : <ul className="divide-y divide-customer-border">{drafts.map((draft) => <li key={draft.id}
          className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
          <div className="min-w-0">
            <h2 className="font-serif text-2xl wrap-anywhere">{draft.title}</h2>
            <p className="mt-1 text-sm text-customer-muted">{draft.origin} draft ·{" "}
              <time dateTime={new Date(draft.updatedAt).toISOString()}>{date.format(draft.updatedAt)}</time>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="customer-primary" size="customer"><StorefrontLink href={draft.href}>Continue editing</StorefrontLink></Button>
            <Button type="button" variant="customer-secondary" size="customer" onClick={() => setView(draft.id)}>View design</Button>
            <Button type="button" variant="customer-danger-link" size="customer" onClick={() => setDeleting(draft)}>Delete draft</Button>
          </div>
        </li>)}</ul>}
    <Button asChild variant="customer-secondary" size="customer" className="mt-5"><StorefrontLink href="/design">Go to Studio</StorefrontLink></Button>
    <OperationalDialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setView(undefined); }}
      title={selected?.title ?? "Saved design"} description="Read-only summary of the draft saved on this device."
      actions={selected && <Button asChild variant="customer-primary" size="customer"><StorefrontLink href={selected.href}>Continue editing</StorefrontLink></Button>}>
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
