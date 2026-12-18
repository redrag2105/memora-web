"use client";

import { ArrowUpRight } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { buttonVariants } from "@/components/ui/button";
import { useDirtyNavigation } from "@/components/ui/use-dirty-navigation";
import { emptyAtelierBrief } from "@/lib/catalog/atelier-brief";
import { creativeRequests, recoverLegacyCreative, type AtelierCreativeState } from "@/lib/catalog/atelier-creative-state";
import { listOriginalDesigns, readOriginalDesign, saveOriginalDesign, type OriginalDesignDraft } from "@/lib/catalog/original-design-draft";
import { AtelierContext, AtelierPanel, AtelierShell, type AtelierMode } from "./atelier-shell";
import { AtelierDesignBrief, EmptyAtelierCanvas, OriginalDesignLoading } from "./atelier-creative";
import { AtelierConversation } from "./atelier-conversation";
import { PresetMaterialSwatch } from "@/components/collection/product/preset-material-swatch";
import productStyles from "@/components/collection/product/preset-product.module.css";
import { StudioOwnerContext, useStudioOwner } from "./use-studio-owner";
import { StudioLeaveDialog } from "./editorial/studio-save";
import type { LeaveIntent } from "@/components/ui/use-dirty-navigation";

const initial: OriginalDesignDraft = { title: "", profile: "", material: "", gemstone: "", brief: emptyAtelierBrief };
const preferenceInput = "min-h-11 w-full rounded-lg border border-ring-primary/20 bg-white px-3 text-base font-normal";
const preferences = {
  profile: { label: "Shape or profile", choices: ["Soft curves", "Sculptural signet", "Straight profile"] },
  gemstone: { label: "Gemstone preference", choices: ["No stone", "One focal stone", "Multiple stones"] },
  finish: { label: "Finish preference", choices: ["Polished", "Brushed", "Mixed finish"] },
  personalization: { label: "Personalization preference", choices: ["Text engraving", "A memory detail", "No personalization"] },
} as const;
const metals = [{ label: "Yellow gold", code: "YG18K" }, { label: "White gold", code: "WG18K" },
  { label: "Rose gold", code: "RG18K" }, { label: "Platinum", code: "PT950" }] as const;
const newDesign = () => `/design/new/${crypto.randomUUID()}`;

export function AtelierEntry() {
  const { owner } = useStudioOwner();
  const [saved, setSaved] = useState<{ owner: string; designs: { id: string; title: string }[] }>();
  useEffect(() => {
    if (!owner?.accountId) return;
    const frame = requestAnimationFrame(() => {
      try {
        const designs = listOriginalDesigns(localStorage, owner.key).map(({ id, draft }) => ({ id, title: draft.title.trim() || "Untitled ring" }));
        setSaved({ owner: owner.key, designs });
      } catch { setSaved(undefined); }
    });
    return () => cancelAnimationFrame(frame);
  }, [owner]);
  return <main className="mx-auto min-h-[65dvh] w-full max-w-4xl px-5 py-14 text-ring-primary sm:px-8 sm:py-20">
    <h1 className="mb-7 text-4xl leading-tight">Design Studio</h1>
    <div className="grid gap-4 sm:grid-cols-2">
      <Link href="/design/new" prefetch={false} className="rounded-2xl bg-(--luminous-ocean) p-5 text-white transition-colors hover:bg-(--luminous-midnight) motion-reduce:transition-none">
        <span className="flex items-center justify-between gap-3 text-lg font-bold">Create from scratch <ArrowUpRight size={18} aria-hidden /></span>
        <span className="mt-2 block text-sm text-(--luminous-glacier)">Start an independent ring brief.</span>
      </Link>
      <Link href="/collection" className="rounded-2xl border border-ring-primary/18 bg-white/70 p-5 transition-colors hover:bg-white motion-reduce:transition-none">
        <span className="flex items-center justify-between gap-3 text-lg font-bold">Browse existing designs <ArrowUpRight size={18} aria-hidden /></span>
        <span className="mt-2 block text-sm text-(--luminous-muted)">Choose a published ring to configure or refine.</span>
      </Link>
    </div>
    {owner?.accountId && saved?.owner === owner.key && saved.designs.length > 0 && <section className="mt-10" aria-label="Saved original designs">
      <h2 className="text-xl font-semibold">Saved on this device</h2>
      <ul className="mt-2 divide-y divide-ring-primary/12">
        {saved.designs.map(({ id, title }) => <li key={id}><Link className="flex min-h-12 items-center justify-between gap-2 py-2 text-sm font-semibold" href={`/design/new/${id}`}>
          <span className="wrap-anywhere">{title}</span><ArrowUpRight size={15} aria-hidden />
        </Link></li>)}
      </ul>
    </section>}
  </main>;
}

export function OriginalDesignWorkspace({ id }: { id: string }) {
  const session = useContext(StudioOwnerContext);
  const key = session?.owner?.accountId ? session.owner.key : undefined;
  return key ? <OriginalDraft key={`${key}:${id}`} id={id} owner={key} /> : <OriginalDesignLoading />;
}

function OriginalDraft({ id, owner }: { id: string; owner: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState<OriginalDesignDraft>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<AtelierMode>("customize");
  const [leave, setLeave] = useState<LeaveIntent>();
  const lastFocus = useRef<HTMLElement | null>(null);
  const creative = draft.creative ?? recoverLegacyCreative(draft.brief);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved ?? initial);
  const allowNavigation = useDirtyNavigation({
    dirty, unload: dirty, storefront: true,
    onLeave(intent) { lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setLeave(intent); },
  });

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const existing = readOriginalDesign(localStorage, owner, id);
        if (existing) { setDraft(existing.draft); setSaved(existing.draft); }
      } catch { setError("The draft could not be read from this device."); }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [id, owner]);

  function save(snapshot = draft) {
    try {
      saveOriginalDesign(localStorage, owner, id, snapshot);
      setSaved(snapshot);
      setError("");
      return true;
    } catch {
      setError("The draft could not be saved. Keep Studio open to retain your work.");
      return false;
    }
  }

  useEffect(() => {
    if (!ready || !dirty) return;
    const persist = () => { try { saveOriginalDesign(localStorage, owner, id, draft); } catch { /* Manual save reports storage errors. */ } };
    const timer = window.setTimeout(persist, 420);
    window.addEventListener("pagehide", persist);
    document.addEventListener("visibilitychange", persist);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", persist);
      document.removeEventListener("visibilitychange", persist);
    };
  }, [ready, dirty, owner, id, draft]);

  function changeCreative(update: (state: AtelierCreativeState) => AtelierCreativeState) {
    setDraft((current) => ({ ...current, brief: emptyAtelierBrief, creative: update(current.creative ?? recoverLegacyCreative(current.brief)) }));
  }

  function depart(intent: LeaveIntent) {
    setLeave(undefined);
    allowNavigation(() => { void intent.proceed(); });
  }

  function startAnother() {
    if (dirty && !save()) return;
    allowNavigation(() => router.push(newDesign()));
  }

  if (!ready) return <OriginalDesignLoading />;
  const title = draft.title.trim() || "Untitled ring";
  const applied = creativeRequests(creative).applied;
  const status = error ? "Draft could not be saved" : saved ? "Device draft" : "Private draft";
  return <AtelierShell origin="CREATE_FROM_SCRATCH" back={{ href: "/design", label: "Studio entry" }} header={{ status, onSave: () => save(), onNew: startAnother }}
    context={<AtelierContext name={title} source="Original design" status={status} mode={mode} onMode={setMode} />}
    overlays={<StudioLeaveDialog open={Boolean(leave)} mode="unfinished" busy={false} canSave={false} canKeepDraft error={error || undefined}
      onClose={() => setLeave(undefined)} onCart={() => {}} onCheckCart={() => {}}
      onDraft={() => { if (leave && save()) depart(leave); }} onDiscard={() => { if (leave) depart(leave); }}
      restoreFocus={() => lastFocus.current?.focus({ preventScroll: true })} />}>
    <div className="min-w-0">
      <EmptyAtelierCanvas onInspire={(prompt) => {
        changeCreative((state) => ({ ...state, topic: "inspiration", draft: [state.draft, prompt].filter(Boolean).join("\n").slice(0, 1200) }));
        setMode("customize"); requestAnimationFrame(() => document.getElementById("atelier-prompt")?.focus());
      }} />
      <AtelierDesignBrief summary="Your design preferences" onEdit={() => setMode("configure")}
        fields={[
          { label: "Shape", value: draft.profile }, { label: "Material", value: draft.material }, { label: "Gemstone", value: draft.gemstone },
          { label: "Ring size", value: draft.size }, { label: "Finish", value: draft.finish }, { label: "Personalization", value: draft.personalization },
          ...applied.map((item, index) => ({ label: `Request ${index + 1}`, value: item.text })),
        ]} />
    </div>
    <div className="min-w-0 space-y-3">
      {error && <p role="alert" className="rounded-lg border border-customer-error/20 bg-white p-3 text-sm text-customer-error">{error}</p>}
      <AtelierConversation hidden={mode !== "customize"} owner={owner} creative={creative} onChange={changeCreative} onAccept={(state) => {
        const snapshot = { ...draft, brief: emptyAtelierBrief, creative: state };
        if (!save(snapshot)) return false;
        setDraft(snapshot);
        return true;
      }} />
      <AtelierPanel mode="configure" title="Shape your brief" hidden={mode !== "configure"} editorial>
        <p className="mb-4 text-sm text-(--luminous-muted)">These preferences are part of your brief. Compatibility is confirmed during design review.</p>
        <div className="grid gap-x-4 gap-y-4 min-[450px]:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-semibold">Design title<input className={preferenceInput} value={draft.title} maxLength={90}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
          <label className="grid gap-1.5 text-sm font-semibold">Size preference<input className={preferenceInput} value={draft.size ?? ""} maxLength={32}
            placeholder="Not decided" onChange={(event) => setDraft({ ...draft, size: event.target.value })} />
            <Link className="text-xs underline underline-offset-4" href="/sizing">Size guide</Link></label>
          <fieldset className={`min-w-0 min-[450px]:col-span-2 ${productStyles.controlTokens}`}><legend className="mb-1.5 text-sm font-semibold">Material preference</legend>
            <div className={productStyles.swatches}>
              {draft.material && !metals.some(({ label }) => label === draft.material) && <p className="w-full text-sm">From your brief · {draft.material}</p>}
              {metals.map(({ label, code }) => <button type="button" key={label} aria-pressed={draft.material === label}
                onClick={() => setDraft({ ...draft, material: draft.material === label ? "" : label })}><PresetMaterialSwatch name={label} code={code} />{label}</button>)}
            </div>
            <button type="button" className="min-h-11 px-2 text-xs underline" aria-pressed={!draft.material} onClick={() => setDraft({ ...draft, material: "" })}>Help me choose</button>
          </fieldset>
          {(Object.keys(preferences) as (keyof typeof preferences)[]).map((key) => {
            const { label, choices } = preferences[key];
            const value = draft[key] ?? "";
            return <label key={key} className="grid gap-1.5 text-sm font-semibold">{label}
              <select className={preferenceInput} value={value} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}>
                <option value="">Not decided</option>
                {value && !choices.some((choice) => choice === value) && <option>{value}</option>}
                {choices.map((choice) => <option key={choice}>{choice}</option>)}
              </select>
            </label>;
          })}
        </div>
      </AtelierPanel>
      <section aria-label="Pricing" className="rounded-xl border border-ring-primary/12 bg-white/72 p-4">
        <p className="text-sm font-bold">Quotation required</p>
        <p className="mt-1 text-sm text-(--luminous-muted)">An estimate is available after a design has been reviewed.</p>
        <button type="button" className={buttonVariants({ variant:"customer-secondary", size:"customer", className:"mt-3" })} onClick={() => save()}>Save draft</button>
      </section>
    </div>
  </AtelierShell>;
}
