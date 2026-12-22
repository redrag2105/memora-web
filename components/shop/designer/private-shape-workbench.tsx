"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Ray, Vector3 } from "three";
import { ArrowLeft, ArrowRight, Fingerprint, AudioLines, Type, CircleOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PreviewModeSwitcher, type PreviewMode } from "@/components/ui/preview-tools";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { CustomGemstoneLayer } from "@/components/3d/custom-gemstone-layer";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { calibratedFittingSource, getFixtureFittingCalibration } from "@/components/collection/product/on-hand-calibration";
import { warmFittingPlate } from "@/components/collection/product/on-hand-skin";
import type { FittedPhotoMode } from "@/components/collection/product/on-hand-stage";
import { memoraSizeOptions } from "@/lib/catalog/memora-size-measurements";
import { publicCatalogMaterialNames } from "@/lib/catalog/public-catalog";
import { activeOriginalEngravingPlacements, originalEngravingServices, originalMaterialAppearance, originalStudioSteps, selectedOriginalEngravings, shapeGeometry, type OriginalConfigurationStep, type OriginalStudioStep, type ShapeArtifact, type ShapeAttempt, type ShapeConfiguration, type ShapeConfigurationEdit } from "@/lib/catalog/original-shape-session";
import { fixtureBodyName } from "@/lib/design-geometry/fixture-models";
import { planPlacement, revalidatePlacements, type PlacementPlan } from "@/lib/design-geometry/placement-operations";
import { revisionPlacementSurface, surfaceOrientation, type RingSurface } from "@/lib/design-geometry/ring-surface";
import { placementLimit, type CustomPlacement, type StoneAppearance } from "@/lib/design-geometry/custom-placement";
import { cn } from "@/lib/utils";
import { studioActionsFrame, studioGrid, StudioPreviewToolbar } from "./editorial/studio-layout";
import type { StudioStepStatus } from "./editorial/studio-navigation";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { motionEasing, motionTiming } from "@/lib/motion";
import { originalShapeModelPath } from "@/lib/catalog/shape-generation";
import { StudioOption } from "./editorial/studio-controls";
import { OriginalRingSize } from "./original-ring-size";
import styles from "./ivory-creation.module.css";

const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const OnHandStage = dynamic(() => import("@/components/collection/product/on-hand-stage").then(({ OnHandStage }) => OnHandStage), { ssr: false });
const keyboardOrbit = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const;
const bodyNodes = [fixtureBodyName];
const metals = {
  yellow: { name: "Yellow gold", color: "#d9ae5e" },
  rose: { name: "Rose gold", color: "#e0a18c" },
  white: { name: "White gold", color: "#e3dfd7" },
} as const;
const stones = [
  ["Emerald green", "#12896b", "square"],
  ["Ruby red", "#aa194d", "round"],
  ["Sapphire blue", "#2364bc", "oval"],
] as const;
const engraving = { NONE: "No engraving", TEXT: "Text", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" } as const;
type Step = OriginalConfigurationStep;
export type OriginalPlacementProgress = { revisionId: string; unresolved: number; placementError: boolean };
function materialName(configuration: ShapeConfiguration) {
  if (configuration.catalogMaterial) return publicCatalogMaterialNames[configuration.catalogMaterial.materialCode];
  return configuration.metal && metals[configuration.metal].name;
}
export function originalConfigurationProgress(configuration: ShapeConfiguration, reviewed: boolean, placement?: OriginalPlacementProgress) {
  const { size, placements, gemstoneChoice } = configuration;
  const metal = originalMaterialAppearance(configuration);
  const services = selectedOriginalEngravings(configuration);
  const unresolved = placement?.unresolved ?? 0;
  const values = {
    material: materialName(configuration) ?? "Choose a metal",
    gemstone: unresolved ? `${unresolved} to review` : placements.length ? `${placements.length} placed` : gemstoneChoice === "none" ? "No gemstones" : "Undecided",
    size: size ? `Size ${size}` : "Choose a size",
    package: services?.length ? services.map((item) => engraving[item]).join(", ") : services ? "No engraving" : "Optional",
    ready: reviewed ? "Saved on this device" : "Review concept",
  };
  const statuses: Record<Step, StudioStepStatus> = {
    material: metal ? "completed" : "pending",
    gemstone: unresolved || placement?.placementError ? "attention" : placements.length ? "completed" : gemstoneChoice === "none" ? "skipped" : "optional",
    size: !size ? "pending" : memoraSizeOptions.includes(size) ? "completed" : "attention",
    package: services ? services.length ? "completed" : "skipped" : "optional",
    ready: reviewed ? "completed" : "pending",
  };
  return { values, statuses };
}
const stepTitles: Record<Step, string> = {
  material: "Choose your metal.", gemstone: "A touch of brilliance.", size: "Made to fit you.",
  package: "Make it personal.", ready: "Your design, together.",
};
const nextLabels = { material: "Continue to gemstones", gemstone: "Continue to ring size",
  size: "Continue to personalization", package: "Review design", ready: "Save concept" } satisfies Record<Step, string>;
const serviceIcons = { NONE: CircleOff, TEXT: Type, FINGERPRINT: Fingerprint, SOUNDWAVE: AudioLines };
const placementMessages = {
  RAY_MISS: "Tap a visible part of the ring.", OVERLAP: "The stones would overlap. Try another position.",
  SYMMETRY_UNAVAILABLE: "The opposite surface could not be verified.",
  PROTECTED_ENGRAVING: "This area is reserved for engraving.", PROHIBITED_SURFACE: "This surface cannot hold the selected stone.",
  SCALE_UNAVAILABLE: "This option needs a verified physical scale.",
  BODY_UNAVAILABLE: "The model surface is unavailable.", INVALID_INPUT: "Choose a supported preview stone.",
  REVISION_MISMATCH: "The saved anchor belongs to a different model. Choose a new surface.",
  PLACEMENT_LIMIT: `This revision can hold up to ${placementLimit} stones. Remove one before adding another.`,
  SETTING_UNAVAILABLE: "This setting is unavailable for preview.",
};
const input = "min-h-11 rounded-lg border border-ring-primary/20 bg-white px-3 text-base";

export function AtelierArtifactImage({ artifact, label }: { artifact: ShapeArtifact; label: string }) {
  if (artifact.kind !== "reference-image" && artifact.kind !== "concept-image") return null;
  return <figure className={styles.artifact}>
    <Image src={artifact.src} width={840} height={840} alt={label} unoptimized />
    <figcaption>{artifact.kind === "reference-image" ? "Private reference image" : "Illustrative concept image"} · {label}</figcaption>
  </figure>;
}

export function SculpturalWorkbench({ entry, mode, configuration, update, name, revisionCaption, revisions, footer, stageActions,
  intentions, step, onStep, onPlacementProgress, onSaveReview, onPreviewState, preparing, reviewSaved, reveal }: {
  entry: ShapeAttempt; mode: "choose" | "configure" | "review" | "compare";
  configuration: ShapeConfiguration; update: (edit: ShapeConfigurationEdit) => void;
  name: string; revisionCaption: string; revisions?: React.ReactNode; footer?: (previewReady: boolean) => React.ReactNode;
  stageActions?: React.ReactNode;
  intentions?: Record<string, string>; step: Step; onStep: (step: OriginalStudioStep) => void; onSaveReview: () => void;
  onPlacementProgress: (progress: OriginalPlacementProgress) => void;
  onPreviewState: (preview: { id: string; state: "ready" | "failed" }) => void;
  preparing: boolean;
  reviewSaved?: boolean;
  reveal?: boolean;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const panelBodyRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const panelHeight = useRef<number>(undefined);
  const panelMotion = useRef<Animation>(undefined);
  const capabilityId = useId();
  const sizeFormId = useId();
  const [interactionContext, setInteractionContext] = useState({ id: entry.id, mode, step });
  const [placement, setPlacement] = useState<{ moving?: string }>();
  const [stoneIndex, setStoneIndex] = useState(0);
  const [symmetry, setSymmetry] = useState(false);
  const [setting, setSetting] = useState<"rim" | "prongs">("rim");
  const [surface, setSurface] = useState<RingSurface>();
  const [auditedFor, setAuditedFor] = useState<string>();
  const [failedFor, setFailedFor] = useState<string>();
  const [loadedFor, setLoadedFor] = useState<string>();
  const [notice, setNotice] = useState("");
  const [placementError, setPlacementError] = useState(false);
  const [placementReceipt, setPlacementReceipt] = useState<readonly CustomPlacement[]>();
  const [orbit, setOrbit] = useState(false);
  const [appearance, setAppearance] = useState<{ revisionId: string; metal: keyof typeof metals }>();
  const [fittedView, setFittedView] = useState<{ revisionId: string; mode: FittedPhotoMode }>();
  const [photoToolbar, setPhotoToolbar] = useState<HTMLDivElement | null>(null);
  const [command, setCommand] = useState<StudioViewCommand>();
  const [sample, setSample] = useState<{ ray: Ray }>();
  const revision = useMemo(() => shapeGeometry(entry), [entry]);
  const fixture = entry.artifact?.kind === "fixture-glb" ? entry.artifact.fixture : undefined;
  const isGenerated = entry.artifact?.kind === "generated-glb";
  const modelUrl = originalShapeModelPath(entry);
  const onReady = useCallback(() => setLoadedFor(entry.id), [entry.id]);
  const publishSurface = useCallback((next: RingSurface) => {
    setSurface(next);
    setAuditedFor(entry.id);
  }, [entry.id]);
  const previewAppearance = configuration.catalogMaterial && appearance?.revisionId === entry.id ? appearance.metal : undefined;
  const metal = previewAppearance ?? originalMaterialAppearance(configuration);
  const activeEngravings = useMemo(() => activeOriginalEngravingPlacements(configuration), [configuration]);
  const size = configuration.size ?? "";
  const services = selectedOriginalEngravings(configuration);
  const currentStep = mode === "review" ? "ready" : step;
  const stepIndex = originalStudioSteps.findIndex(({ id }) => id === currentStep);
  const metalColor = metals[metal ?? "white"].color;
  const [label, color, cut] = stones[stoneIndex];
  const stone: StoneAppearance = { label, color, cut, provenance: { kind: "fixture" },
    dimensions: { unit: "normalized", length: .092, width: .077, depth: .048 } };
  const activePlacement = mode === "configure" && step === "gemstone" && Boolean(placement);
  const moving = placement?.moving;
  const movingPlacement = configuration.placements.find(({ id }) => id === moving);
  const placementSurface = failedFor === entry.id ? undefined : revisionPlacementSurface(surface, revision);
  const placementStored = placementReceipt?.every((record) => configuration.placements.includes(record));
  const activePlacementError = placementError || placementStored === false;
  const placementFeedback = notice || (placementStored === false ? "Your design changed. Place the stone again."
    : placementStored ? placementReceipt?.length === 2 ? "Pair saved for this revision." : "Placement saved for this revision."
      : "Select the outer band to place the stone. Drag to rotate.");
  // Keep raw placements. A failed revalidation changes the visible set only.
  const validated = useMemo(() => {
    void size;
    return placementSurface ? revalidatePlacements(placementSurface, configuration.placements, activeEngravings) : [];
  }, [activeEngravings, configuration.placements, placementSurface, size]);
  const usable = Boolean(placementSurface);
  const previewReady = (fixture ? usable : loadedFor === entry.id) && failedFor !== entry.id;
  const previewFailed = !modelUrl || failedFor === entry.id || Boolean(fixture && auditedFor === entry.id && !usable);
  useEffect(() => {
    if (previewFailed || previewReady) onPreviewState({ id: entry.id, state: previewFailed ? "failed" : "ready" });
  }, [entry.id, onPreviewState, previewFailed, previewReady]);
  const calibration = getFixtureFittingCalibration(fixture);
  const fittingSource = useMemo(() => calibratedFittingSource(calibration, previewReady, modelUrl, metalColor, undefined, undefined,
    fixture && validated.length ? validated : undefined), [calibration, previewReady, modelUrl, metalColor, fixture, validated]);
  const showViewSelector = mode === "choose" || mode === "configure" || mode === "review";
  const photoMode = showViewSelector && !activePlacement && fittingSource && fittedView?.revisionId === entry.id ? fittedView.mode : null;
  const capability = placementSurface?.capability ?? "VIEW_ONLY";
  const pairsAvailable = Boolean(placementSurface?.symmetric);
  const unresolved = auditedFor === entry.id || failedFor === entry.id ? configuration.placements.length - validated.length : 0;
  useEffect(() => {
    onPlacementProgress({ revisionId: entry.id, unresolved, placementError: activePlacement && activePlacementError });
  }, [entry.id, unresolved, activePlacement, activePlacementError, onPlacementProgress]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (panelBodyRef.current) panelBodyRef.current.scrollTop = 0;
    const from = panelMotion.current?.playState === "running" ? panel.getBoundingClientRect().height : panelHeight.current;
    panelMotion.current?.cancel();
    const height = panel.getBoundingClientRect().height;
    panelHeight.current = height;
    if (!from || Math.abs(from - height) < 2 || prefersReducedMotion() ||
      !window.matchMedia("(min-width: 768px) and (min-height: 560px)").matches) return;
    panelMotion.current = panel.animate([{ blockSize: `${from}px` }, { blockSize: `${height}px` }],
      { duration: motionTiming.expressive, easing: motionEasing.enter });
  }, [currentStep, mode]);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const resize = new ResizeObserver(() => {
      if (panelMotion.current?.playState !== "running") panelHeight.current = panel.getBoundingClientRect().height;
    });
    resize.observe(panel);
    return () => { resize.disconnect(); panelMotion.current?.cancel(); };
  }, []);

  function clearPlacement() {
    setPlacement(undefined); setSample(undefined); setNotice(""); setPlacementError(false); setPlacementReceipt(undefined);
  }

  if (interactionContext.id !== entry.id || interactionContext.mode !== mode || interactionContext.step !== step) {
    setInteractionContext({ id: entry.id, mode, step });
    if (interactionContext.id !== entry.id) setFittedView(undefined);
    clearPlacement();
  }

  function chooseStep(next: OriginalStudioStep) {
    if (next === currentStep) return;
    onStep(next);
  }

  function enterPlacement(placementId?: string) {
    if (!usable) return;
    clearPlacement();
    setOrbit(false);
    if (photoMode) setNotice("Use 3D View to place the gemstone.");
    setPlacement({ moving: placementId });
    if (window.matchMedia("(max-width: 767px), (max-height: 559px)").matches) {
      stageRef.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }
  }

  function chooseView(next: PreviewMode) {
    if (activePlacement) return;
    if (next === "3d") { setFittedView(undefined); return; }
    if (!fittingSource) {
      toast.info(calibration && failedFor !== entry.id ? "Wait for the 3D preview to load." : "Try-on needs fitting calibration for this shape.", { id: "original-studio-fitting" });
      return;
    }
    toast.dismiss("original-studio-fitting");
    setFittedView({ revisionId: entry.id, mode: next });
  }

  function applyMetal(next: keyof typeof metals) {
    if (configuration.catalogMaterial) {
      setAppearance({ revisionId: entry.id, metal: next });
      return;
    }
    update((current) => ({ ...current, metal: next }));
  }

  function commit(plan: PlacementPlan) {
    setSample(undefined);
    if (plan.status === "blocked") {
      setPlacementReceipt(undefined);
      setPlacementError(true);
      setNotice(placementMessages[plan.reason]);
      return;
    }
    update((current) => current !== configuration ? current : {
      ...current, gemstoneChoice: undefined,
      placements: [...current.placements.filter(({ id }) => !plan.replaced.includes(id)), ...plan.additions],
    });
    setPlacement({});
    setPlacementError(false);
    setNotice("");
    setPlacementReceipt(plan.additions);
  }

  function placeFromKeyboard() {
    if (!placementSurface) return;
    if (fixture) {
      setSample({ ray: new Ray(new Vector3(0, 1, symmetry || movingPlacement?.pairedWith ? .065 : .025), new Vector3(0, -1, 0)) });
      return;
    }
    const hole = placementSurface.hole;
    if (!hole) return;
    const { tangent, bitangent } = surfaceOrientation(hole.axis);
    const intent = { revision, stone, setting, moving, snap: true, symmetric: false };
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const direction = tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent, Math.sin(angle));
      const ray = new Ray(hole.center.clone().addScaledVector(direction, 1.6), direction.negate());
      const plan = planPlacement(placementSurface, placementSurface.cast(ray), intent, validated, false,
        configuration.placements, activeEngravings);
      if (plan.status === "blocked" && plan.reason === "PLACEMENT_LIMIT") {
        commit(plan);
        return;
      }
      if (plan.status === "preview") {
        setSample({ ray });
        return;
      }
    }
    setPlacementError(true);
    setNotice("No clear point was found on the outer band. Try another position on the model or remove a placement.");
  }
  if (!modelUrl) return <p role="status">Shape preview unavailable.</p>;
  const configuring = mode === "configure" || mode === "review";
  const metalPreference = (Object.keys(metals) as (keyof typeof metals)[]).find((key) => metals[key].name.toLowerCase() === intentions?.Material?.toLowerCase());
  const sizing = mode === "configure" && step === "size";
  const panelTitle = configuring ? stepTitles[currentStep]
    : mode === "compare" ? "Compare shapes." : "Choose your shape.";
  return <section className={cn(studioGrid, styles.bench)} data-pavilion-stage data-shape-capability={capability} data-design-step={currentStep}
    data-preparing-preview={preparing || undefined} aria-hidden={preparing || undefined} inert={preparing || undefined}
    aria-label="Original design workbench">
    <figure className={styles.modelStage}>
      <div className={styles.modelIdentity}>
        <p>{name}</p>{!configuring && <span>{revisionCaption}</span>}
        {stageActions && <div className={styles.revisionContext}>{stageActions}</div>}
        {showViewSelector && <div className={styles.viewSelector}>
          <PreviewModeSwitcher value={photoMode ?? "3d"} onSelect={chooseView} disabled={(view) => view !== "3d" && activePlacement}
            onWarm={fittingSource && !activePlacement ? warmFittingPlate : undefined}
            description={!calibration ? capabilityId : undefined} />
          {!calibration && <span id={capabilityId} className="sr-only">Try-on needs fitting calibration for this shape.</span>}
        </div>}
      </div>
      <div ref={stageRef} className={styles.stage} data-private-atelier-canvas data-shape-reveal={reveal && previewReady && !preparing || undefined}
        data-fitting={photoMode || undefined}>
        <div className="absolute inset-0 cursor-grab active:cursor-grabbing focus-visible:outline-offset-[-4px]" inert={Boolean(photoMode)}
          role="group" aria-label="Ring preview. Use arrow keys to rotate." tabIndex={previewReady && !photoMode && !activePlacement ? 0 : undefined}
          onKeyDown={(event) => {
            const action = keyboardOrbit[event.key as keyof typeof keyboardOrbit];
            if (!action || activePlacement) return;
            event.preventDefault();
            setCommand({ action });
          }}>
          <RingCanvasErrorBoundary resetKey={entry.id} onError={() => setFailedFor(entry.id)} fallback={<p className="grid h-full place-items-center">This shape could not be displayed.</p>}>
            <StudioRingCanvas modelUrl={modelUrl} metalColor={metalColor} command={command} preserveView
              autoRotate={orbit && !activePlacement && !photoMode && mode !== "compare"} onReady={onReady} onUnavailable={() => setFailedFor(entry.id)} pageScroll atelierLighting="pavilion"
              renderSurfaceLayer={(model) => <CustomGemstoneLayer key={entry.id} model={model} intent={{
                revision, stone, setting, moving, snap: !symmetry, symmetric: pairsAvailable && symmetry,
              }} bodyNodes={fixture ? bodyNodes : undefined} generatedPreview={isGenerated} enabled={activePlacement && usable} metalColor={metalColor} sample={sample}
                placements={validated} placementRecords={configuration.placements} engravingPlacements={activeEngravings}
                onSurface={publishSurface} onCommit={commit} />} />
          </RingCanvasErrorBoundary>
        </div>
        {calibration && <div className={styles.fittingLayer}>
          <OnHandStage key={entry.id} name={name} calibration={calibration} mode={photoMode} source={fittingSource} fullscreen={false}
            studioToolbar={photoToolbar} fitNote="Visual fit preview" />
        </div>}
      </div>
      <StudioPreviewToolbar photo={Boolean(photoMode)} photoToolbar={setPhotoToolbar} ready={previewReady && !activePlacement} orbiting={orbit && !activePlacement}
        hint={previewReady && !activePlacement ? "Drag to rotate" : undefined}
        onZoom={(action) => setCommand({ action })} onOrbit={mode === "compare" ? undefined : () => setOrbit(!orbit)} />
      {activePlacement ? <div className={styles.placementDock}>
        <p role="status" className={styles.placementFeedback} data-placement-error={activePlacementError || undefined}>
          {placementFeedback}
        </p>
        <button type="button" className={styles.quietLink} onClick={() => {
          clearPlacement();
          if (fittedView) {
            requestAnimationFrame(() => {
              stageRef.current?.closest("figure")?.querySelector<HTMLElement>('[aria-label="Preview modes"] button[aria-pressed="true"]')
                ?.focus({ preventScroll: true });
              stageRef.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
            });
            return;
          }
          const heading = document.getElementById("atelier-step-heading");
          heading?.focus({ preventScroll: true });
          heading?.scrollIntoView({ block: "nearest", behavior: "instant" });
        }}>{fittedView?.mode === "hand" ? "Return to On Hand" : fittedView?.mode === "model" ? "Return to On Model" : "Return to gemstone options"}</button>
        {isGenerated && <button type="button" className={styles.quietLink} onClick={placeFromKeyboard}>
          {moving ? "Move to outer band" : "Place on outer band"}
        </button>}
      </div> : null}
      {failedFor === entry.id && <p role="status" className={styles.fitStatus}>The 3D preview is unavailable on this device.</p>}
    </figure>
    <aside ref={panelRef} className={styles.toolPanel} aria-labelledby="atelier-step-heading" data-atelier-panel>
      <header className={styles.panelHeading}>
        {(mode === "choose" || mode === "compare") && <p className={styles.stepLabel}>Shape Study</p>}
        {sizing && <p className={styles.stepLabel}>Size · Fit</p>}
        <h2 id="atelier-step-heading" tabIndex={-1} data-atelier-editorial>{panelTitle}</h2>
      </header>
      <div ref={panelBodyRef} className={styles.panelBody} data-atelier-panel-body data-lenis-prevent
        role="region" aria-label="Step options" tabIndex={0}>
      {mode === "configure" && <>
        <section key={step} aria-label={originalStudioSteps[stepIndex].label} className={styles.toolBody}>
          {step === "material" && <>
            {configuration.catalogMaterial && <div className={styles.intent}>
              <p>Selected material · {materialName(configuration)}</p>
              {previewAppearance && <button type="button" className={styles.link} onClick={() => setAppearance(undefined)}>Reset preview appearance</button>}
            </div>}
            {intentions?.Material && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Material}</p>
              {metalPreference && metal !== metalPreference && <button type="button" className={styles.link} onClick={() => applyMetal(metalPreference)}>Apply appearance</button>}
            </div>}
            <div className={styles.materialChoices} role="group" aria-label="Metal appearance">{(Object.keys(metals) as (keyof typeof metals)[]).map((key) =>
              <StudioOption key={key} selected={key === metal} onSelect={() => applyMetal(key)}>
                <span className={styles.materialArtwork} data-metal={key}>
                  <Image src={`/showcase/atelier/${key}-bypass.webp`} alt="" width={551} height={585}
                    sizes="(max-width: 767px) 42vw, 170px" />
                </span>
                {metals[key].name}
              </StudioOption>)}</div>
          </>}
          {step === "gemstone" && <>
            {isGenerated && !usable && <p role="status">{auditedFor !== entry.id && failedFor !== entry.id
              ? "Checking the shape for preview placement…"
              : "Placement is unavailable on this shape. Keep your gemstone preference or choose a different shape."}</p>}
            {usable && <p>Choose a stone, then place it on the outer band.</p>}
            {intentions?.Gemstones && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Gemstones}{intentions["Areas of interest"] ? ` · ${intentions["Areas of interest"]}` : ""}</p></div>}
            {!configuration.placements.length && <StudioOption selected={configuration.gemstoneChoice === "none"}
              onSelect={() => {
                clearPlacement();
                update((current) => current.placements.length ? current : { ...current, gemstoneChoice: current.gemstoneChoice ? undefined : "none" });
              }}>
              <CircleOff size={18} aria-hidden /> No gemstones
            </StudioOption>}
            {(usable || fixture) && <>
            <div>{stones.map(([name], index) => <StudioOption key={name} selected={index === stoneIndex}
              onSelect={() => { setStoneIndex(index); setSample(undefined); setNotice(""); setPlacementError(false); setPlacementReceipt(undefined); }}>
              <span className={styles.stoneSwatch} data-stone={index} aria-hidden />{name}
            </StudioOption>)}</div>
            <details className={styles.placementSettings}><summary>Placement settings</summary>
              <label className="flex min-h-11 flex-wrap items-center gap-2">Setting <select className={input} value={setting} onChange={(event) => setSetting(event.target.value === "prongs" ? "prongs" : "rim")}>
                <option value="rim">Rim</option><option value="prongs">Prongs</option>
              </select></label>
              {pairsAvailable && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={symmetry} onChange={(event) => setSymmetry(event.target.checked)} /> Symmetric pair</label>}
            </details>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="customer-secondary" size="customer" disabled={!usable}
                onClick={() => { if (activePlacement) clearPlacement(); else enterPlacement(); }}>{activePlacement ? "Exit placement" : "Place a stone"}</Button>
              {activePlacement && fixture && <Button type="button" variant="customer-secondary" size="customer" onClick={placeFromKeyboard}>
                Place on crown
              </Button>}
            </div>
            {activePlacement && activePlacementError && <p className={styles.errorText}>{placementFeedback}</p>}
            {!activePlacement && !configuration.gemstoneChoice && <p role="status">{validated.length} visible placements</p>}
            </>}
            {configuration.placements.length > 0 && <ul className="grid gap-2">{configuration.placements.map((entry, index) => {
              const restored = validated.some(({ id }) => id === entry.id);
              return <li key={entry.id} className="flex flex-wrap items-center gap-x-2 border-t border-ring-primary/12 pt-1">
                <span className="mr-auto">{entry.stone.label} {index + 1}{!restored && " · Needs review"}</span>
                <button type="button" className={styles.link} disabled={!usable || entry.setting === "flush"} onClick={() => {
                  if (entry.setting === "flush") return;
                  const index = stones.findIndex(([label]) => label === entry.stone.label);
                  if (index >= 0) setStoneIndex(index);
                  setSetting(entry.setting); setSymmetry(Boolean(entry.pairedWith));
                  enterPlacement(entry.id);
                  setNotice("Tap a new surface for this placement.");
                }}>Move</button>
                <button type="button" className={styles.link} onClick={() => {
                  setPlacement((current) => current ? {} : undefined);
                  setPlacementReceipt(undefined);
                  update((current) => {
                    const removed = current.placements.find(({ id }) => id === entry.id);
                    return removed ? { ...current, placements: current.placements.filter(({ id }) => id !== removed.id && id !== removed.pairedWith) } : current;
                  });
                }}>{entry.pairedWith ? "Remove pair" : "Remove"}</button>
              </li>;
            })}</ul>}
          </>}
          {sizing && <OriginalRingSize key={entry.id} id={sizeFormId} value={size} preference={intentions?.["Ring size"]}
            onChoose={(value) => update((current) => ({ ...current, size: value }))} onContinue={() => chooseStep("package")} />}
          {step === "package" && <>
            <p>Optional. Save one or more service intentions. Compatibility and source handling require the approved personalization workflow.</p>
            {intentions?.Engraving && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Engraving}</p></div>}
            <div>{(["NONE", ...originalEngravingServices] as const).map((key) => {
              const Icon = serviceIcons[key];
              const selected = key === "NONE" ? services?.length === 0 : services?.includes(key) ?? false;
              return <StudioOption key={key} selected={selected} onSelect={() => update((current) => {
                const enabled = selectedOriginalEngravings(current) ?? [];
                return { ...current, engraving: undefined, personalization: key === "NONE" ? []
                  : enabled.includes(key) ? enabled.filter((item) => item !== key) : [...enabled, key] };
              })}><Icon size={18} aria-hidden />{engraving[key]}</StudioOption>;
            })}</div>
          </>}
          {unresolved > 0 && <p role="status">{unresolved} saved {unresolved === 1 ? "placement needs" : "placements need"} review. The records are kept for this revision.</p>}
        </section>
      </>}
      {mode === "review" && <section aria-label="Design summary" className={styles.toolBody}>
        <dl className={styles.designSummary}>
          <SummaryChoice label="Shape" onEdit={() => chooseStep("shape")}>{revisionCaption}</SummaryChoice>
          <SummaryChoice label="Metal" onEdit={() => chooseStep("material")}>{materialName(configuration) ?? (intentions?.Material ? `${intentions.Material} · Preference` : "Open decision")}</SummaryChoice>
          <SummaryChoice label="Gemstones" onEdit={() => chooseStep("gemstone")}>{configuration.placements.length ? configuration.placements.map((item) => item.stone.label).join(", ")
            : configuration.gemstoneChoice === "none" ? "No gemstones" : intentions?.Gemstones ? `${intentions.Gemstones} · Preference` : "Undecided"}</SummaryChoice>
          {intentions?.["Areas of interest"] && <div><dt>Placement notes</dt><dd>{intentions["Areas of interest"]}</dd></div>}
          <SummaryChoice label="Ring size" onEdit={() => chooseStep("size")}>{size || (intentions?.["Ring size"] ? `${intentions["Ring size"]} · Preference` : "Open decision")}</SummaryChoice>
          <SummaryChoice label="Personalization" onEdit={() => chooseStep("package")}>{services?.length ? services.map((item) => engraving[item]).join(", ") : services ? "No engraving" : "Optional"}</SummaryChoice>
        </dl>
        {unresolved > 0 && <p>{unresolved} placements need review.</p>}
        {validated.length > 0 && <p>Preview placements use normalized dimensions. Fit and settings require technical assessment.</p>}
        <p>This concept stays on this device. Physical fit and manufacturing feasibility require Jeweler assessment before quotation.</p>
        {reviewSaved && <p role="status">Concept saved on this device.</p>}
      </section>}
      {(mode === "choose" || mode === "compare") && <section className={styles.toolBody}>
        {mode === "choose" && <p>Inspect the silhouette and band. Choose a shape when you’re ready to configure it.</p>}
        {revisions}
      </section>}
      </div>
      {footer && <div className={styles.panelFooter}>{footer(previewReady)}</div>}
      {configuring && <div className={cn(studioActionsFrame, styles.stepFooter)}>
        <Button type="button" size="customer" variant="customer-secondary" onClick={() => chooseStep(originalStudioSteps[stepIndex - 1].id)}>
          <ArrowLeft size={15} aria-hidden /> Back
        </Button>
        <Button type={sizing ? "submit" : "button"} form={sizing ? sizeFormId : undefined}
          size="customer" variant="sculptural-studio" disabled={mode === "review" && reviewSaved}
          onClick={sizing ? undefined : (event) => {
            // This button becomes a submit control as soon as Ring Size is shown.
            event.preventDefault();
            if (mode === "review") onSaveReview();
            else chooseStep(originalStudioSteps[stepIndex + 1].id);
          }}>
          {nextLabels[currentStep]}
          {mode !== "review" && <ArrowRight size={15} aria-hidden />}
        </Button>
      </div>}
    </aside>
  </section>;
}

function SummaryChoice({ label, children, onEdit }: { label: string; children: React.ReactNode; onEdit: () => void }) {
  return <div>
    <dt>{label}</dt><dd>{children}</dd>
    <button type="button" className={styles.quietLink} onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`}>Edit</button>
  </div>;
}
