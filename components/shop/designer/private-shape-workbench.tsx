"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Ray, Vector3 } from "three";
import { ArrowLeft } from "lucide-react";
import { StudioKeepsake, type StudioKeepsakeContext } from "@/components/account/studio-keepsake";
import type { KeepsakeEngraving } from "@/components/account/memory-poster-editor";
import { DigitalMemoryBenefit } from "@/components/collection/product/digital-memory-benefit";
import { atelierCheck } from "@/components/collection/product/engraving-controls";
import { Button } from "@/components/ui/button";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { useEngravingPreview } from "@/components/collection/use-engraving-preview";
import type { PreviewRecording } from "@/components/collection/product/signature-demo-audio";
import { PreviewModeSwitcher, type PreviewMode } from "@/components/ui/preview-tools";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { CustomGemstoneLayer } from "@/components/3d/custom-gemstone-layer";
import type { StudioLightPreset, StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { calibratedFittingSource, getFixtureFittingCalibration } from "@/components/collection/product/on-hand-calibration";
import { warmFittingPlate } from "@/components/collection/product/on-hand-skin";
import type { FittedPhotoMode } from "@/components/collection/product/on-hand-stage";
import { memoraSizeMeasurements, memoraSizeOptions } from "@/lib/catalog/memora-size-measurements";
import { publicCatalogMaterialNames } from "@/lib/catalog/public-catalog";
import { activeOriginalEngravingPlacements, chooseOriginalEngravings, originalEngravingText, originalMaterialAppearance, originalStudioSteps, selectedOriginalEngravings, shapeGeometry, type OriginalConfigurationStep, type OriginalStudioStep, type ShapeArtifact, type ShapeAttempt, type ShapeConfiguration, type ShapeConfigurationEdit } from "@/lib/catalog/original-shape-session";
import { originalPersonalization, signatureSides } from "@/lib/catalog/original-personalization";
import { demoFonts } from "@/lib/catalog/signature-demo";
import { localWaveformArtwork } from "@/lib/soundwave-audio";
import { fixtureBodyName } from "@/lib/design-geometry/fixture-models";
import { planPlacement, planPlacementEdit, removePlacement, type PlacementPlan } from "@/lib/design-geometry/placement-operations";
import { reanchorPlacement, revisionPlacementSurface, surfaceOrientation, type RingSurface } from "@/lib/design-geometry/ring-surface";
import { planEngraving, type EngravingPlan, type EngravingTool } from "@/lib/design-geometry/engraving-operations";
import { resolveDesignPreview } from "@/lib/design-geometry/resolved-design-preview";
import { supportsDigitalSignature, type EngravingService } from "@/lib/catalog/mf01-configuration";
import { customPlacementSchema, placementLimit, type CustomPlacement, type StoneAppearance } from "@/lib/design-geometry/custom-placement";
import { cn } from "@/lib/utils";
import { studioActionsFrame, studioGrid, StudioPreviewToolbar } from "./editorial/studio-layout";
import type { StudioStepStatus } from "./editorial/studio-navigation";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { motionEasing, motionTiming } from "@/lib/motion";
import { originalShapeModelPath } from "@/lib/catalog/shape-generation";
import { artisanCapabilities, artisanGem, artisanGemDimensions, artisanMaterialLook, defaultArtisanGem, type ArtisanMaterial } from "@/lib/catalog/artisan-options";
import { surfaceChoices, undoSurfaceEdit, type SurfaceEdit, type SurfaceEngraving, type SurfacePlacementSnapshot } from "@/lib/design-geometry/surface-placements";
import { newSignatureEditor, OriginalSignatureAtelier, signatureSpecification, type SignatureEditor } from "./original-signature-atelier";
import { ArtisanGemSpecification, ArtisanMaterialLibrary, artisanSettingLabels, GemArtwork, stoneSampleArtwork, stoneSizeLabel } from "./artisan-options";
import { effectiveStoneDimensions } from "@/lib/design-geometry/placement-scale";
import { StudioOption } from "./editorial/studio-controls";
import { OriginalRingSize } from "./original-ring-size";
import { OriginalPreviewSettings, type OriginalCameraPreset, type OriginalPreviewAppearance } from "./original-preview-settings";
import { customDossierReadiness } from "@/lib/catalog/custom-dossier";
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
const noEngravingAreas: readonly SurfaceEngraving["side"][] = [];
const outerEngravingArea = ["outer"] as const satisfies readonly SurfaceEngraving["side"][];
const allEngravingAreas = ["outer", "inner", "side"] as const satisfies readonly SurfaceEngraving["side"][];
type Step = OriginalConfigurationStep;
export type OriginalPlacementProgress = { revisionId: string; unresolved: number; placementError: boolean; unresolvedMarks?: number };
function materialName(configuration: ShapeConfiguration) {
  if (configuration.catalogMaterial) return publicCatalogMaterialNames[configuration.catalogMaterial.materialCode];
  if (configuration.materialSample) return artisanCapabilities.materials.find(({ id }) => id === configuration.materialSample)?.name;
  return configuration.metal && metals[configuration.metal].name;
}

function summarizeStones(placements: readonly CustomPlacement[], validated: readonly CustomPlacement[]) {
  const rendered = new Set(validated.map(({ id }) => id));
  const groups = new Map<string, { label: string; quantity: number; needsReview: number }>();
  for (const { id, stone, setting } of placements) {
    const label = [stone.label, stone.cut, stoneSizeLabel(stone), artisanSettingLabels[setting]].join(" · ");
    const group = groups.get(label) ?? { label, quantity: 0, needsReview: 0 };
    group.quantity++;
    if (!rendered.has(id)) group.needsReview++;
    groups.set(label, group);
  }
  return [...groups.values()];
}
export function originalConfigurationProgress(configuration: ShapeConfiguration, reviewed: boolean, placement?: OriginalPlacementProgress) {
  const { size, placements, gemstoneChoice } = configuration;
  const metal = originalMaterialAppearance(configuration);
  const personalization = originalPersonalization(configuration);
  const services = personalization.selected;
  const chosen = personalization.services.filter(({ selected }) => selected);
  const signatureIncomplete = chosen.some(({ timingPending, service, layouts }) =>
    timingPending || service === "TEXT" && !layouts.length);
  const unresolved = placement?.unresolved ?? 0;
  const hasGemPreference = Boolean(configuration.gemstonePreference || configuration.settingPreference);
  const values = {
    material: configuration.materialSample && !configuration.catalogMaterial
      ? `${materialName(configuration)} · Preference` : materialName(configuration) ?? "Choose a metal",
    gemstone: unresolved ? `${unresolved} to review` : placements.length ? `${placements.length} placed` : hasGemPreference ? "Preference saved" : gemstoneChoice === "none" ? "No gemstones" : "Undecided",
    size: size ? `Size ${size}` : "Choose a size",
    package: services?.length ? chosen.map(({ name }) => name === "Text engraving" ? "Text" : name).join(", ") : services ? "No engraving" : "Optional",
    ready: reviewed ? "Saved on this device" : "Review concept",
  };
  const statuses: Record<Step, StudioStepStatus> = {
    material: configuration.materialCompatibility || configuration.materialSample && !configuration.catalogMaterial ? "assessment" : metal ? "completed" : "pending",
    gemstone: unresolved || placement?.placementError ? "attention" : hasGemPreference ? "assessment" : placements.length ? "completed" : gemstoneChoice === "none" ? "skipped" : "optional",
    size: !size ? "pending" : memoraSizeOptions.includes(size) ? "completed" : "attention",
    package: services ? services.length ? placement?.unresolvedMarks || signatureIncomplete ? "attention" : "assessment" : "skipped" : "optional",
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
const signatureMessages = { ...placementMessages,
  OVERLAP: "This mark would overlap a stone or another engraving.",
  PROTECTED_ENGRAVING: "A saved mark needs review before placing here.",
  PROHIBITED_SURFACE: "This mark does not fit the selected area. Try a smaller width or another surface.",
  INVALID_INPUT: "Choose a supported engraving sample.",
};
type SurfaceChange = { edit: SurfaceEdit; kind: "stone" | "engraving" };
export type ConfigurationCommit = "committed" | "unchanged" | "rejected";
export type PendingSurfaceEdit = { apply?: () => ConfigurationCommit; discard: () => void; reason?: string };

export function AtelierArtifactImage({ artifact, label }: { artifact: ShapeArtifact; label: string }) {
  if (artifact.kind !== "reference-image" && artifact.kind !== "concept-image") return null;
  return <figure className={styles.artifact}>
    <Image src={artifact.src} width={840} height={840} alt={label} unoptimized />
    <figcaption>{artifact.kind === "reference-image" ? "Private reference image" : "Illustrative concept image"} · {label}</figcaption>
  </figure>;
}

export function SculpturalWorkbench({ entry, ownerScope, mode, configuration, update, name, revisionCaption, revisions, footer, stageActions, onPendingEdit, guardSurfaceChange, keepsake,
  intentions, step, onStep, onPlacementProgress, onSaveReview, onPreviewState, preparing, reviewSaved, reveal }: {
  entry: ShapeAttempt; ownerScope: string; mode: "choose" | "configure" | "review" | "compare";
  configuration: ShapeConfiguration; update: (edit: ShapeConfigurationEdit, expected?: ShapeConfiguration) => ConfigurationCommit;
  name: string; revisionCaption: string; revisions?: React.ReactNode; footer?: (previewReady: boolean) => React.ReactNode;
  stageActions?: React.ReactNode;
  keepsake?: StudioKeepsakeContext;
  onPendingEdit: (edit?: PendingSurfaceEdit) => void;
  guardSurfaceChange: (change: () => void) => void;
  intentions?: Record<string, string>; step: Step; onStep: (step: OriginalStudioStep) => void; onSaveReview: () => void;
  onPlacementProgress: (progress: OriginalPlacementProgress) => void;
  onPreviewState: (preview: { id: string; assetId: string; state: "ready" | "failed" }) => void;
  preparing: boolean;
  reviewSaved?: boolean;
  reveal?: boolean;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const panelBodyRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const signatureOpener = useRef<HTMLElement | null>(null);
  const signatureFocusFrame = useRef(0);
  const committedSignatureTool = useRef<string>(undefined);
  const panelHeight = useRef<number>(undefined);
  const panelMotion = useRef<Animation>(undefined);
  const contentMotion = useRef<Animation>(undefined);
  const capabilityId = useId();
  const sizeFormId = useId();
  const [interactionContext, setInteractionContext] = useState({ id: entry.id, mode, step });
  const [placement, setPlacement] = useState<{ moving?: string }>();
  const [repositioningCamera, setRepositioningCamera] = useState(false);
  const [stone, setStone] = useState<StoneAppearance>(configuration.gemstonePreference?.stone ?? defaultArtisanGem);
  const [selectedStone, setSelectedStone] = useState<string>();
  const [snap, setSnap] = useState(true);
  const [symmetry, setSymmetry] = useState(false);
  const [setting, setSetting] = useState<CustomPlacement["setting"]>(configuration.gemstonePreference?.setting ?? configuration.settingPreference ?? "prongs");
  const [history, setHistory] = useState<SurfaceChange[]>([]);
  const [clearOpen, setClearOpen] = useState<"remove" | "none">();
  const [addingStone, setAddingStone] = useState(false);
  const [signature, setSignature] = useState<SignatureEditor>();
  const [signatureStart, setSignatureStart] = useState<SignatureEditor>();
  const [signatureManaging, setSignatureManaging] = useState<EngravingService>();
  const [recording, setRecording] = useState<PreviewRecording>();
  const [audioBusy, setAudioBusy] = useState(false);
  const [localRecordings, setLocalRecordings] = useState<Record<string, PreviewRecording>>({});
  const [signatureCandidate, setSignatureCandidate] = useState<SurfaceEngraving>();
  const findVisibleEngraving = useRef<() => EngravingPlan | undefined>(null);
  const [placingSignature, setPlacingSignature] = useState(false);
  const [signatureFeedback, setSignatureFeedback] = useState("");
  const [signaturePlacementError, setSignaturePlacementError] = useState(false);
  const [signatureHover, setSignatureHover] = useState<{ message: string; invalid: boolean }>();
  const [hoverFeedback, setHoverFeedback] = useState("");
  const [stoneHoverError, setStoneHoverError] = useState(false);
  const [surface, setSurface] = useState<RingSurface>();
  const [auditedFor, setAuditedFor] = useState<string>();
  const [failedFor, setFailedFor] = useState<string>();
  const [loadedFor, setLoadedFor] = useState<string>();
  const [notice, setNotice] = useState("");
  const [placementError, setPlacementError] = useState(false);
  const [placementReceipt, setPlacementReceipt] = useState<readonly CustomPlacement[]>();
  const [orbit, setOrbit] = useState(false);
  const [appearance, setAppearance] = useState<{ revisionId: string; sample: ArtisanMaterial }>();
  const [fittedView, setFittedView] = useState<{ revisionId: string; mode: FittedPhotoMode }>();
  const [photoToolbar, setPhotoToolbar] = useState<HTMLDivElement | null>(null);
  const [command, setCommand] = useState<StudioViewCommand>();
  const [lensAppearance, setLensAppearance] = useState<OriginalPreviewAppearance>("design");
  const [lensLight, setLensLight] = useState<StudioLightPreset>("studio");
  const [lensCamera, setLensCamera] = useState<OriginalCameraPreset>("perspective");
  const [freeCamera, setFreeCamera] = useState(false);
  const leaveCameraPreset = useCallback(() => setFreeCamera(true), []);
  const [sample, setSample] = useState<{ ray: Ray }>();
  const revision = useMemo(() => shapeGeometry(entry), [entry]);
  const previewKey = `${entry.id}:${revision.assetId}`;
  const fixture = entry.artifact?.kind === "fixture-glb" ? entry.artifact.fixture : undefined;
  const isGenerated = entry.artifact?.kind === "generated-glb";
  const modelUrl = originalShapeModelPath(entry);
  const onReady = useCallback(() => setLoadedFor(previewKey), [previewKey]);
  const publishSurface = useCallback((next: RingSurface) => {
    setSurface(next);
    setAuditedFor(previewKey);
  }, [previewKey]);
  const previewAppearance = configuration.catalogMaterial && appearance?.revisionId === entry.id ? appearance.sample : undefined;
  const metal = artisanMaterialLook(previewAppearance)?.[0] ?? originalMaterialAppearance(configuration);
  const activeEngravings = useMemo(() => activeOriginalEngravingPlacements(configuration), [configuration]);
  const size = configuration.size ?? "";
  const services = selectedOriginalEngravings(configuration);
  const currentStep = mode === "review" ? "ready" : step;
  const stepIndex = originalStudioSteps.findIndex(({ id }) => id === currentStep);
  const materialColor = artisanMaterialLook(previewAppearance ?? configuration.catalogMaterial?.materialCode ?? configuration.materialSample)?.[1];
  const metalColor = materialColor ?? metals[metal ?? "white"].color;
  const previewRoughness = artisanCapabilities.finishes.find(({ id }) => id === configuration.finishPreference)?.roughness ?? undefined;
  const activePlacement = mode === "configure" && step === "gemstone" && Boolean(placement);
  const signatureStep = mode === "configure" && step === "package";
  const activeSignature = signatureStep && placingSignature && Boolean(signature);
  const surfaceEditing = activePlacement || activeSignature;
  const lensSuspended = surfaceEditing || mode === "configure" && (step === "gemstone" && selectedStone || signatureStep && signature);
  const lensLook = lensSuspended || mode === "review" ? "design" : lensAppearance;
  const renderMode = lensLook === "original" || lensLook === "clay" ? lensLook : undefined;
  const displayMetal = lensLook !== "design" && lensLook !== "original" && lensLook !== "clay"
    ? artisanMaterialLook(lensLook)?.[1] ?? metalColor : metalColor;
  const moving = placement?.moving;
  const movingPlacement = configuration.placements.find(({ id }) => id === moving);
  const inspected = configuration.placements.find(({ id }) => id === selectedStone);
  const placementSurface = failedFor === previewKey ? undefined : revisionPlacementSurface(surface, revision);
  const engravingAreas: readonly SurfaceEngraving["side"][] = placementSurface?.hole
    ? placementSurface.outsideOnly ? outerEngravingArea : allEngravingAreas : noEngravingAreas;
  const editedMark = activeEngravings.find(({ id }) => id === signature?.moving);
  const protectedMark = editedMark?.artwork.kind === "source-preview" ? editedMark : undefined;
  const referenceDiameterMm = Number(memoraSizeMeasurements[Number(size)]?.[1]) || undefined;
  const estimatedMm = placementSurface?.previewScale?.mmPerModelUnit;
  const verifiedMm = placementSurface?.mmPerModelUnit;
  const flush = Boolean(placementSurface?.flushPreview);
  const stoneScale = verifiedMm ? "verified" : estimatedMm ? "estimated" : "unavailable";
  const example = signature?.service === "FINGERPRINT" ? "fingerprint" : signature?.service === "SOUNDWAVE" ? "soundwave" : undefined;
  const styleCatalog = useEngravingPreview(protectedMark ? undefined : example, signature?.style, Boolean(signature?.style));
  const style = styleCatalog.code ?? signature?.style;
  const hasRecording = Boolean(recording);
  const markSpec = useMemo(() => signature && !audioBusy
    ? signatureSpecification(signature, verifiedMm ?? estimatedMm, style, hasRecording) : undefined,
    [signature, verifiedMm, estimatedMm, style, hasRecording, audioBusy]);
  const hasSignatureEdit = signatureStep && Boolean(signature) && (activeSignature || audioBusy ||
    recording !== (editedMark && localRecordings[editedMark.layoutRevision]) ||
    JSON.stringify(signature) !== JSON.stringify(signatureStart));
  const markTool: EngravingTool | undefined = markSpec && !protectedMark && engravingAreas.includes(markSpec.side)
    ? { mode: "engraving", revision, moving: signature?.moving, snap: activeSignature && snap, engraving: markSpec } : undefined;
  const gemstoneStep = mode === "configure" && step === "gemstone";
  const gemMode = activePlacement ? "place" : inspected ? "edit" : configuration.placements.length && !addingStone ? "manage"
    : configuration.gemstoneChoice === "none" && !addingStone ? "none" : "select";
  const workingStone = useMemo(() => !inspected && stone.requestedSizeMm === undefined && stoneScale !== "unavailable"
    ? { ...stone, requestedSizeMm: artisanCapabilities.sizeSample.initial } : stone, [inspected, stone, stoneScale]);
  const placementStored = placementReceipt?.every((receipt) => {
    const stored = configuration.placements.find(({ id }) => id === receipt.id);
    return stored && JSON.stringify(customPlacementSchema.parse(stored)) === JSON.stringify(customPlacementSchema.parse(receipt));
  });
  const activePlacementError = placementError || placementStored === false;
  const placementFeedback = notice || (placementStored === false ? "Your design changed. Place the stone again."
    : hoverFeedback || (placementStored ? placementReceipt?.length === 2 ? "Pair saved for this revision." : "Placement saved for this revision."
      : "Select a point on the outer band."));
  // Keep raw placements. A failed revalidation changes the visible set only.
  const resolvedPreview = useMemo(() => resolveDesignPreview(placementSurface, configuration.placements, activeEngravings),
    [activeEngravings, configuration.placements, placementSurface]);
  const { stones: validated, marks: validatedMarks, portable } = resolvedPreview;
  const personalization = useMemo(() => originalPersonalization(configuration, auditedFor === previewKey ? validatedMarks : undefined),
    [configuration, auditedFor, previewKey, validatedMarks]);
  const usable = Boolean(placementSurface);
  const previewReady = (fixture ? usable : loadedFor === previewKey) && failedFor !== previewKey;
  const previewFailed = !modelUrl || failedFor === previewKey || Boolean(fixture && auditedFor === previewKey && !usable);
  useEffect(() => {
    if (previewFailed || previewReady) onPreviewState({ id: entry.id, assetId: revision.assetId, state: previewFailed ? "failed" : "ready" });
  }, [entry.id, revision.assetId, onPreviewState, previewFailed, previewReady]);
  const calibration = getFixtureFittingCalibration(fixture);
  const fittingSource = useMemo(() => calibratedFittingSource(calibration, previewReady, modelUrl, metalColor, undefined, undefined,
    portable.stones.length ? portable.stones : undefined), [calibration, previewReady, modelUrl, metalColor, portable.stones]);
  const engravingEditorOpen = signatureStep && Boolean(signature);
  const showViewSelector = !engravingEditorOpen && (mode === "choose" || mode === "configure" || mode === "review");
  const photoMode = showViewSelector && !surfaceEditing && fittingSource && fittedView?.revisionId === entry.id ? fittedView.mode : null;
  const capability = placementSurface?.capability ?? "VIEW_ONLY";
  const pairsAvailable = Boolean(placementSurface?.symmetric);
  const unresolved = auditedFor === previewKey || failedFor === previewKey ? resolvedPreview.unresolvedStones : 0;
  const unresolvedMarks = auditedFor === previewKey || failedFor === previewKey ? resolvedPreview.unresolvedMarks : 0;
  useEffect(() => {
    onPlacementProgress({ revisionId: entry.id, unresolved, unresolvedMarks, placementError: activePlacement && activePlacementError });
  }, [entry.id, unresolved, unresolvedMarks, activePlacement, activePlacementError, onPlacementProgress]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const body = panelBodyRef.current;
    if (body) body.scrollTop = 0;
    const opacity = body && contentMotion.current?.playState === "running" ? getComputedStyle(body).opacity : ".75";
    contentMotion.current?.cancel();
    if (body && signatureStep && !prefersReducedMotion()) {
      contentMotion.current = body.animate([{ opacity }, { opacity: 1 }], { duration: motionTiming.fast, easing: motionEasing.standard });
    }
    const from = panelMotion.current?.playState === "running" ? panel.getBoundingClientRect().height : panelHeight.current;
    panelMotion.current?.cancel();
    const height = panel.getBoundingClientRect().height;
    panelHeight.current = height;
    if (!from || Math.abs(from - height) < 2 || prefersReducedMotion() ||
      !window.matchMedia("(min-width: 768px) and (min-height: 560px)").matches) return;
    panelMotion.current = panel.animate([{ blockSize: `${from}px` }, { blockSize: `${height}px` }],
      { duration: motionTiming.normal, easing: motionEasing.enter });
  }, [currentStep, mode, gemstoneStep, gemMode, signatureStep, signature?.layout, signatureManaging]);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const resize = new ResizeObserver(() => {
      if (panelMotion.current?.playState !== "running") panelHeight.current = panel.getBoundingClientRect().height;
    });
    resize.observe(panel);
    return () => { resize.disconnect(); panelMotion.current?.cancel(); contentMotion.current?.cancel(); cancelAnimationFrame(signatureFocusFrame.current); };
  }, []);

  function resetPlacementFeedback() {
    setStoneHoverError(false);
    setSample(undefined); setNotice(""); setHoverFeedback(""); setPlacementError(false); setPlacementReceipt(undefined);
    setSignaturePlacementError(false); setSignatureFeedback("");
    setSignatureHover(undefined);
  }

  function clearPlacement() {
    setRepositioningCamera(false);
    setPlacement(undefined);
    resetPlacementFeedback();
  }

  if (interactionContext.id !== entry.id || interactionContext.mode !== mode || interactionContext.step !== step) {
    setInteractionContext({ id: entry.id, mode, step });
    if (interactionContext.id !== entry.id) {
      setFittedView(undefined); setHistory([]);
    }
    if (mode === "review") { setLensAppearance("design"); setAppearance(undefined); setFittedView(undefined); }
    setSelectedStone(undefined);
    setAddingStone(false);
    setSignature(undefined);
    setSignatureStart(undefined);
    setSignatureManaging(undefined);
    setRecording(undefined);
    setAudioBusy(false);
    setSignatureCandidate(undefined);
    setPlacingSignature(false);
    setSignatureFeedback("");
    setSignaturePlacementError(false);
    setStone(configuration.gemstonePreference?.stone ?? defaultArtisanGem);
    setSetting(configuration.gemstonePreference?.setting ?? configuration.settingPreference ?? "prongs");
    clearPlacement();
  }

  function chooseStep(next: OriginalStudioStep) {
    if (next === currentStep) return;
    onStep(next);
  }

  function enterPlacement(placementId?: string) {
    if (!canPlace) return;
    clearPlacement();
    setOrbit(false);
    if (photoMode) setNotice("Use 3D View to place the gemstone.");
    setPlacement({ moving: placementId });
    if (window.matchMedia("(max-width: 767px), (max-height: 559px)").matches) {
      stageRef.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }
  }

  function chooseView(next: PreviewMode) {
    if (surfaceEditing) return;
    if (next === "3d") { setFittedView(undefined); return; }
    if (!fittingSource) return;
    setFittedView({ revisionId: entry.id, mode: next });
  }

  function snapshot(config: ShapeConfiguration): SurfacePlacementSnapshot {
    return { version: 2, ownerScope, revision, stones: config.placements, engravings: config.engravingPlacements ?? [], choices: surfaceChoices(config) };
  }

  function saveStones(next: readonly CustomPlacement[], choice?: ShapeConfiguration["gemstoneChoice"], resolvesPreference = false) {
    return saveSurface({ ...configuration, placements: [...next], gemstoneChoice: choice,
      ...((choice === "none" || resolvesPreference) && { settingPreference: undefined, gemstonePreference: undefined }) }, "stone");
  }

  function saveSurface(updated: ShapeConfiguration, kind: SurfaceChange["kind"]): ConfigurationCommit {
    const before = snapshot(configuration), after = snapshot(updated);
    const outcome = update(() => updated, configuration);
    if (outcome !== "committed") return outcome;
    const edit = { id: crypto.randomUUID(), before, after };
    setHistory((items) => [...items.slice(-11), { edit, kind }]);
    return outcome;
  }

  function undoStoneChange() {
    const last = history.at(-1);
    if (!last) return;
    const restored = undoSurfaceEdit(snapshot(configuration), last.edit);
    if (!restored) {
      setHistory([]);
      setNotice("The saved design changed. This edit can no longer be undone."); return;
    }
    const outcome = update((current) => ({ ...current, ...surfaceChoices(restored.choices ?? {}),
      placements: restored.stones, engravingPlacements: restored.engravings }), configuration);
    if (outcome === "rejected") return;
    clearPlacement();
    setSelectedStone(undefined);
    setStone(restored.choices?.gemstonePreference?.stone ?? defaultArtisanGem);
    setSetting(restored.choices?.gemstonePreference?.setting ?? restored.choices?.settingPreference ?? "prongs");
    setHistory((items) => items.slice(0, -1));
    if (signatureStep) { setSignature(undefined); setSignatureFeedback("Last surface edit undone."); }
    else setNotice("Last surface edit undone.");
  }

  function inspectStone(id: string) {
    if (id === selectedStone) return;
    guardSurfaceChange(() => setInspectedStone(id));
  }

  function setInspectedStone(id: string) {
    const record = configuration.placements.find((item) => item.id === id);
    if (!record) return;
    clearPlacement();
    setOrbit(false);
    setAddingStone(false);
    setSelectedStone(id);
    setStone(record.stone);
    setSetting(record.setting);
  }

  function openGemstones(add: boolean) {
    clearPlacement();
    setSelectedStone(undefined);
    setAddingStone(add);
    setStone(configuration.gemstonePreference?.stone ?? defaultArtisanGem);
    setSetting(configuration.gemstonePreference?.setting ?? configuration.settingPreference ?? "prongs");
  }

  function setStoneSetting(next: CustomPlacement["setting"]) {
    setSetting(next);
    clearPlacement();
  }

  function saveStonePreference() {
    const outcome = saveSurface({ ...configuration, gemstoneChoice: undefined, settingPreference: setting === "flush" ? "flush" : undefined,
      gemstonePreference: { setting, stone: workingStone } }, "stone");
    if (outcome === "rejected") return outcome;
    setNotice("Gemstone preference saved for review.");
    setStone(workingStone);
    if (inspected || activePlacement) {
      clearPlacement();
      setSelectedStone(undefined);
      setAddingStone(false);
      setNotice("Gemstone preference saved for review.");
    }
    return outcome;
  }

  const dimensionsReady = workingStone.requestedSizeMm !== undefined || workingStone.dimensions.unit === "mm"
    ? Boolean(effectiveStoneDimensions(workingStone, verifiedMm, estimatedMm))
    : Boolean(artisanGemDimensions("normalized", workingStone.dimensions.width, workingStone.dimensions.length, workingStone.dimensions.depth));
  const canPlace = usable && dimensionsReady && (setting !== "flush" || flush);
  const canAutoPlaceStone = canPlace && Boolean(fixture || placementSurface?.hole);
  const editPlan = useMemo(() => {
    if (!gemstoneStep || activePlacement || !canPlace || !placementSurface || !inspected ||
        (inspected.stone === stone && inspected.setting === setting)) return;
    return planPlacementEdit(placementSurface, { revision, stone, setting, moving: inspected.id, snap, symmetric: false },
      validated, configuration.placements, activeEngravings);
  }, [gemstoneStep, activePlacement, canPlace, placementSurface, inspected, stone, setting, revision, snap, validated, configuration.placements, activeEngravings]);
  const visibleStones = editPlan?.status === "preview"
    ? [...validated.filter(({ id }) => !editPlan.replaced.includes(id)), ...editPlan.additions] : validated;
  const candidatePlan = activeSignature && signatureCandidate && placementSurface && markTool
    ? planEngraving(placementSurface, reanchorPlacement(placementSurface, signatureCandidate),
      { ...markTool, snap: false }, validated, activeEngravings) : undefined;
  const visibleMarks = activeSignature && candidatePlan?.status === "preview"
    ? validatedMarks.filter(({ id }) => !candidatePlan.replaced.includes(id)) : validatedMarks;
  const specificationPreview = useMemo(() => {
    if (!gemstoneStep || gemMode !== "select" || !canPlace || !placementSurface || photoMode) return;
    const hole = placementSurface.hole;
    if (!fixture && !hole) return;
    const direction = hole ? new Vector3(1.45, 1, 1.8).projectOnPlane(hole.axis).normalize() : undefined;
    const ray = !fixture && hole && direction ? new Ray(hole.center.clone().addScaledVector(direction, 1.6), direction.negate())
      : new Ray(new Vector3(0, 1, .025), new Vector3(0, -1, 0));
    const candidate = placementSurface.cast(ray);
    const plan = planPlacement(placementSurface, candidate, { revision, stone: workingStone, setting, snap: false, symmetric: false },
      validated, false, configuration.placements, activeEngravings);
    return plan.status === "preview" ? plan.additions : undefined;
  }, [fixture, gemstoneStep, gemMode, canPlace, placementSurface, photoMode, revision, workingStone, setting, validated, configuration.placements, activeEngravings]);

  function commit(plan: PlacementPlan): ConfigurationCommit {
    if (repositioningCamera) return "rejected";
    setSample(undefined);
    if (plan.status === "blocked") {
      setPlacementReceipt(undefined);
      setPlacementError(true);
      setNotice(placementMessages[plan.reason]);
      return "rejected";
    }
    const outcome = saveStones([...configuration.placements.filter(({ id }) => !plan.replaced.includes(id)), ...plan.additions], undefined, true);
    if (outcome === "rejected") return outcome;
    if (inspected) { setPlacement(undefined); setSelectedStone(undefined); }
    else { setPlacement({}); setAddingStone(false); }
    resetPlacementFeedback();
    setNotice(inspected ? "Stone changes saved." : "");
    setPlacementReceipt(plan.additions);
    return outcome;
  }

  function applyStoneChanges() {
    return editPlan ? commit(editPlan) : "rejected";
  }

  function selectSignatures(next: readonly EngravingService[]) {
    return saveSurface(chooseOriginalEngravings(configuration, [...next]), "engraving");
  }

  function signedConfiguration(service: EngravingService) {
    return services?.includes(service) ? configuration
      : chooseOriginalEngravings(configuration, [...(services ?? []), service]);
  }

  function openSignature(service: EngravingService, mark?: SurfaceEngraving) {
    if (signature?.moving && signature.moving === mark?.id) return;
    guardSurfaceChange(() => setSignatureObject(service, mark));
  }

  function setSignatureObject(service: EngravingService, mark?: SurfaceEngraving) {
    cancelAnimationFrame(signatureFocusFrame.current);
    if (!signature) signatureOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOrbit(false);
    const editor = newSignatureEditor(service, Boolean(placementSurface?.outsideOnly), mark,
      mark?.artwork.kind === "sample" ? originalEngravingText(configuration, mark.layoutRevision) : undefined);
    setSignature(editor);
    setSignatureStart(editor);
    setRecording(mark ? localRecordings[mark.layoutRevision] : undefined);
    setAudioBusy(false);
    setSignatureCandidate(undefined);
    resetPlacementFeedback();
    setPlacingSignature(false);
  }

  function exitSignature() {
    setRepositioningCamera(false);
    setSignatureCandidate(undefined);
    if (placingSignature) setPlacingSignature(false);
    else {
      setSignature(undefined);
      setSignatureStart(undefined);
      setRecording(undefined);
      setAudioBusy(false);
      restoreSignatureFocus();
    }
    resetPlacementFeedback();
  }

  function restoreSignatureFocus(service = signature?.service) {
    const opener = signatureOpener.current;
    const mark = signature?.moving;
    cancelAnimationFrame(signatureFocusFrame.current);
    signatureFocusFrame.current = requestAnimationFrame(() => {
      const matchingMark = mark && panelRef.current?.querySelector<HTMLElement>(`[data-signature-mark="${CSS.escape(mark)}"]`);
      const matchingService = service && panelRef.current?.querySelector<HTMLElement>(`[data-signature-service="${service}"]`);
      const matchingChoice = service && panelRef.current?.querySelector<HTMLElement>(`[data-signature-choice="${service}"]`);
      const target = opener?.isConnected ? opener : matchingMark || matchingService || matchingChoice;
      if (target) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    });
  }

  function reportRejectedSignature() {
    setSignaturePlacementError(true);
    setSignatureFeedback("This edit could not be saved. The saved design is unchanged. Review the draft and try again.");
  }

  function saveSignaturePreference() {
    if (!signature || signature.service === "TEXT" || protectedMark || !canKeepSignaturePreference) return "rejected";
    const chosen = signedConfiguration(signature.service);
    const outcome = saveSurface(signature.service === "SOUNDWAVE" && signature.timing === "later"
      ? { ...chosen, soundwaveSourcePlan: "after-deposit" } : chosen, "engraving");
    if (outcome === "rejected") { reportRejectedSignature(); return outcome; }
    exitSignature();
    setSignatureFeedback(outcome === "committed" ? "Service preference saved." : "Service preference retained.");
    return outcome;
  }

  function removeSignatureService(service: EngravingService) {
    const outcome = selectSignatures((services ?? []).filter((choice) => choice !== service));
    if (outcome === "rejected") { reportRejectedSignature(); return outcome; }
    exitSignature();
    setSignatureManaging(undefined);
    restoreSignatureFocus(service);
    setSignatureFeedback("Service removed. Undo can restore the previous selection.");
    return outcome;
  }

  function removeSignatureMark() {
    if (!editedMark || protectedMark) return;
    const outcome = saveSurface({ ...configuration,
      engravingPlacements: configuration.engravingPlacements?.filter(({ id }) => id !== editedMark.id) }, "engraving");
    if (outcome === "rejected") { reportRejectedSignature(); return; }
    exitSignature();
    setSignatureFeedback("Layout removed. The service is still selected.");
  }

  function enterSignature() {
    if (!placementSurface || !markTool) return;
    setOrbit(false);
    resetPlacementFeedback();
    setSignatureCandidate(editedMark?.side === signature?.side ? editedMark : undefined);
    if (!editedMark && signature?.side && signature.side !== "outer") {
      setCommand({ action: signature.side === "inner" ? "front" : "side" });
    }
    setPlacingSignature(true);
    if (window.matchMedia("(max-width: 767px), (max-height: 559px)").matches) {
      stageRef.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }
  }

  function commitSignature(plan: EngravingPlan): ConfigurationCommit {
    if (repositioningCamera || !signature || protectedMark || committedSignatureTool.current === signature.layout) return "rejected";
    setSample(undefined);
    if (plan.status === "blocked") {
      setSignatureFeedback(signatureMessages[plan.reason]);
      setSignaturePlacementError(true);
      return "rejected";
    }
    const chosen = signedConfiguration(signature.service);
    const next = [...(chosen.engravingPlacements ?? []).filter(({ id }) => !plan.replaced.includes(id)), ...plan.additions];
    const outcome = saveSurface({ ...chosen, engravingPlacements: next,
      ...(signature.service === "SOUNDWAVE" && { soundwaveSourcePlan: signature.timing === "later" ? "after-deposit" : undefined }),
      ...(signature.service === "TEXT" && { privateEngravingText: { ...configuration.privateEngravingText,
        [signature.layout]: signature.text.normalize("NFC") } }) }, "engraving");
    if (outcome === "rejected") { reportRejectedSignature(); return outcome; }
    if (signature.service === "SOUNDWAVE" && signature.timing === "now" && recording) {
      setLocalRecordings((previous) => ({ ...previous, [signature.layout]: recording }));
    }
    committedSignatureTool.current = signature.layout;
    resetPlacementFeedback();
    setPlacingSignature(false);
    setSignature(undefined);
    setSignatureStart(undefined);
    setSignatureCandidate(undefined);
    setRecording(undefined);
    setSignatureFeedback("Engraving study saved.");
    setRepositioningCamera(false);
    restoreSignatureFocus();
    return outcome;
  }

  function selectSignaturePosition(plan: EngravingPlan) {
    if (plan.status === "blocked") {
      setSignatureCandidate(undefined);
      setSignaturePlacementError(true);
      setSignatureFeedback(signatureMessages[plan.reason]);
      return;
    }
    resetPlacementFeedback();
    setSignatureCandidate(plan.additions[0]);
  }

  function applySignaturePosition() {
    if (!placementSurface || !markTool || !signatureCandidate) return "rejected";
    return commitSignature(planEngraving(placementSurface, reanchorPlacement(placementSurface, signatureCandidate),
      { ...markTool, snap: false }, validated, activeEngravings, true));
  }

  function placeSignatureFromKeyboard() {
    if (repositioningCamera || !activeSignature || !placementSurface?.hole || !markTool) return;
    const visible = findVisibleEngraving.current?.();
    if (visible) { selectSignaturePosition(visible); return; }
    const { axis, center } = placementSurface.hole;
    const { tangent, bitangent } = surfaceOrientation(axis);
    const facing = new Vector3(1.45, 1, 1.8).projectOnPlane(axis).normalize();
    const start = Math.atan2(facing.dot(bitangent), facing.dot(tangent));
    for (let index = 0; index < 16; index++) {
      const offset = (index % 2 ? 1 : -1) * Math.ceil(index / 2) * Math.PI / 8;
      const angle = start + offset;
      const direction = tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent, Math.sin(angle));
      const outer = new Ray(center.clone().addScaledVector(direction, 1.6), direction.clone().negate());
      const inner = new Ray(center, direction);
      let ray = markTool.engraving.side === "inner" ? inner : outer;
      if (markTool.engraving.side === "side") {
        const inside = placementSurface.cast(inner), outside = placementSurface.cast(outer);
        if (!inside || !outside) continue;
        const point = inside.point.clone().lerp(outside.point, .5);
        ray = new Ray(point.addScaledVector(axis, 1.6), axis.clone().negate());
      }
      const plan = planEngraving(placementSurface, placementSurface.cast(ray), markTool, validated, activeEngravings);
      if (plan.status === "preview") { selectSignaturePosition(plan); return; }
    }
    setSignaturePlacementError(true);
    setSignatureFeedback("There is no clear spot on this surface at the selected width. Try a smaller mark or another area.");
  }

  function placeFromKeyboard() {
    if (repositioningCamera || !activePlacement || !canAutoPlaceStone || !placementSurface) return;
    if (fixture) {
      setSample({ ray: new Ray(new Vector3(0, 1, symmetry || movingPlacement?.pairedWith ? .065 : .025), new Vector3(0, -1, 0)) });
      return;
    }
    const hole = placementSurface.hole;
    if (!hole) return;
    const { tangent, bitangent } = surfaceOrientation(hole.axis);
    const intent = { revision, stone: workingStone, setting, moving, snap, symmetric: !moving && pairsAvailable && symmetry };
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
  const savedStone = inspected?.stone ?? configuration.gemstonePreference?.stone ?? defaultArtisanGem;
  const savedSetting = inspected?.setting ?? configuration.gemstonePreference?.setting ?? configuration.settingPreference ?? "prongs";
  const hasStoneEdit = gemstoneStep && ["select", "edit", "place"].includes(gemMode) && !placementStored &&
    (setting !== savedSetting || JSON.stringify(savedStone) !== JSON.stringify(stone));
  const canKeepStonePreference = !inspected && (configuration.gemstonePreference !== undefined || hasStoneEdit) ||
    !canPlace && (setting === "flush" || workingStone.requestedSizeMm !== undefined);
  const canKeepSignaturePreference = Boolean(signature && signature.service !== "TEXT" && !signature.moving &&
    (!services?.includes(signature.service) || signature.service === "SOUNDWAVE" && configuration.soundwaveSourcePlan !== "after-deposit") &&
    (signature.service !== "SOUNDWAVE" || signature.timing === "later"));
  useLayoutEffect(() => {
    if (mode === "configure" && step === "size") return;
    if (hasStoneEdit) {
      onPendingEdit({
        apply: editPlan?.status === "preview" ? applyStoneChanges : canKeepStonePreference ? saveStonePreference : undefined,
        discard: () => openGemstones(false),
      });
    } else if (hasSignatureEdit) {
      onPendingEdit({
        apply: candidatePlan?.status === "preview" ? applySignaturePosition : preferenceOnly ? saveSignaturePreference : undefined,
        reason: candidatePlan?.status === "blocked" ? signatureMessages[candidatePlan.reason]
          : !preferenceOnly && candidatePlan?.status !== "preview" ? "Select a valid position and apply the engraving before continuing." : undefined,
        discard: () => { setPlacingSignature(false); setSignature(undefined); setSignatureStart(undefined); setSignatureCandidate(undefined);
          setRecording(undefined); setAudioBusy(false); setRepositioningCamera(false); resetPlacementFeedback(); },
      });
    } else onPendingEdit();
  });
  useLayoutEffect(() => () => onPendingEdit(), [onPendingEdit]);

  const onSurfaceKeys = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || document.querySelector('[role="dialog"][data-state="open"]')) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest("textarea, input, select, [role=slider]")) &&
      !(signatureStep && event.key === "Escape")) return;
    if (event.key === "Escape" && (surfaceEditing || signatureStep && (signature || signatureManaging))) {
      event.preventDefault();
      if (activeSignature && repositioningCamera) {
        setRepositioningCamera(false);
        resetPlacementFeedback();
      } else if (signature) exitSignature();
      else if (signatureManaging && !surfaceEditing) {
        setSignatureManaging(undefined);
        restoreSignatureFocus(signatureManaging);
      } else {
        clearPlacement();
        document.getElementById("atelier-step-heading")?.focus({ preventScroll: true });
      }
    } else if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z" &&
      mode === "configure" && !hasStoneEdit && !hasSignatureEdit && history.length) {
      event.preventDefault();
      undoStoneChange();
    }
  });
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => onSurfaceKeys(event);
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, []);
  if (!modelUrl) return <p role="status">Shape preview unavailable.</p>;
  const configuring = mode === "configure" || mode === "review";
  const sizing = mode === "configure" && step === "size";
  const dossier = mode === "review" ? customDossierReadiness(configuration, previewReady) : undefined;
  const panelTitle = mode === "review" ? "Your Design Dossier." : configuring ? stepTitles[currentStep]
    : mode === "compare" ? "Compare shapes." : "Choose your shape.";
  const fittingAvailability = !calibration ? "Try-on needs fitting calibration for this shape."
    : previewFailed ? "The 3D preview is unavailable for try-on."
        : !fittingSource ? "Preparing the 3D model for try-on…" : undefined;
  const placementMessage = repositioningCamera ? "Rotate or zoom, then resume placement."
    : activeSignature ? signatureFeedback || signatureHover?.message || (candidatePlan?.status === "preview"
      ? "Position selected. Apply when ready." : "Select a position on the ring.") : placementFeedback;
  const placementInvalid = !repositioningCamera &&
    (activeSignature ? signaturePlacementError || signatureHover?.invalid : activePlacementError || stoneHoverError);
  const signatureSurfaceStatus = engravingAreas.length ? "ready"
    : previewFailed || auditedFor === previewKey ? "unsupported" : loadedFor === previewKey ? "analyzing" : "model";
  const preferenceOnly = signatureSurfaceStatus === "unsupported" && canKeepSignaturePreference;
  return <section className={cn(studioGrid, styles.bench)} data-pavilion-stage data-shape-capability={capability} data-design-step={currentStep}
    data-preparing-preview={preparing || undefined} aria-hidden={preparing || undefined} inert={preparing || undefined}
    aria-label="Original design workbench">
    <figure className={styles.modelStage}>
      <div className={styles.modelIdentity}>
        <p>{name}</p>{(!configuring || mode === "review") && <span>{revisionCaption}</span>}
        {stageActions && <div className={styles.revisionContext}>{stageActions}</div>}
        {showViewSelector && <div className={styles.viewSelector}>
          <PreviewModeSwitcher value={photoMode ?? "3d"} onSelect={chooseView} disabled={(view) => view !== "3d" && (surfaceEditing || !fittingSource)}
            onWarm={fittingSource && !surfaceEditing ? warmFittingPlate : undefined}
            description={fittingAvailability ? capabilityId : undefined} />
          {fittingAvailability && <span id={capabilityId} className={styles.note}>{fittingAvailability}</span>}
        </div>}
      </div>
      <div ref={stageRef} className={styles.stage} data-private-atelier-canvas data-shape-reveal={reveal && previewReady && !preparing || undefined}
        data-fitting={photoMode || undefined}>
        <div className={cn("absolute inset-0 focus-visible:outline-offset-[-4px]",
          previewReady && (surfaceEditing && !repositioningCamera ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"))} inert={Boolean(photoMode)}
          role="group" aria-label={surfaceEditing && !repositioningCamera ? "Ring placement surface" : "Ring preview. Use arrow keys to rotate."}
          tabIndex={previewReady && !photoMode && (!surfaceEditing || repositioningCamera) ? 0 : undefined}
          onKeyDown={(event) => {
            const action = keyboardOrbit[event.key as keyof typeof keyboardOrbit];
            if (!action || surfaceEditing && !repositioningCamera) return;
            event.preventDefault();
            setCommand({ action });
          }}>
          <RingCanvasErrorBoundary resetKey={previewKey} onError={() => setFailedFor(previewKey)} fallback={<p className="grid h-full place-items-center">This shape could not be displayed.</p>}>
            <StudioRingCanvas modelUrl={modelUrl} metalColor={displayMetal} previewRoughness={previewRoughness} command={command} preserveView lockOrbit={surfaceEditing && !repositioningCamera}
              onInteraction={leaveCameraPreset} displayMode={renderMode} lightPreset={lensLight === "studio" ? undefined : lensLight}
              autoRotate={orbit && !surfaceEditing && !photoMode && mode !== "compare"} onReady={onReady} onUnavailable={() => setFailedFor(previewKey)} pageScroll atelierLighting="pavilion"
              renderSurfaceLayer={(model) => <CustomGemstoneLayer key={entry.id} model={model} intent={{
                revision, stone: workingStone, setting, moving, snap, symmetric: !moving && pairsAvailable && symmetry,
              }} bodyNodes={fixture ? bodyNodes : undefined} generatedPreview={isGenerated} sampleFlush={Boolean(fixture)} referenceDiameterMm={referenceDiameterMm}
                estimatedMm={estimatedMm} enabled={!repositioningCamera && (activePlacement && canPlace || activeSignature && Boolean(markTool))} metalColor={displayMetal} sample={sample}
                showDetails={!renderMode} showPlacementIssue
                placements={visibleStones} specificationPreview={specificationPreview} placementRecords={configuration.placements} engravingPlacements={activeEngravings}
                renderSurface={placementSurface} visibleEngravings={visibleMarks} engravingTool={activeSignature ? markTool : undefined}
                dragPlacement={photoMode || surfaceEditing ? undefined : gemMode === "edit" && gemstoneStep && inspected && canPlace
                  ? { id: inspected.id } : undefined}
                engravingText={(layout) => signature?.layout === layout ? signature.text : originalEngravingText(configuration, layout)}
                engravingRecording={(layout) => (signature?.layout === layout ? recording : localRecordings[layout])?.envelope}
                engravingCandidate={candidatePlan?.status === "preview" ? candidatePlan.additions[0] : undefined}
                findVisibleEngraving={findVisibleEngraving}
                selectedEngravingId={signature?.moving} onEngravingCommit={selectSignaturePosition}
                onEngravingSelect={signatureStep && !photoMode && !surfaceEditing ? (markId) => {
                  const mark = activeEngravings.find(({ id }) => id === markId);
                  if (mark) openSignature(mark.service, mark);
                } : undefined}
                onEngravingHover={(plan) => {
                  const invalid = plan?.status === "blocked" && plan.reason !== "RAY_MISS";
                  if (plan?.status === "preview" && signaturePlacementError) {
                    setSignaturePlacementError(false);
                    setSignatureFeedback("");
                  }
                  const message = plan?.status === "preview" ? "Select this position to preview the engraving." : invalid ? signatureMessages[plan.reason] : "";
                  setSignatureHover((previous) => previous?.message === message && previous.invalid === invalid ? previous :
                    message ? { message, invalid } : undefined);
                }}
                selectedId={selectedStone} onSelect={mode === "configure" && step === "gemstone" && !photoMode && !surfaceEditing ? inspectStone : undefined}
                onHover={(plan) => {
                  setStoneHoverError(plan?.status === "blocked" && plan.reason !== "RAY_MISS");
                  if (plan?.status === "preview") {
                    if (placementError) { setPlacementError(false); setNotice(""); }
                    setHoverFeedback(plan.additions.some(({ warnings }) => warnings.length)
                      ? "Preview fits here. A jeweler will verify it." : "Select this point to place the stone.");
                  }
                  else setHoverFeedback(plan?.reason && plan.reason !== "RAY_MISS" ? placementMessages[plan.reason] : "");
                }}
                onSurface={publishSurface} onCommit={commit} />} />
          </RingCanvasErrorBoundary>
        </div>
        {calibration && <div className={styles.fittingLayer}>
          <OnHandStage key={entry.id} name={name} calibration={calibration} mode={photoMode} source={fittingSource} fullscreen={false}
            studioToolbar={photoToolbar} fitNote="Visual fit preview" />
        </div>}
      </div>
      <StudioPreviewToolbar photo={Boolean(photoMode)} photoToolbar={setPhotoToolbar} ready={previewReady && (!surfaceEditing || repositioningCamera)} orbiting={orbit && !surfaceEditing}
        hint={previewReady && !surfaceEditing ? "Drag to rotate" : undefined}
        onZoom={(action) => {
          if (action === "reset") { setLensCamera("perspective"); setFreeCamera(false); setOrbit(false); }
          setCommand({ action });
        }} onOrbit={mode === "compare" || surfaceEditing ? undefined : () => { if (!orbit) setFreeCamera(true); setOrbit(!orbit); }}
        controls={<OriginalPreviewSettings ready={previewReady && !lensSuspended} appearance={lensAppearance} light={lensLight}
          camera={freeCamera ? undefined : lensCamera} setAppearance={setLensAppearance} setLight={setLensLight} setCamera={(action) => {
            setOrbit(false); setLensCamera(action); setFreeCamera(false); setCommand({ action });
          }} onReset={() => {
            setLensAppearance("design"); setLensLight("studio"); setLensCamera("perspective"); setFreeCamera(false);
            setOrbit(false); setCommand({ action: "reset" });
          }} />}>
        {!photoMode && lensLook !== "design" && <small className={styles.fitStatus}>Preview appearance only</small>}
      </StudioPreviewToolbar>
      {surfaceEditing && <div className={styles.placementDock} role="group" aria-label="Placement controls">
        <p className={styles.placementFeedback} data-placement-error={placementInvalid || undefined}>{placementMessage}</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
        <Button type="button" variant="customer-secondary" size="customer" onClick={() => {
          resetPlacementFeedback();
          setRepositioningCamera(!repositioningCamera);
        }}>{repositioningCamera ? "Resume placement" : "Adjust viewing angle"}</Button>
        {activeSignature && !repositioningCamera && <Button type="button" variant="customer-secondary" size="customer"
          disabled={!markTool} onClick={placeSignatureFromKeyboard}>Find a clear spot</Button>}
        </div>
        <span role="status" className="sr-only">
          {repositioningCamera || (activeSignature ? signaturePlacementError : placementInvalid || activePlacement && placementStored && !hoverFeedback)
            ? placementMessage : ""}
        </span>
        {activePlacement ? <>
        <button type="button" className={styles.quietLink} onClick={() => {
          const heading = document.getElementById("atelier-step-heading");
          heading?.focus({ preventScroll: true });
          heading?.scrollIntoView({ block: "nearest", behavior: "instant" });
        }}>Focus gemstone controls</button>
        {isGenerated && canAutoPlaceStone && !repositioningCamera && <button type="button" className={styles.quietLink} onClick={placeFromKeyboard}>
          {moving ? "Move to outer band" : "Place on outer band"}
        </button>}
        </> : <>
        {!repositioningCamera && activeEngravings.some(({ id, side }) => id !== signature?.moving && side === signature?.side) &&
          <label className="flex min-h-11 items-center justify-center gap-2 text-sm">
          <input type="checkbox" className={atelierCheck} checked={snap} onChange={(event) => {
            resetPlacementFeedback();
            setSnap(event.target.checked);
          }} /> Align with nearby marks
        </label>}</>}
      </div>}
      {photoMode && (portable.engravings || portable.recessed || portable.unresolved) && <p className={styles.fitStatus}>
        {portable.engravings && portable.recessed ? "Try-on omits engravings and Flush settings. Check both in 3D View."
          : portable.engravings ? "Try-on omits engravings. Check your layout in 3D View."
            : portable.recessed ? "Flush settings are visible in 3D View." : "Unresolved placements are listed in Review."}
      </p>}
      {failedFor === previewKey && <p role="status" className={styles.fitStatus}>The 3D preview is unavailable on this device.</p>}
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
            <div className={styles.intent}>
              <p>{configuration.catalogMaterial ? "Selected catalog material" : "Material preference"} · {materialName(configuration) ?? "Open decision"}</p>
              {configuration.materialCompatibility && <p>Compatibility needs a jeweler’s review.</p>}
              {previewAppearance && <>
                <p>Trying this appearance · {artisanCapabilities.materials.find(({ id }) => id === previewAppearance)?.name}</p>
                <button type="button" className={styles.link} onClick={() => setAppearance(undefined)}>Return to selected material</button>
              </>}
            </div>
            {intentions?.Material && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Material}</p>
            </div>}
            <ArtisanMaterialLibrary material={configuration.catalogMaterial?.materialCode ?? configuration.materialSample} trying={previewAppearance} finish={configuration.finishPreference}
              onMaterial={(id) => {
                if (configuration.catalogMaterial) setAppearance(id === configuration.catalogMaterial.materialCode ? undefined : { revisionId: entry.id, sample: id });
                else update((current) => ({ ...current, metal: artisanMaterialLook(id)?.[0], materialSample: id, materialCompatibility: "pending" }));
              }}
              onFinish={(value) => update((current) => ({ ...current, finishPreference: current.finishPreference === value ? undefined : value }))} />
          </>}
          {step === "gemstone" && <div className={styles.gemScene} key={gemMode} data-gem-mode={gemMode}>
            {!usable && <p role="status" className={styles.note}>{auditedFor !== previewKey && failedFor !== previewKey
              ? "Checking the shape for preview placement…" : "This shape does not support surface placement."}</p>}
            {gemMode === "select" && intentions?.Gemstones && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Gemstones}</p></div>}
            {gemMode === "none" && <p>No gemstones selected.</p>}
            {gemMode === "edit" && <p className={styles.note}>Editing {inspected?.stone.label}{inspected?.pairedWith ? " pair" : ""}</p>}
            {(gemMode === "select" || gemMode === "edit") && <>
              <ArtisanGemSpecification stone={workingStone} setting={setting} scale={stoneScale} flush={flush}
                onGem={(id) => {
                  if (stone.provenance.kind === "fixture" && stone.provenance.id === id) return;
                  guardSurfaceChange(() => { setStone(artisanGem(id, savedStone)); setNotice(""); });
                }}
                onStone={setStone} onSetting={setStoneSetting} />
              {!dimensionsReady && <p role="status" className={styles.note}>The requested size can be saved for review. Its physical preview needs a supported scale.</p>}
              {canKeepStonePreference && <button type="button" className={styles.link} onClick={saveStonePreference}>Save gemstone preference</button>}
              {gemMode === "edit" && <div className={styles.quietActions}>
                <button type="button" className={styles.link} disabled={!canPlace} onClick={() => enterPlacement(inspected?.id)}>Move stone</button>
                {inspected && <button type="button" className={styles.link} onClick={() => {
                  if (saveStones(removePlacement(configuration.placements, inspected.id)) !== "rejected") openGemstones(false);
                }}>{inspected.pairedWith ? "Remove pair" : "Remove stone"}</button>}
              </div>}
              <button type="button" className={styles.link} onClick={() => {
                if (configuration.placements.length) setClearOpen("none");
                else if (saveStones([], "none") !== "rejected") openGemstones(false);
              }}>No gemstones</button>
            </>}
            {gemMode === "place" && <>
              <div className={styles.gemLine}>
                <span className={styles.gemThumb}><GemArtwork artwork={stoneSampleArtwork(workingStone)} /></span>
                <div><strong>{workingStone.label}</strong><p>{workingStone.cut} · {stoneSizeLabel(workingStone)} · {artisanSettingLabels[setting]}</p></div>
              </div>
              <p className={styles.note}>Point at the outer band to preview. Select a spot to {moving ? "move" : "place"} the stone.</p>
              <div className={styles.quietActions}>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className={atelierCheck} disabled={repositioningCamera} checked={snap} onChange={(event) => {
                  resetPlacementFeedback();
                  setSnap(event.target.checked);
                }} /> Snap</label>
                {pairsAvailable && !moving && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" disabled={repositioningCamera} checked={symmetry} onChange={(event) => {
                  resetPlacementFeedback();
                  setSymmetry(event.target.checked);
                }} /> Symmetric pair</label>}
              </div>
              {fixture && <Button type="button" variant="customer-secondary" size="customer" disabled={!canAutoPlaceStone || repositioningCamera} onClick={placeFromKeyboard}>Place on crown</Button>}
              {activePlacementError && !moving && <button type="button" className={styles.link} onClick={saveStonePreference}>Save gemstone preference</button>}
            </>}
            {gemMode === "manage" && <>
              <h3>{configuration.placements.length} placed {configuration.placements.length === 1 ? "stone" : "stones"}</h3>
              <ul className="grid gap-1">{configuration.placements.map((item, index) => <li key={item.id}>
                <StudioOption selected={false} onSelect={() => inspectStone(item.id)}>
                  <span className={styles.gemThumb}><GemArtwork artwork={stoneSampleArtwork(item.stone)} /></span>
                  <span>{item.stone.label} {index + 1}
                    <small className="block font-normal">{item.stone.cut} · {stoneSizeLabel(item.stone)} · {artisanSettingLabels[item.setting]}
                      {item.pairedWith && " · Pair"}{!validated.some(({ id }) => id === item.id) && " · Needs review"}</small>
                  </span>
                </StudioOption>
              </li>)}</ul>
              <div className={styles.quietActions}>
                <button type="button" className={styles.link} disabled={configuration.placements.length >= placementLimit} onClick={() => openGemstones(true)}>Add another stone</button>
                <button type="button" className={styles.link} onClick={() => setClearOpen("none")}>No gemstones</button>
                <button type="button" className={cn(styles.link, styles.destructiveLink)} onClick={() => setClearOpen("remove")}>Remove all</button>
              </div>
            </>}
            {gemMode === "none" && <button type="button" className={styles.link} onClick={() => openGemstones(true)}>Choose a gemstone</button>}
            {gemMode !== "place" && history.at(-1)?.kind === "stone" && <button type="button" className={styles.link} onClick={undoStoneChange}>Undo gemstone change</button>}
            {gemMode === "edit" && activePlacementError && <p role="status" className={styles.errorText}>{placementFeedback}</p>}
            {gemMode === "edit" && !activePlacementError && editPlan?.status === "blocked" && <p role="status" className={styles.errorText}>{placementMessages[editPlan.reason]}</p>}
            {gemMode !== "place" && notice && !activePlacementError && <p role="status">{notice}</p>}
            <StandardConfirmation open={Boolean(clearOpen)} onOpenChange={(open) => { if (!open) setClearOpen(undefined); }}
              title="Remove all gemstones?" description="This clears the gemstones on this revision. You can undo it from the gemstone panel."
              destructive cancelLabel="Keep gemstones" confirmLabel="Remove all gemstones"
              failureMessage="The gemstone edit couldn’t be applied. Review the current revision before trying again."
              onConfirm={() => {
                if (!clearOpen || saveStones([], clearOpen === "none" ? "none" : undefined) === "rejected") return false;
                openGemstones(false);
                return true;
              }} />
          </div>}
          {sizing && <OriginalRingSize key={entry.id} id={sizeFormId} value={size} preference={intentions?.["Ring size"]}
            onPendingEdit={onPendingEdit} onChoose={(value) => update((current) => ({ ...current, size: value }))} onContinue={() => chooseStep("package")} />}
          {signatureStep && <>
            {!signature && intentions?.Engraving && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Engraving}</p></div>}
            <OriginalSignatureAtelier presentation={personalization} editor={signature} protectedMark={protectedMark}
              managing={signatureManaging} setManaging={setSignatureManaging} surfaceStatus={signatureSurfaceStatus}
              recording={recording} onRecording={setRecording} onAudioBusy={setAudioBusy}
              catalog={{ ...styleCatalog, status: styleCatalog.preview?.status,
                svg: styleCatalog.preview?.status === "ready" ? styleCatalog.preview.artwork.sampleSvg : undefined }}
              textFor={(layout) => originalEngravingText(configuration, layout)}
              placing={activeSignature}
              areas={engravingAreas} scale={stoneScale}
              onOpen={openSignature} onSelect={(service) => {
                resetPlacementFeedback();
                if (selectSignatures([...(services ?? []), service]) === "rejected") reportRejectedSignature();
              }} onNone={() => {
                const outcome = selectSignatures([]);
                if (outcome === "committed") setSignatureFeedback("Engraving layouts cleared.");
                return outcome;
              }} onEditor={(edit) => {
                resetPlacementFeedback();
                if (edit.side !== signature?.side) {
                  setSignatureCandidate(undefined);
                  if (activeSignature) setCommand({ action: edit.side === "outer" ? "perspective" : edit.side === "inner" ? "front" : "side" });
                }
                setSignature(edit);
              }}
              onRemoveService={removeSignatureService} onRemoveMark={removeSignatureMark} />
            {(signatureFeedback || candidatePlan?.status === "blocked") &&
              <div className="flex flex-wrap items-center gap-x-2">
                <p role="status" className={signaturePlacementError || candidatePlan?.status === "blocked" ? styles.errorText : styles.note}>
                  {signatureFeedback || (candidatePlan?.status === "blocked" && signatureMessages[candidatePlan.reason])}
                </p>
                {!signature && signatureFeedback && !signaturePlacementError && history.at(-1)?.kind === "engraving" &&
                  <button type="button" className={styles.link} onClick={undoStoneChange}>Undo engraving change</button>}
              </div>}
            {supportsDigitalSignature(services ?? []) && !activeSignature && <DigitalMemoryBenefit editorial variant="compact"
              selected={Boolean(configuration.memoryPreview)} onChange={(memoryPreview) => {
                if (update((current) => ({ ...current, memoryPreview }), configuration) === "rejected") reportRejectedSignature();
              }}
              after={keepsake && <StudioKeepsake context={keepsake} selected={Boolean(configuration.memoryPreview)} previewOnly services={(services ?? []).flatMap<KeepsakeEngraving>((service) => {
                const marks = activeEngravings.filter((mark) => mark.service === service);
                return marks.length ? marks.map((mark) => ({ id: mark.id, service, caption: signatureSides[mark.side] }))
                  : [{ id: service, service }];
              })} />}>
              <p className={styles.note}>Digital Memory &amp; WebAR · Private design preview</p>
            </DigitalMemoryBenefit>}
            {!signature && activeEngravings.some(({ artwork, layoutRevision }) =>
              artwork.ref === localWaveformArtwork && !localRecordings[layoutRevision]) &&
              <p className={styles.note}>Audio from a previous session has expired. Edit SoundWave to add it again. Your layout is saved.</p>}
          </>}
          {unresolved > 0 && <p role="status">{unresolved} saved {unresolved === 1 ? "placement needs" : "placements need"} review. The records are kept for this revision.</p>}
        </section>
      </>}
      {mode === "review" && <section aria-label="Design summary" className={styles.toolBody}>
        <dl className={styles.designSummary}>
          <SummaryChoice label="Material" onEdit={() => chooseStep("material")}>
            {materialName(configuration) ?? (intentions?.Material ? `${intentions.Material} · Preference` : "Open decision")}
            {configuration.materialCompatibility && " · Needs compatibility review"}
          </SummaryChoice>
          <SummaryChoice label="Finish" onEdit={() => chooseStep("material")}>
            {artisanCapabilities.finishes.find(({ id }) => id === configuration.finishPreference)?.label ??
              (configuration.catalogMaterial?.finishId ? "Catalog finish · Needs verification" : "Open decision")}
          </SummaryChoice>
          <SummaryChoice label="Gemstones" onEdit={() => chooseStep("gemstone")}>
            {configuration.placements.length ? <ul className="grid gap-1">{summarizeStones(configuration.placements, validated).map(({ label, quantity, needsReview }) =>
              <li key={label}>{quantity} × {label}{needsReview > 0 && ` · ${needsReview} need placement review`}</li>)}</ul>
              : configuration.gemstoneChoice === "none" ? "No gemstones" : intentions?.Gemstones ? `${intentions.Gemstones} · Preference` : "Undecided"}
            {configuration.gemstonePreference ? <small className="block">
              Preference for review · {configuration.gemstonePreference.stone.label} · {configuration.gemstonePreference.stone.cut}
              {" · "}{stoneSizeLabel(configuration.gemstonePreference.stone)} · {artisanSettingLabels[configuration.gemstonePreference.setting]}
            </small> : configuration.settingPreference === "flush" && <small className="block">Flush preference · Needs verification</small>}
          </SummaryChoice>
          {intentions?.["Areas of interest"] && <div><dt>Placement notes</dt><dd>{intentions["Areas of interest"]}</dd></div>}
          <SummaryChoice label="Ring size" onEdit={() => chooseStep("size")}>{size ? `${size} · MEMORA chart` : intentions?.["Ring size"] ? `${intentions["Ring size"]} · Preference` : "Open decision"}</SummaryChoice>
          <SummaryChoice label="Personalization" onEdit={() => chooseStep("package")}>
            {services?.length ? <ul className="grid gap-3">{personalization.services.filter(({ selected }) => selected).map(({ service, name, layouts, source, needsReview }) =>
              <li key={service}>{name}
                <small className="block">{[source, layouts.length ? `${layouts.length} ${layouts.length === 1 ? "layout" : "layouts"}` : "Layout open",
                  needsReview && "Placement needs review"].filter(Boolean).join(" · ")}</small>
                {!!layouts.length && <ul className="grid gap-1">{layouts.map(({ mark, protected: locked }) => <li key={mark.id}>
                  <small className="block">{signatureSides[mark.side]} · {mark.requestedWidthMm
                    ? `${mark.requestedWidthMm.toFixed(1)} mm requested` : `${(mark.dimensions.width * 100).toFixed(1)}% visual width`}
                    {" · "}{locked ? "Protected layout" : mark.artwork.ref === localWaveformArtwork
                      ? localRecordings[mark.layoutRevision] ? "Local waveform preview" : "Audio preview unavailable"
                      : mark.service === "TEXT" ? "Lettering preview" : "Sample"}
                  </small>
                  {mark.service === "TEXT" && mark.artwork.kind === "sample" && <small className="block whitespace-pre-line wrap-anywhere">
                    {demoFonts[mark.fontId === "sans" ? "sans" : "serif"]} · {originalEngravingText(configuration, mark.layoutRevision)}
                  </small>}
                </li>)}</ul>}
              </li>)}</ul> : services ? "No engraving" : "Optional"}
          </SummaryChoice>
        </dl>
        {unresolved > 0 && <p>{unresolved} placements need review.</p>}
        {validated.length > 0 && <p>Placement scale · {stoneScale === "verified" ? "Calibrated preview" : stoneScale === "estimated"
          ? "Estimated preview" : "Visual dimensions only"}. Fit and settings require technical assessment.</p>}
        {dossier && <section aria-label="Quotation readiness" className={styles.intent}>
          <h3>Technical assessment</h3>
          {dossier.missing.includes("shape") && <button type="button" className={styles.link} onClick={() => onStep("shape")}>Open your selected shape</button>}
          {dossier.missing.includes("material") && <button type="button" className={styles.link} onClick={() => chooseStep("material")}>Choose a metal</button>}
          {dossier.missing.includes("size") && <button type="button" className={styles.link} onClick={() => chooseStep("size")}>Choose a listed ring size</button>}
          <p>Physical fit and manufacturing feasibility require Jeweler assessment before quotation.</p>
          <p>Online quotation is unavailable. Save your design to return to it later.</p>
        </section>}
        {reviewSaved && <p role="status">Concept saved on this device.</p>}
      </section>}
      {(mode === "choose" || mode === "compare") && <section className={styles.toolBody}>
        {mode === "choose" && <p>Inspect the silhouette and band. Choose a shape when you’re ready to configure it.</p>}
        {revisions}
      </section>}
      </div>
      {footer && <div className={styles.panelFooter}>{footer(previewReady)}</div>}
      {signatureStep && signature ? <div className={cn(studioActionsFrame, styles.stepFooter)}>
        <Button type="button" size="customer" variant="customer-secondary" onClick={exitSignature}>
          {protectedMark ? "Close details" : activeSignature ? "Cancel placement" : "Cancel edits"}
        </Button>
        {preferenceOnly ? <Button type="button" size="customer" variant="sculptural-studio" onClick={saveSignaturePreference}>Save capture preference</Button>
          : signature && !protectedMark && signatureSurfaceStatus === "ready" && <Button type="button" size="customer" variant="sculptural-studio"
          disabled={activeSignature ? candidatePlan?.status !== "preview" || repositioningCamera : !placementSurface || !markTool}
          onClick={activeSignature ? applySignaturePosition : enterSignature}>{activeSignature ? "Apply engraving" : "Position on ring"}</Button>}
      </div> : gemstoneStep && (gemMode === "place" || gemMode === "edit" || gemMode === "select") ?
        <div className={cn(studioActionsFrame, styles.stepFooter)}>
          <Button type="button" size="customer" variant="customer-secondary" onClick={() => {
            if (gemMode === "place") clearPlacement();
            else if (gemMode === "edit" || addingStone) openGemstones(false);
            else chooseStep("material");
          }}>{gemMode === "place" ? "Cancel placement" : gemMode === "edit" || addingStone ? "Cancel edits" : "Back"}</Button>
          <Button type="button" size="customer" variant="sculptural-studio"
            disabled={gemMode === "edit" ? editPlan?.status !== "preview" : gemMode === "select" && !canPlace}
            onClick={() => {
              if (gemMode === "place") guardSurfaceChange(() => openGemstones(false));
              else if (gemMode === "edit") applyStoneChanges();
              else enterPlacement();
            }}>{gemMode === "place" ? configuration.placements.length ? "Done placing" : "Return to gemstone choices"
                : gemMode === "edit" ? "Apply stone changes" : "Place a stone"}</Button>
          {gemMode === "select" && <button type="button" className={styles.link} onClick={() => chooseStep("size")}>Continue to ring size</button>}
        </div> : configuring && <div className={cn(studioActionsFrame, styles.stepFooter)}>
        <Button type="button" size="customer" variant="customer-secondary" onClick={() => chooseStep(originalStudioSteps[stepIndex - 1].id)}>
          <ArrowLeft size={15} aria-hidden /> {mode === "review" ? "Edit design" : "Back"}
        </Button>
        <Button type={sizing ? "submit" : "button"} form={sizing ? sizeFormId : undefined}
          size="customer" variant={signatureStep && signature ? "customer-secondary" : "sculptural-studio"}
          disabled={mode === "review" && reviewSaved || activeSignature}
          onClick={sizing ? undefined : (event) => {
            // This button becomes a submit control as soon as Ring Size is shown.
            event.preventDefault();
            if (mode === "review") onSaveReview();
            else chooseStep(originalStudioSteps[stepIndex + 1].id);
          }}>
          {mode === "review" ? "Save design draft" : nextLabels[currentStep]}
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
