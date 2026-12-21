"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useMemo, useState } from "react";
import { Ray, Vector3 } from "three";
import { ArrowLeft, ArrowRight, Fingerprint, AudioLines, Type, CircleOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { CustomGemstoneLayer } from "@/components/3d/custom-gemstone-layer";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { memoraSizeMeasurements } from "@/lib/catalog/memora-size-measurements";
import { originalEngravingServices, selectedOriginalEngravings, shapeGeometry, type ShapeArtifact, type ShapeAttempt, type ShapeConfiguration } from "@/lib/catalog/original-shape-session";
import { fixtureBodyName, geometryFixtures } from "@/lib/design-geometry/fixture-models";
import { revalidatePlacements, type PlacementPlan } from "@/lib/design-geometry/placement-operations";
import type { RingSurface } from "@/lib/design-geometry/ring-surface";
import type { StoneAppearance } from "@/lib/design-geometry/custom-placement";
import { cn } from "@/lib/utils";
import { studioActionsFrame, studioGrid, StudioPreviewCaption, studioSteps } from "./editorial/studio-layout";
import { StudioProgress } from "./editorial/studio-navigation";
import { StudioOption } from "./editorial/studio-controls";
import styles from "./ivory-creation.module.css";

const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const bodyNodes = [fixtureBodyName];
const noOp = () => {};
const metals = {
  yellow: { name: "Yellow gold", color: "#d9ae5e" },
  white: { name: "White gold", color: "#d5dde0" },
  rose: { name: "Rose gold", color: "#e0a18c" },
} as const;
const stones = [
  ["Emerald green", "#12896b", "square"],
  ["Ruby red", "#aa194d", "round"],
  ["Sapphire blue", "#2364bc", "oval"],
] as const;
const engraving = { NONE: "No engraving", TEXT: "Text", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" } as const;
const steps = studioSteps.map((step) => ({
  ...step, label: step.id === "gemstone" ? "Gemstones" : step.id === "size" ? "Ring size" : step.label,
}));
type Step = (typeof steps)[number]["id"];
const stepTitles: Record<Step, string> = {
  material: "Choose your metal.", gemstone: "A touch of brilliance.", size: "Find your fit.",
  package: "Make it personal.", ready: "Your design, together.",
};
const serviceIcons = { NONE: CircleOff, TEXT: Type, FINGERPRINT: Fingerprint, SOUNDWAVE: AudioLines };
const placementMessages = {
  RAY_MISS: "Tap a visible part of the ring.", OVERLAP: "The stones would overlap. Try another position.",
  SYMMETRY_UNAVAILABLE: "The opposite surface could not be verified.",
  PROTECTED_ENGRAVING: "This area is reserved for engraving.", PROHIBITED_SURFACE: "This surface cannot hold the selected stone.",
  SCALE_UNAVAILABLE: "This option needs a verified physical scale.",
  BODY_UNAVAILABLE: "The model surface is unavailable.", INVALID_INPUT: "Choose a supported preview stone.",
  REVISION_MISMATCH: "The saved anchor belongs to a different model. Choose a new surface.",
};
const sizes = Object.keys(memoraSizeMeasurements);
const input = "min-h-11 rounded-lg border border-ring-primary/20 bg-white px-3 text-base";

export function AtelierArtifactImage({ artifact, label }: { artifact: ShapeArtifact; label: string }) {
  if (artifact.kind !== "reference-image" && artifact.kind !== "concept-image") return null;
  return <figure className={styles.artifact}>
    <Image src={artifact.src} width={840} height={840} alt={label} unoptimized />
    <figcaption>{artifact.kind === "reference-image" ? "Private reference image" : "Illustrative concept image"} · {label}</figcaption>
  </figure>;
}

export function SculpturalWorkbench({ entry, mode, configuration, update, name, revisionCaption, revisions, footer, stageActions, shapePanel, shapeTaskTitle,
  intentions, onReview, onConfigure, onSaveReview, reviewSaved }: {
  entry: ShapeAttempt; mode: "choose" | "configure" | "review" | "compare" | "shape-task";
  configuration: ShapeConfiguration; update: (configuration: ShapeConfiguration) => void;
  name: string; revisionCaption: string; revisions?: React.ReactNode; footer?: React.ReactNode;
  stageActions?: React.ReactNode; shapePanel?: React.ReactNode; shapeTaskTitle?: string;
  intentions?: Record<string, string>; onReview: () => void; onConfigure: () => void; onSaveReview: () => void;
  reviewSaved?: boolean;
}) {
  const [step, setStep] = useState<Step>("material");
  const [interactionContext, setInteractionContext] = useState({ id: entry.id, mode });
  const [placementMode, setPlacementMode] = useState(false);
  const [stoneIndex, setStoneIndex] = useState(0);
  const [symmetry, setSymmetry] = useState(false);
  const [setting, setSetting] = useState<"rim" | "prongs">("rim");
  const [moving, setMoving] = useState<string>();
  const [surface, setSurface] = useState<RingSurface>();
  const [failedFor, setFailedFor] = useState<string>();
  const [notice, setNotice] = useState("");
  const [placementError, setPlacementError] = useState(false);
  const [orbit, setOrbit] = useState(false);
  const [command, setCommand] = useState<StudioViewCommand>();
  const [sample, setSample] = useState<{ ray: Ray }>();
  const revision = useMemo(() => shapeGeometry(entry), [entry]);
  const fixture = entry.artifact?.fixture;
  const metal = configuration.metal;
  const size = configuration.size ?? "";
  const services = selectedOriginalEngravings(configuration);
  const currentStep = mode === "review" ? "ready" : step;
  const stepIndex = steps.findIndex(({ id }) => id === currentStep);
  const metalColor = metal ? metals[metal].color : "#d5dde0";
  const [label, color, cut] = stones[stoneIndex];
  const stone: StoneAppearance = { label, color, cut, provenance: { kind: "fixture" },
    dimensions: { unit: "normalized", length: .092, width: .077, depth: .048 } };
  const activePlacement = mode === "configure" && step === "gemstone" && placementMode;
  const movingPlacement = configuration.placements.find(({ id }) => id === moving);
  // Keep raw placements. A failed revalidation changes the visible set only.
  const validated = useMemo(() => {
    void size;
    return surface?.status === "ready" && surface.revision.revisionId === revision.revisionId
      ? revalidatePlacements(surface, configuration.placements) : [];
  }, [configuration.placements, revision.revisionId, size, surface]);
  const unresolved = configuration.placements.length - validated.length;
  const usable = surface?.status === "ready" && surface.revision.revisionId === entry.id;

  function clearPlacement() {
    setPlacementMode(false); setMoving(undefined); setSample(undefined); setNotice(""); setPlacementError(false);
  }

  if (interactionContext.id !== entry.id || interactionContext.mode !== mode) {
    if (interactionContext.id !== entry.id) setStep("material");
    setInteractionContext({ id: entry.id, mode });
    clearPlacement();
  }

  function chooseStep(next: Step) {
    if (next === currentStep) return;
    clearPlacement();
    if (next === "ready") { onReview(); return; }
    if (mode === "review") onConfigure();
    setStep(next);
    requestAnimationFrame(() => document.getElementById("atelier-step-heading")?.focus({ preventScroll: true }));
  }

  function applyMetal(next: keyof typeof metals) {
    update({ ...configuration, metal: next });
  }

  function commit(plan: PlacementPlan) {
    if (plan.status === "blocked") {
      setPlacementError(true);
      setNotice(placementMessages[plan.reason]);
      return;
    }
    update({ ...configuration, placements: [
      ...configuration.placements.filter(({ id }) => !plan.replaced.includes(id)), ...plan.additions,
    ] });
    setMoving(undefined);
    setPlacementError(false);
    setNotice(plan.additions.length === 2 ? "Pair saved for this revision." : "Placement saved for this revision.");
  }
  if (process.env.NODE_ENV !== "development" || !fixture) return <p role="status">Shape preview unavailable.</p>;
  const configuring = mode === "configure" || mode === "review";
  const values = {
    material: metal ? metals[metal].name : "Open choice",
    gemstone: configuration.placements.length ? `${configuration.placements.length} placed` : "Open choice",
    size: size ? `Size ${size}` : "Open choice",
    package: services?.length ? services.map((item) => engraving[item]).join(", ") : services ? "No engraving" : "Optional",
    ready: reviewSaved ? "Saved on this device" : "Check your design",
  };
  const metalPreference = (Object.keys(metals) as (keyof typeof metals)[]).find((key) => metals[key].name.toLowerCase() === intentions?.Material?.toLowerCase());
  const sizePreference = intentions?.["Ring size"]?.match(/\d+(?:[.,]\d+)?/)?.[0]?.replace(",", ".");
  const panelTitle = configuring ? stepTitles[currentStep] : mode === "shape-task" ? shapeTaskTitle
    : mode === "compare" ? "Compare shapes." : "Choose your shape.";
  return <section className={cn(studioGrid, styles.bench)} data-pavilion-stage aria-label="Original design workbench">
    <StudioProgress current={configuring ? currentStep : undefined} steps={steps} values={configuring ? values : {}}
      onSelect={chooseStep} disabled={() => !configuring} />
    <figure className={styles.modelStage}>
      <div className={styles.modelIdentity}>
        <p>{name}</p><span>{revisionCaption}</span>
      </div>
      <div className={styles.stage} data-private-atelier-canvas data-placement-error={placementError && activePlacement || undefined}>
        <RingCanvasErrorBoundary resetKey={entry.id} onError={() => setFailedFor(entry.id)} fallback={<p className="grid h-full place-items-center">This shape could not be displayed.</p>}>
          <StudioRingCanvas modelUrl={`/qa/geometry/model/${fixture}`} metalColor={metalColor} command={command}
            autoRotate={orbit && !activePlacement} onReady={noOp} onUnavailable={() => setFailedFor(entry.id)} pageScroll atelierLighting="pavilion"
            renderSurfaceLayer={(model) => <CustomGemstoneLayer key={entry.id} model={model} intent={{
              revision, stone, setting, moving, snap: !symmetry, symmetric: symmetry,
            }} bodyNodes={bodyNodes} enabled={activePlacement} metalColor={metalColor} sample={sample}
              placements={validated} placementRecords={configuration.placements} onSurface={setSurface} onCommit={commit} />} />
        </RingCanvasErrorBoundary>
      </div>
      <StudioPreviewCaption title={name} atelier ready={usable && failedFor !== entry.id} autoRotate={orbit && !activePlacement}
        onView={(action) => setCommand({ action })} onOrbit={() => { if (!activePlacement) setOrbit(!orbit); }}>
        Development fixture · {geometryFixtures[fixture].label}
      </StudioPreviewCaption>
      <p className={styles.fitStatus}>On Hand and On Model require compatible fitting calibration.</p>
      {failedFor === entry.id && <p role="status" className={styles.fitStatus}>The 3D preview is unavailable on this device.</p>}
      {configuring && revisions}
      {stageActions}
    </figure>
    <aside className={styles.toolPanel} aria-labelledby="atelier-step-heading" data-atelier-panel>
      <header className={styles.panelHeading}>
        {(configuring || mode !== "shape-task") && <p className={styles.stepLabel}>
          {configuring ? `Step ${String(stepIndex + 1).padStart(2, "0")} / 05` : "Shape study"}
        </p>}
        <h2 id="atelier-step-heading" tabIndex={-1} data-atelier-editorial>{panelTitle}</h2>
      </header>
      <div key={configuring ? currentStep : mode} className={styles.panelBody} data-atelier-panel-body data-lenis-prevent
        role="region" aria-label="Step options" tabIndex={0}>
      {mode === "configure" && <>
        <section key={step} aria-label={steps[stepIndex].label} className={styles.toolBody}>
          {step === "material" && <>
            <p>Choose an appearance for this preview. A jeweler assesses material compatibility for the design.</p>
            {intentions?.Material && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Material}</p>
              {metalPreference && metal !== metalPreference && <button type="button" className={styles.link} onClick={() => applyMetal(metalPreference)}>Apply appearance</button>}
            </div>}
            <div>{(Object.keys(metals) as (keyof typeof metals)[]).map((key) =>
              <StudioOption key={key} selected={key === metal} onSelect={() => applyMetal(key)}>
                <span className={styles.metalSwatch} data-metal={key} aria-hidden />{metals[key].name}
              </StudioOption>)}</div>
          </>}
          {step === "gemstone" && <>
            <p>Stones and settings are illustrative. Choose a stone, then use placement mode to tap a surface.</p>
            {intentions?.Gemstones && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Gemstones}{intentions["Areas of interest"] ? ` · ${intentions["Areas of interest"]}` : ""}</p></div>}
            <div>{stones.map(([name], index) => <StudioOption key={name} selected={index === stoneIndex}
              onSelect={() => { setStoneIndex(index); setSample(undefined); setNotice(""); setPlacementError(false); }}>
              <span className={styles.stoneSwatch} data-stone={index} aria-hidden />{name}
            </StudioOption>)}</div>
            <label className="flex min-h-11 items-center gap-2">Setting <select className={input} value={setting} onChange={(event) => setSetting(event.target.value === "prongs" ? "prongs" : "rim")}>
              <option value="rim">Rim</option><option value="prongs">Prongs</option>
            </select></label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={symmetry} onChange={(event) => setSymmetry(event.target.checked)} /> Symmetric pair</label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="customer-secondary" size="customer" disabled={!usable}
                onClick={() => { clearPlacement(); setPlacementMode(!placementMode); }}>{activePlacement ? "Exit placement" : "Place a stone"}</Button>
              {activePlacement && <Button type="button" variant="customer-secondary" size="customer" onClick={() =>
                setSample({ ray: new Ray(new Vector3(0, 1, symmetry || movingPlacement?.pairedWith ? .065 : .025), new Vector3(0, -1, 0)) })}>Place on crown</Button>}
            </div>
            <p role="status" data-placement-error={placementError || undefined}>{notice || (activePlacement ? "Placement active. Drag to orbit. Tap to place." : `${validated.length} visible placements`)}</p>
            {configuration.placements.length > 0 && <ul className="grid gap-2">{configuration.placements.map((entry, index) => {
              const restored = validated.some(({ id }) => id === entry.id);
              return <li key={entry.id} className="flex flex-wrap items-center gap-x-2 border-t border-ring-primary/12 pt-1">
                <span className="mr-auto">{entry.stone.label} {index + 1}{!restored && " · Needs review"}</span>
                <button type="button" className={styles.link} disabled={!usable} onClick={() => {
                  const index = stones.findIndex(([label]) => label === entry.stone.label);
                  if (index >= 0) setStoneIndex(index);
                  setSetting(entry.setting); setSymmetry(Boolean(entry.pairedWith)); setSample(undefined);
                  setMoving(entry.id); setPlacementMode(true); setPlacementError(false); setNotice("Tap a new surface for this placement.");
                }}>Move</button>
                <button type="button" className={styles.link} onClick={() => {
                  setMoving(undefined);
                  update({ ...configuration, placements: configuration.placements.filter(({ id }) => id !== entry.id && id !== entry.pairedWith) });
                }}>{entry.pairedWith ? "Remove pair" : "Remove"}</button>
              </li>;
            })}</ul>}
          </>}
          {step === "size" && <>
            <p>Save a MEMORA size with your concept. Physical fit is verified during assessment.</p>
            {intentions?.["Ring size"] && <div className={styles.intent}><p>Mentioned in your idea · {intentions["Ring size"]}</p>
              {sizePreference && sizes.includes(sizePreference) && size !== sizePreference &&
                <button type="button" className={styles.link} onClick={() => update({ ...configuration, size: sizePreference })}>Use this size preference</button>}
            </div>}
            <output aria-label="Selected ring size" className={styles.sizeReadout}>{size || "—"}</output>
            <div className={styles.sizeRuler} role="group" aria-label="MEMORA size guide" data-lenis-prevent>
              {sizes.map((value) => <button key={value} type="button" aria-pressed={size === value} aria-label={`Size ${value}`}
                onClick={() => update({ ...configuration, size: value })}>{value}</button>)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StorefrontLink href="/sizing" className={styles.quietLink}>Size guide</StorefrontLink>
              {size && <button type="button" className={styles.quietLink} onClick={() => update({ ...configuration, size: "" })}>Choose later</button>}
            </div>
          </>}
          {step === "package" && <>
            <p>Optional. Save one or more service intentions. Compatibility and source handling require the approved personalization workflow.</p>
            {intentions?.Engraving && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Engraving}</p></div>}
            <div>{(["NONE", ...originalEngravingServices] as const).map((key) => {
              const Icon = serviceIcons[key];
              const selected = key === "NONE" ? services?.length === 0 : services?.includes(key) ?? false;
              return <StudioOption key={key} selected={selected} onSelect={() => update({
                ...configuration, engraving: undefined,
                personalization: key === "NONE" ? [] : selected ? (services ?? []).filter((item) => item !== key) : [...(services ?? []), key],
              })}><Icon size={18} aria-hidden />{engraving[key]}</StudioOption>;
            })}</div>
          </>}
          {unresolved > 0 && <p role="status">{unresolved} saved {unresolved === 1 ? "placement needs" : "placements need"} review. The records are kept for this revision.</p>}
        </section>
      </>}
      {mode === "review" && <section aria-label="Design summary" className={styles.toolBody}>
        <dl className={styles.designSummary}>
          <div><dt>Shape</dt><dd>{geometryFixtures[fixture].label}</dd></div>
          <div><dt>Metal</dt><dd>{metal ? metals[metal].name : "Open decision"}</dd></div>
          <div><dt>Gemstones</dt><dd>{configuration.placements.length ? configuration.placements.map((item) => item.stone.label).join(", ") : "No placements saved"}</dd></div>
          <div><dt>Ring size</dt><dd>{size || "Open decision"}</dd></div>
          <div><dt>Personalization</dt><dd>{values.package}</dd></div>
        </dl>
        {unresolved > 0 && <p>{unresolved} placements need review.</p>}
        <p>This concept stays on this device. Physical fit and manufacturing feasibility require Jeweler assessment before quotation.</p>
        {reviewSaved && <p role="status">Concept saved on this device.</p>}
      </section>}
      {(mode === "choose" || mode === "compare") && <section className={styles.toolBody}>
        <p>Explore the ring body before configuring. Selecting a revision to view keeps your chosen shape intact.</p>
        {revisions}
      </section>}
      {mode === "shape-task" && <section className={cn(styles.toolBody, styles.shapeTask)}>{shapePanel}</section>}
      </div>
      {footer && <div className={styles.panelFooter}>{footer}</div>}
      {configuring && <div className={cn(studioActionsFrame, styles.stepFooter)}>
        <span>{stepIndex + 1} / {steps.length}</span>
        {stepIndex > 0 && <Button type="button" size="customer" variant="customer-secondary" onClick={() => chooseStep(steps[stepIndex - 1].id)}>
          <ArrowLeft size={15} aria-hidden /> Back
        </Button>}
        <Button type="button" size="customer" variant="sculptural-studio" disabled={mode === "review" && reviewSaved}
          onClick={() => mode === "review" ? onSaveReview() : chooseStep(steps[stepIndex + 1].id)}>
          {mode === "review" ? "Save concept" : stepIndex === steps.length - 2 ? "Review design" : "Continue"}
          {mode !== "review" && <ArrowRight size={15} aria-hidden />}
        </Button>
      </div>}
    </aside>
  </section>;
}
