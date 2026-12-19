"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { DesignFromScratchLink } from "@/components/ui/design-from-scratch-link";
import { useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { buttonVariants } from "@/components/ui/button";
import { useDirtyNavigation } from "@/components/ui/use-dirty-navigation";
import { emptyAtelierBrief } from "@/lib/catalog/atelier-brief";
import { creativeRequests, recoverLegacyCreative, toggleAtelierInspiration, type AtelierCreativeState } from "@/lib/catalog/atelier-creative-state";
import { hasOriginalDesignWork, originalDesignWorkKey, listOriginalDesigns, readOriginalDesign, saveOriginalDesign, type OriginalDesignDraft } from "@/lib/catalog/original-design-draft";
import { AtelierContext, AtelierNewDesignDialog, AtelierPanel, AtelierShell, AtelierWorkspaceTabs, type AtelierMode } from "./atelier-shell";
import { AtelierDesignBrief, EmptyAtelierCanvas, OriginalDesignLoading } from "./atelier-creative";
import { AtelierConversation } from "./atelier-conversation";
import { AtelierChoices } from "./atelier-choices";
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
  return <main className="min-h-[65dvh] bg-(--luminous-porcelain) px-5 py-10 text-(--luminous-ocean) [font-family:var(--luminous-sans)] sm:px-8 sm:py-16">
    <div className="mx-auto max-w-6xl">
    <h1 className="mb-6 text-5xl leading-tight italic [font-family:var(--luminous-emphasis)] sm:text-6xl">Design Studio</h1>
    <div className="grid gap-4 sm:grid-cols-2">
      <article className="flex flex-col overflow-hidden rounded-2xl border border-ring-primary/14 bg-white/65">
        <div className="grid aspect-[2.2] place-items-center bg-(--luminous-glacier)/45">
          <Image src="/showcase/atelier/yellow-signet.webp" alt="Gold Memora signet from the catalog" width={400} height={400} className="aspect-square h-full max-h-58 w-auto object-contain" />
        </div>
        <div className="grid flex-1 gap-3 p-5 sm:p-7">
          <h2 className="text-2xl [font-family:var(--luminous-sans)]">Start with a preset</h2>
          <p className="text-sm leading-relaxed text-(--luminous-muted)">Browse a signature design and personalize its details.</p>
          <Link href="/collection" className={buttonVariants({ variant: "customer-secondary", size: "customer", className: "justify-self-start" })}>Browse collections <ArrowUpRight size={16} aria-hidden /></Link>
        </div>
      </article>
      <article className="flex flex-col overflow-hidden rounded-2xl bg-(--luminous-ocean) text-(--luminous-porcelain)">
        <div className="grid aspect-[2.2] place-items-center bg-[radial-gradient(ellipse_at_center,var(--luminous-lapis),var(--luminous-midnight))]">
          <Image src="/showcase/atelier/rose-bypass.webp" alt="Rose-gold ring shown as design inspiration" width={400} height={400} className="aspect-square h-full max-h-58 w-auto object-contain" />
        </div>
        <div className="grid flex-1 gap-3 p-5 sm:p-7">
          <h2 className="text-2xl [font-family:var(--luminous-sans)]">Start from scratch</h2>
          <p className="text-sm leading-relaxed text-(--luminous-glacier)">Create a new ring brief inspired by your own idea.</p>
          <DesignFromScratchLink className={buttonVariants({ variant: "customer-inverse", size: "customer", className: "justify-self-start" })}>Create a new design <ArrowUpRight size={16} aria-hidden /></DesignFromScratchLink>
        </div>
      </article>
    </div>
    {owner?.accountId && saved?.owner === owner.key && saved.designs.length > 0 && <section className="mt-10" aria-label="Saved original designs">
      <h2 className="text-xl font-semibold">Saved on this device</h2>
      <ul className="mt-2 divide-y divide-ring-primary/12">
        {saved.designs.map(({ id, title }) => <li key={id}><Link className="flex min-h-12 items-center justify-between gap-2 py-2 text-sm font-semibold" href={`/design/new/${id}`}>
          <span className="wrap-anywhere">{title}</span><ArrowUpRight size={15} aria-hidden />
        </Link></li>)}
      </ul>
    </section>}
    </div>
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
  const [newWorkspace, setNewWorkspace] = useState(false);
  const lastFocus = useRef<HTMLElement | null>(null);
  const pauseSave = useRef(false);
  const creative = useMemo(() => draft.creative ?? recoverLegacyCreative(draft.brief), [draft.creative, draft.brief]);
  const hasWork = hasOriginalDesignWork(draft);
  const workKey = originalDesignWorkKey(draft);
  const dirty = workKey !== originalDesignWorkKey(saved ?? initial);
  const allowNavigation = useDirtyNavigation({
    dirty, unload: dirty, storefront: true,
    onLeave(intent) { pauseSave.current = true; lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setLeave(intent); },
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
      setSaved(hasOriginalDesignWork(snapshot) ? snapshot : undefined);
      setError("");
      return true;
    } catch {
      setError("The draft could not be saved. Keep Studio open to retain your work.");
      return false;
    }
  }

  const autosave = useEffectEvent(() => { if (!pauseSave.current && dirty) save(); });
  useEffect(() => {
    if (!ready || !dirty || leave) return;
    const persist = () => autosave();
    const hide = () => { if (document.visibilityState === "hidden") persist(); };
    const timer = window.setTimeout(persist, 420);
    window.addEventListener("pagehide", persist);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", persist);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [ready, dirty, workKey, leave]);

  function changeCreative(update: (state: AtelierCreativeState) => AtelierCreativeState) {
    setDraft((current) => ({ ...current, brief: emptyAtelierBrief, creative: update(current.creative ?? recoverLegacyCreative(current.brief)) }));
  }

  function depart(intent: LeaveIntent) {
    setLeave(undefined);
    allowNavigation(() => { void intent.proceed(); });
  }

  function startAnother() {
    if (dirty && !save()) return;
    setNewWorkspace(false);
    allowNavigation(() => router.push(newDesign()));
  }

  if (!ready) return <OriginalDesignLoading />;
  const title = draft.title.trim() || "Untitled ring";
  const applied = creativeRequests(creative).applied;
  const status = error ? "Draft could not be saved" : saved ? "Device draft" : "Private draft";
  return <AtelierShell origin="CREATE_FROM_SCRATCH" back={{ href: "/design", label: "Studio entry" }}
    header={{ status, onSave: () => save(), saveDisabled: !hasWork && !dirty, onNew: () => hasWork ? setNewWorkspace(true) : startAnother() }}
    context={<AtelierContext name={title} source="Original design" status={status} />}
    tools={<AtelierWorkspaceTabs mode={mode} onMode={setMode} />}
    overlays={<><AtelierNewDesignDialog open={newWorkspace} onClose={() => setNewWorkspace(false)} onContinue={startAnother} />
      <StudioLeaveDialog open={Boolean(leave)} mode="unfinished" busy={false} canSave={false} canKeepDraft error={error || undefined}
        onClose={() => { pauseSave.current = false; setLeave(undefined); }} onCart={() => {}} onCheckCart={() => {}}
        onDraft={() => { if (leave && save()) depart(leave); }} onDiscard={() => {
          if (!leave) return;
          setDraft(saved ?? initial);
          depart(leave);
        }} restoreFocus={() => lastFocus.current?.focus({ preventScroll: true })} /></>}>
    <div className="min-w-0">
      <EmptyAtelierCanvas selected={creative.inspiration} onInspire={(id) => changeCreative((state) => toggleAtelierInspiration(state, id))} />
      <AtelierDesignBrief onEdit={() => { setMode("configure"); requestAnimationFrame(() => document.getElementById("studio-step-title")?.focus()); }}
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
        <p className="mb-6 text-sm text-(--luminous-muted)">Choose preferences for your design brief. The atelier checks feasibility during review.</p>
        <div className="grid gap-6 divide-y divide-ring-primary/10 [&>div]:pt-4">
          <fieldset className={`min-w-0 ${productStyles.controlTokens}`}><legend className="mb-2 text-sm font-semibold">Material preference</legend>
            <div className={productStyles.swatches}>
              {draft.material && !metals.some(({ label }) => label === draft.material) && <p className="w-full text-sm">From your brief · {draft.material}</p>}
              {metals.map(({ label, code }) => <button type="button" key={label} aria-pressed={draft.material === label}
                onClick={() => setDraft({ ...draft, material: draft.material === label ? "" : label })}><PresetMaterialSwatch name={label} code={code} />{label}</button>)}
            </div>
            <button type="button" className="min-h-11 px-2 text-xs underline" aria-pressed={!draft.material} onClick={() => setDraft({ ...draft, material: "" })}>Help me choose</button>
          </fieldset>
          <div><label className="grid gap-2 text-sm font-semibold">Size preference<input className={preferenceInput} value={draft.size ?? ""} maxLength={32}
            placeholder="Not decided" onChange={(event) => setDraft({ ...draft, size: event.target.value })} /></label>
            <Link className="inline-flex min-h-11 items-center text-sm underline underline-offset-4" href="/sizing">Size guide</Link></div>
          {(Object.keys(preferences) as (keyof typeof preferences)[]).map((key) => {
            const { label, choices } = preferences[key];
            const value = draft[key] ?? "";
            const options = value && !choices.some((choice) => choice === value) ? [...choices, value] : choices;
            return <div key={key}><AtelierChoices label={label} value={value}
              choices={[...options.map((item) => ({ label: item, value: item })), { label: "Not decided", value: "" }]}
              onChange={(next) => setDraft({ ...draft, [key]: next })} /></div>;
          })}
          <div><details><summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Design title <span className="ml-2 text-xs font-normal text-shop-muted">Optional</span></summary>
            <input aria-label="Design title" className={preferenceInput} value={draft.title} maxLength={90}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></details></div>
        </div>
      </AtelierPanel>
      {hasWork && <section aria-label="Original design actions" className="flex flex-wrap items-center justify-between gap-2 border-t border-ring-primary/15 px-4 py-3">
        <p className="text-sm text-(--luminous-muted)">Original designs need a separate atelier quotation.</p>
        <button type="button" className={buttonVariants({ variant: "customer-secondary", size: "customer" })} onClick={() => {
          const brief = document.querySelector<HTMLDetailsElement>("#atelier-design-brief");
          if (brief) { brief.open = true; brief.querySelector("summary")?.focus(); }
        }}>Review brief</button>
      </section>}
    </div>
  </AtelierShell>;
}
