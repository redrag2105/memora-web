"use client";

import { useId, useState, type ReactNode } from "react";
import { ArrowUpRight, Fingerprint, Sparkles, ShoppingBag, Type, AudioLines } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { formatVND } from "@/lib/formatters";
import {
  demoFees, demoFonts, demoMemoryEligible, demoProfiles, demoServices, demoSignatureStatus, engravingKind, newDemoChoice,
  replaceDemoChoice, replaceDemoChoices, serviceNames, signatureDemoEstimate, signatureDemoIssues, zoneNames,
  type DemoChoice, type SignatureDemo,
} from "@/lib/catalog/signature-demo";
import { DigitalMemoryBenefit } from "./digital-memory-benefit";
import { SignatureSampleArtwork } from "./published-engraving-slot";
import { DemoWaveform } from "./signature-demo-audio";
import { updateSignatureDemo, useSignatureDemo } from "./use-signature-demo";
import type { PublicRingPackage } from "@/lib/catalog/public-catalog";
import { EngravingSelect } from "./engraving-select";
import { MemoryDiscoveryDrawer } from "./memory-discovery-drawer";
import type { SignatureAtelierController, SignatureAtelierEntry } from "./use-signature-atelier";
import styles from "./preset-product.module.css";

const serviceIcons = { FINGERPRINT: Fingerprint, SOUNDWAVE: AudioLines, TEXT: Type };
const focusLink = "min-h-11 text-left text-sm font-semibold underline decoration-ring-primary/40 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2";
const sectionId = (ringId: string) => `signature-demo-${ringId}`;

function Artwork({ choice, compact, styleCode, sampleSvg, resolveStyle }: {
  choice: DemoChoice; compact?: boolean; styleCode?: string; sampleSvg?: string; resolveStyle?: boolean;
}) {
  return <div className={`grid min-w-0 place-items-center overflow-hidden rounded-lg bg-ring-background-warm px-3 text-ring-primary ${compact ? "min-h-14" : "min-h-24"}`}>
    {choice.service === "TEXT"
      ? <span className={`w-full text-center [overflow-wrap:anywhere] ${compact ? "text-base" : "text-2xl"} ${choice.font === "serif" ? "font-serif" : "font-sans"}`}>
        {choice.text || <span className="text-shop-muted">Your words</span>}
      </span> : choice.service === "SOUNDWAVE" && choice.method === "now" && choice.recording
        ? <DemoWaveform envelope={choice.recording.envelope} />
        : <SignatureSampleArtwork service={choice.service} code={styleCode ?? (choice.service === "FINGERPRINT" ? choice.frame : undefined)}
          sampleSvg={sampleSvg} resolveStyle={resolveStyle}
          className={`max-w-full object-contain ${compact ? "h-12" : "h-20"}`} />}
  </div>;
}

function SignatureDialog({ onClose, title, description, returnFocus, children }: {
  onClose: () => void; title: string; description: string; returnFocus?: HTMLElement | null; children: ReactNode;
}) {
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent appearance="luminous" layout="selection" className="max-h-[calc(100dvh-2rem)] gap-3 overflow-y-auto overscroll-contain motion-reduce:animate-none"
      onCloseAutoFocus={(event) => {
        if (document.querySelector('[data-slot="dialog-content"][data-state="open"]')) {
          event.preventDefault();
        } else if (returnFocus?.isConnected) {
          event.preventDefault();
          returnFocus.focus();
        }
      }}>
      <DialogTitle className="pr-10">{title}</DialogTitle>
      <DialogDescription>{description}</DialogDescription>
      {children}
    </DialogContent>
  </Dialog>;
}

export function PersonalizationSection({ ringId, exitHref, heading = true, supported, fee, onOptionsChange, onMemoryOpen, initial, atelier }: {
  ringId: string; exitHref?: string; heading?: boolean;
  supported: readonly PublicRingPackage[];
  fee?: (service: PublicRingPackage) => number | undefined;
  onOptionsChange?: (previous: SignatureDemo, next: SignatureDemo) => void;
  onMemoryOpen?: (open: boolean) => void;
  initial?: SignatureDemo;
  atelier: SignatureAtelierController;
}) {
  const state = useSignatureDemo(ringId, initial);
  const id = useId();
  const [dialog, setDialog] = useState<"review" | "clear">();
  const [trigger, setTrigger] = useState<HTMLElement>();
  const issues = signatureDemoIssues(state);
  const choices = demoServices.flatMap((service) => state.choices.find((choice) => choice.service === service) ?? []);
  function update(edit: (current: SignatureDemo) => SignatureDemo) {
    const next = edit(state);
    onOptionsChange?.(state, next);
    updateSignatureDemo(ringId, () => next);
  }
  const close = () => setDialog(undefined);
  function open(value: typeof dialog, element: HTMLElement) { setTrigger(element); setDialog(value); }
  function getEntry(service: DemoChoice["service"], snapshot = state): SignatureAtelierEntry | undefined {
    const choice = snapshot.choices.find((value) => value.service === service);
    if (!choice) return undefined;
    const kind = engravingKind(choice.service);
    return {
      choice, style: kind ? snapshot.styles?.[kind] : undefined, demo: snapshot, getEntry: (next) => getEntry(next, snapshot),
      commit: (draft, style) => update(() => {
        const current = snapshot;
        const next = replaceDemoChoice(current, draft);
        return kind ? { ...next, focus: kind, styles: style ? { ...next.styles, [kind]: style } : next.styles } : next;
      }),
    };
  }
  function openEditor(service: DemoChoice["service"], element: HTMLElement) {
    const entry = getEntry(service);
    if (entry) atelier.open(entry, element);
  }

  return <div id={sectionId(ringId)} tabIndex={-1} className={`${styles.controlTokens} grid min-w-0 scroll-mt-28 gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring-primary`}>
    <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3">
      {heading && <h2 className={styles.groupTitle}>Personalization</h2>}
      <p className="text-xs text-shop-muted">Text and combinations · Demo</p>
    </div>
    <fieldset className={styles.packageOptions}>
      <legend className="sr-only">Engraving services</legend>
      <button type="button" aria-pressed={!choices.length} className={styles.noEngraving}
        onClick={(event) => { if (choices.length) open("clear", event.currentTarget); }}>
        <span className={styles.noneIndicator} aria-hidden /><Sparkles size={19} strokeWidth={1.5} aria-hidden />
        <span className={styles.packageName}><strong>No engraving</strong><span className={styles.packageFee}>Included</span></span>
      </button>
      {demoServices.map((service) => {
        const Icon = serviceIcons[service];
        const checked = choices.some((choice) => choice.service === service);
        const published = service !== "TEXT" && supported.includes(service);
        const price = published ? fee?.(service) : undefined;
        return <label key={service}>
          <input type="checkbox" checked={checked} aria-label={serviceNames[service]} aria-describedby={issues[service] ? `${id}-${service}` : undefined}
            onChange={(event) => {
              const selected = event.target.checked;
              const next = replaceDemoChoices(state, selected ? [...state.choices, newDemoChoice(service)]
                : state.choices.filter((choice) => choice.service !== service));
              update(() => next);
              if (selected && service === "TEXT") {
                const entry = getEntry(service, next);
                if (entry) atelier.open(entry, event.currentTarget);
              }
            }} />
          <Icon size={19} strokeWidth={1.5} aria-hidden />
          <span className={styles.packageName}>
            <strong>{serviceNames[service]}</strong>
            <span className={styles.packageFee}>{!published ? `Demo · +${formatVND(demoFees[service])}`
              : price === undefined ? "Priced in estimate" : price === 0 ? "Included" : `+${formatVND(price)}`}</span>
          </span>
        </label>;
      })}
    </fieldset>
    {choices.length > 0 && <ul className="divide-y divide-ring-primary/12">
      {choices.map((choice) => <li key={choice.service} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
        <div className="min-w-0 py-2">
          <strong className="block text-sm font-semibold">{serviceNames[choice.service]}</strong>
          <p className="text-xs leading-relaxed text-shop-muted">{choice.prepared ? demoSignatureStatus(choice) :
            choice.service === "FINGERPRINT" ? "In-store capture after deposit" :
              choice.service === "SOUNDWAVE" ? "Recording after deposit" : "Choose text and font"}</p>
        </div>
          <button type="button" className={focusLink} aria-label={`${choice.prepared ? "Edit" : "Set up"} ${serviceNames[choice.service]}`}
            onClick={(event) => openEditor(choice.service, event.currentTarget)}>{choice.prepared ? "Edit" : "Set up"}</button>
        {issues[choice.service] && <p className="col-span-full text-sm text-customer-error" role="status" id={`${id}-${choice.service}`}>{issues[choice.service]}</p>}
      </li>)}
    </ul>}
    {demoMemoryEligible(choices) && <DigitalMemoryBenefit variant="compact" selected={state.memory}
      onChange={(memory) => update((current) => ({ ...current, memory }))}>
      <MemoryDiscoveryDrawer onOpenChange={(open) => onMemoryOpen?.(open)} />
    </DigitalMemoryBenefit>}
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <button type="button" className={focusLink} onClick={(event) => open("review", event.currentTarget)}>Review engraving details</button>
      {exitHref && <StorefrontLink href={exitHref} prefetch={false} className="inline-flex min-h-11 items-center text-xs text-shop-muted underline underline-offset-4">
        Use published options
      </StorefrontLink>}
    </div>
    {dialog === "review" && <SignatureDialog title="Review engraving details" returnFocus={trigger} onClose={close}
      description="The 3D view shows one official sample on supported models. Demo zones and personal previews are illustrative.">
      {choices.length === 0 ? <p>No engraving selected.</p> : <ul className="divide-y divide-ring-primary/12">
        {choices.map((choice) => {
          const kind = engravingKind(choice.service);
          const code = kind ? state.styles?.[kind] : undefined;
          return <li key={choice.service} className="grid grid-cols-[minmax(0,6rem)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3">
          <Artwork choice={choice} compact styleCode={code} />
          <div className="min-w-0">
            <h3 className="font-semibold">{serviceNames[choice.service]}</h3>
            <p className="text-xs text-shop-muted">{zoneNames[choice.zone]} · {demoSignatureStatus(choice)}</p>
            {choice.service === "FINGERPRINT" && <p className="text-xs text-shop-muted">Illustrative fingerprint</p>}
            {choice.service === "TEXT" && <p className="text-xs text-shop-muted">{demoFonts[choice.font]}</p>}
            <button type="button" className={focusLink} onClick={() => {
              if (trigger) openEditor(choice.service, trigger);
              close();
            }}>Edit {serviceNames[choice.service]}</button>
          </div>
          {issues[choice.service] && <p className="col-span-full text-customer-error">{issues[choice.service]}</p>}
        </li>;
        })}
      </ul>}
      {state.memory && <p className="text-sm text-shop-muted">Digital Memory selected for this ring.</p>}
      <EngravingSelect label="Demo capability" value={state.profile}
        options={Object.entries(demoProfiles).map(([value, name]) => ({ value: value as SignatureDemo["profile"], name }))}
        onChange={(profile) => update((current) => ({ ...current, profile }))} />
      <DialogClose asChild><Button type="button" size="customer" variant="customer-secondary" className="justify-self-end">Done</Button></DialogClose>
    </SignatureDialog>}
    {dialog === "clear" && <SignatureDialog title="Choose No engraving?" description="This clears the selected services and their previews from this demo ring."
      returnFocus={trigger} onClose={close}>
      <div className="flex flex-wrap justify-end gap-2">
        <DialogClose asChild><Button type="button" size="customer" variant="customer-secondary">Cancel</Button></DialogClose>
        <Button type="button" size="customer" variant="customer-primary" onClick={() => { update((current) => replaceDemoChoices(current, [])); close(); }}>Clear engravings</Button>
      </div>
    </SignatureDialog>}
  </div>;
}

export function SignatureDemoPurchase({ ringId, actionClassName, buyClassName, bagClassName, configurationReady = true, onReview, figures, beforePurchase }: {
  ringId: string; actionClassName?: string; buyClassName?: string; bagClassName?: string; configurationReady?: boolean; onReview?: () => void;
  figures?: ReactNode;
  beforePurchase?: () => boolean;
}) {
  const state = useSignatureDemo(ringId);
  const { total, ready } = signatureDemoEstimate(state);
  const [result, setResult] = useState<{ mode: "buy" | "bag"; trigger: HTMLElement }>();
  const [prompt, setPrompt] = useState("");
  function proceed(mode: "buy" | "bag", element: HTMLElement) {
    if (beforePurchase && !beforePurchase()) return;
    if (!configurationReady || !ready) {
      setPrompt(configurationReady ? "Finish the engraving setup to continue." : "Review the ring configuration to continue.");
      onReview?.();
      if (configurationReady) requestAnimationFrame(() => document.getElementById(sectionId(ringId))?.focus());
      return;
    }
    setPrompt("");
    setResult({ mode, trigger: element });
  }
  return <>
    {figures ?? <div className="grid gap-1 px-4 py-2 sm:px-5">
      <span className="text-xs text-shop-muted">Simulated estimate</span>
      <strong className="font-serif text-3xl font-medium" aria-live="polite">{formatVND(total)}</strong>
      <p className="text-xs text-shop-muted">Sample ring and engraving fees</p>
    </div>}
    {prompt && (!ready || !configurationReady) && <p role="status" className="mt-2 text-xs text-shop-muted">{prompt}</p>}
    <div className={actionClassName ?? "grid grid-cols-1 gap-2 px-4 pb-4 min-[375px]:grid-cols-2"}>
      <Button type="button" variant="customer-primary" size="customer" className={buyClassName} onClick={(event) => proceed("buy", event.currentTarget)}>
        Buy Now <ArrowUpRight size={16} aria-hidden />
      </Button>
      <Button type="button" variant="customer-secondary" size="customer" className={bagClassName} onClick={(event) => proceed("bag", event.currentTarget)}>
        <ShoppingBag size={16} aria-hidden /> Add to bag
      </Button>
    </div>
    {result && <SignatureDialog title={result.mode === "buy" ? "Simulated checkout" : "Simulated bag"} returnFocus={result.trigger}
      description="This is the end of the demo. Your ring configuration stays in this tab." onClose={() => setResult(undefined)}>
      <p className="text-sm text-shop-muted">A live purchase requires the published catalog, pricing and checkout.</p>
      <DialogClose asChild><Button type="button" variant="customer-secondary" size="customer" className="justify-self-end">Back to ring</Button></DialogClose>
    </SignatureDialog>}
  </>;
}
