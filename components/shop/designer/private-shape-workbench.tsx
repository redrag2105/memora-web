"use client";

import { StudioActionButton, StudioActionRow } from "./editorial/studio-action-row";
import dynamic from "next/dynamic";
import { StudioQuoteActions, type StudioQuoteRequest } from "./editorial/studio-review";
import type { ConfigurationCommit, PendingSurfaceEdit } from "./editorial/studio-pending-edit";
import Image from "next/image";
import { useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Ray, Vector3 } from "three";
import { ArrowRight, Check, Circle, Ellipsis, Gem, Plus } from "lucide-react";
import { StudioKeepsake, StudioKeepsakeReviewState, type StudioKeepsakeContext } from "@/components/account/studio-keepsake";
import type { KeepsakeEngraving } from "@/components/account/memory-poster-editor";
import { benefitPreviewGrid, DigitalMemoryBenefit } from "@/components/collection/product/digital-memory-benefit";
import { FolioPaper } from "@/components/ui/folio";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useEngravingPreview } from "@/components/collection/use-engraving-preview";
import type { PreviewRecording } from "@/components/collection/product/signature-demo-audio";
import { PlacementModeSwitcher, PreviewModeSwitcher, type PreviewMode } from "@/components/ui/preview-tools";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { CustomGemstoneLayer } from "@/components/3d/custom-gemstone-layer";
import type { StudioLightPreset, StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { calibratedFittingSource, getFixtureFittingCalibration, supportsOnModel } from "@/components/collection/product/on-hand-calibration";
import { warmFittingPlate } from "@/components/collection/product/on-hand-skin";
import type { FittedPhotoMode } from "@/components/collection/product/on-hand-stage";
import { useStudioPanelScroll } from "./editorial/use-studio-panel-scroll";
import { useStudioContentReveal } from "./editorial/use-studio-content-reveal";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { memoraSizeMeasurements, memoraSizeOptions } from "@/lib/catalog/memora-size-measurements";
import { untitledOriginalDesign } from "@/lib/catalog/original-design-draft";
import { activeOriginalEngravingPlacements, chooseOriginalEngravings, originalEngravingText, originalMaterialAppearance, originalMaterialLabel as materialName, originalStudioSteps, selectedOriginalEngravings, shapeGeometry, type OriginalConfigurationStep, type OriginalStudioStep, type ShapeArtifact, type ShapeAttempt, type ShapeConfiguration, type ShapeConfigurationEdit } from "@/lib/catalog/original-shape-session";
import { originalPersonalization, signatureSides } from "@/lib/catalog/original-personalization";
import { demoFonts } from "@/lib/catalog/signature-demo";
import { localWaveformArtwork } from "@/lib/soundwave-audio";
import { fixtureBodyName } from "@/lib/design-geometry/fixture-models";
import { planPlacement, planPlacementEdit, removePlacement, type PlacementPlan } from "@/lib/design-geometry/placement-operations";
import { reanchorPlacement, revisionPlacementSurface, surfaceOrientation, type RingSurface } from "@/lib/design-geometry/ring-surface";
import { planEngraving, type EngravingPlan, type EngravingTool } from "@/lib/design-geometry/engraving-operations";
import { resolveDesignPreview } from "@/lib/design-geometry/resolved-design-preview";
import { isDigitalSignatureService, supportsDigitalSignature, type EngravingService } from "@/lib/catalog/mf01-configuration";
import { placementLimit, type CustomPlacement, type PlacementBlock, type StoneAppearance } from "@/lib/design-geometry/custom-placement";
import { cn } from "@/lib/utils";
import { motionTiming } from "@/lib/motion";
import { StudioPreviewToolbar } from "./editorial/studio-layout";
import type { StudioStepStatus } from "./editorial/studio-navigation";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { originalShapeModelPath } from "@/lib/catalog/shape-generation";
import { artisanCapabilities, artisanGem, artisanGemDimensions, artisanMaterialLook, defaultArtisanGem, sameStoneSpecification, type ArtisanMaterial } from "@/lib/catalog/artisan-options";
import { surfaceChoices, undoSurfaceEdit, type SurfaceEdit, type SurfaceEngraving, type SurfacePlacementSnapshot } from "@/lib/design-geometry/surface-placements";
import { newSignatureEditor, OriginalSignatureAtelier, signatureEditKey, signatureSpecification, type SignatureEditor } from "./original-signature-atelier";
import { ArtisanGemSpecification, ArtisanMaterialLibrary, artisanCutLabels, artisanSettingLabels, GemArtwork, stoneSampleArtwork, stoneSizeLabel } from "./artisan-options";
import { effectiveStoneDimensions } from "@/lib/design-geometry/placement-scale";
import { StudioSummaryChoice as SummaryChoice } from "./editorial/studio-controls";
import { StudioBenefitPreview } from "./studio-benefit-preview";
import { OriginalRingSize } from "./original-ring-size";
import { OriginalPreviewSettings, type OriginalCameraPreset, type OriginalPreviewAppearance } from "./original-preview-settings";
import { customDossierReadiness } from "@/lib/catalog/custom-dossier";
import styles from "./ivory-creation.module.css";
import { RingStage, RingWorkbenchLayout, SettingPanel, SpecLedger, StudioPanelHeading } from "./studio/studio-shell";

const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const OnHandStage = dynamic(() => import("@/components/collection/product/on-hand-stage").then(({ OnHandStage }) => OnHandStage), { ssr: false });
const keyboardOrbit = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const;
const bodyNodes = [fixtureBodyName];
const metals = {
  yellow: "#d9ae5e",
  rose: "#e0a18c",
  white: "#e3dfd7",
} as const;
const noEngravingAreas: readonly SurfaceEngraving["side"][] = [];
const outerEngravingArea = ["outer"] as const satisfies readonly SurfaceEngraving["side"][];
const allEngravingAreas = ["outer", "inner", "side"] as const satisfies readonly SurfaceEngraving["side"][];
type Step = OriginalConfigurationStep;
export type OriginalPlacementProgress = { revisionId: string; unresolved: number; placementError: boolean; unresolvedMarks?: number };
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

function stonePlacementGroups(placements: readonly CustomPlacement[], validated: readonly CustomPlacement[]) {
  const byId = new Map(placements.map((item) => [item.id, item]));
  const visible = new Set(validated.map(({ id }) => id));
  const grouped = new Set<string>();
  return placements.flatMap((stone) => {
    if (grouped.has(stone.id)) return [];
    const mate = stone.pairedWith ? byId.get(stone.pairedWith) : undefined;
    const pair = mate?.pairedWith === stone.id ? mate : undefined;
    if (pair) grouped.add(pair.id);
    return [{ stone, pair, needsReview: !visible.has(stone.id) || Boolean(pair && !visible.has(pair.id)) }];
  });
}

function StoneSummary({ stone, setting, pair }: { stone: StoneAppearance; setting: CustomPlacement["setting"]; pair?: boolean }) {
  const artwork = stoneSampleArtwork(stone);
  return <div className={styles.gemLine}>
    <span className={styles.gemThumb}><GemArtwork key={artwork} artwork={artwork} /></span>
    <div className="min-w-0">
      <strong>{stone.label}{pair && " × 2"}</strong>
      <p>{artisanCutLabels[stone.cut]} · {artisanSettingLabels[setting]} · {stoneSizeLabel(stone)}</p>
    </div>
  </div>;
}
function needsSignatureSetup({ selected, service, timingPending, layouts, needsReview }: ReturnType<typeof originalPersonalization>["services"][number]) {
  return selected && (needsReview || timingPending || (service === "TEXT" && !layouts.length));
}

export function originalConfigurationProgress(configuration: ShapeConfiguration, reviewed: boolean, placement?: OriginalPlacementProgress) {
  const { size, placements, gemstoneChoice } = configuration;
  const metal = originalMaterialAppearance(configuration);
  const personalization = originalPersonalization(configuration);
  const services = personalization.selected;
  const chosen = personalization.services.filter(({ selected }) => selected);
  const signatureIncomplete = chosen.some(needsSignatureSetup);
  const unresolved = placement?.unresolved ?? 0;
  const readiness = customDossierReadiness(configuration, true);
  const sizeValid = !readiness.missing.includes("size");
  const readyForReview = readiness.locallyComplete && !unresolved && !placement?.placementError &&
    !placement?.unresolvedMarks && !signatureIncomplete;
  const hasGemPreference = Boolean(configuration.gemstonePreference || configuration.settingPreference);
  const values = {
    material: materialName(configuration) ?? "Choose a metal",
    gemstone: unresolved ? `${unresolved} to review` : placements.length ? `${placements.length} placed` : hasGemPreference ? "Preference saved" : gemstoneChoice === "none" ? "No gemstones" : "Optional",
    size: size ? `Size ${size}` : "Choose a size",
    package: services?.length ? chosen.map(({ name }) => name === "Text engraving" ? "Text" : name).join(", ") : services ? "No engraving" : "Optional",
    ready: reviewed ? readyForReview ? "Concept reviewed" : "Needs attention" : "Review concept",
  };
  const statuses: Record<Step, StudioStepStatus> = {
    material: configuration.materialCompatibility || configuration.materialSample && !configuration.catalogMaterial ? "assessment" : metal ? "completed" : "pending",
    gemstone: unresolved || placement?.placementError ? "attention" : hasGemPreference ? "assessment" : placements.length ? "completed" : gemstoneChoice === "none" ? "skipped" : "optional",
    size: !size ? "pending" : sizeValid ? "completed" : "attention",
    package: services ? services.length ? placement?.unresolvedMarks ? "attention" : signatureIncomplete ? "setup" : "completed" : "skipped" : "optional",
    ready: reviewed ? readyForReview ? "completed" : "attention" : "pending",
  };
  return { values, statuses };
}
const stepTitles: Record<Step, string> = {
  material: "Choose your metal.", gemstone: "With or without stones?", size: "Made to fit you.",
  package: "Make it personal.", ready: "Your design, together.",
};
const nextLabels = { material: "Continue to gemstones", gemstone: "Continue to ring size",
  size: "Continue to personalization", package: "Review design", ready: "Save concept" } satisfies Record<Step, string>;
const placementMessages = {
  RAY_MISS: "Click a visible part of the ring.", OVERLAP: "Choose a spot further from existing stones.",
  SYMMETRY_UNAVAILABLE: "Try another spot or turn off Symmetric pair.",
  PROTECTED_ENGRAVING: "This area is reserved for engraving.", PROHIBITED_SURFACE: "This spot cannot fit the selected stone.",
  SCALE_UNAVAILABLE: "This ring has no preview scale for the requested size.",
  BODY_UNAVAILABLE: "The ring preview is unavailable. Reopen the shape and try again.", INVALID_INPUT: "Choose a supported stone and size.",
  REVISION_MISMATCH: "The ring shape changed. Choose a new position.",
  PLACEMENT_LIMIT: `The preview can hold up to ${placementLimit} stones. Remove one before adding another.`,
  SETTING_UNAVAILABLE: "Choose another spot for this Flush setting.",
  NO_CLEAR_POINT: "No clear spot was found. Try another position on the ring.",
} satisfies Record<PlacementBlock | "NO_CLEAR_POINT", string>;
const signatureMessages = { ...placementMessages,
  OVERLAP: "This mark would overlap a stone or another engraving.",
  PROTECTED_ENGRAVING: "A saved mark needs review before placing here.",
  PROHIBITED_SURFACE: "This mark does not fit the selected area. Try a smaller width or another surface.",
  INVALID_INPUT: "Choose a supported engraving sample.",
};
type SurfaceChange = { edit: SurfaceEdit; kind: "stone" | "engraving" };
type StoneEditor = {
  phase: "configure" | "place";
  id: string;
  stone: StoneAppearance;
  setting: CustomPlacement["setting"];
  targetId?: string;
};

export function AtelierArtifactImage({ artifact, label }: { artifact: ShapeArtifact; label: string }) {
  if (artifact.kind !== "reference-image" && artifact.kind !== "concept-image") return null;
  return <figure className={styles.artifact}>
    <Image src={artifact.src} width={840} height={840} alt={label} unoptimized />
    <figcaption>{artifact.kind === "reference-image" ? "Private reference image" : "Illustrative concept image"} · {label}</figcaption>
  </figure>;
}

// Keep generation instructions in the version's full brief. Only abbreviate
// the known local template, never reinterpret an edited free-form description.
function studyDescription(prompt: string) {
  const shape = /^Create a bare ring body\. Shape direction: ([^.]+)\./.exec(prompt)?.[1];
  return shape ? shape.charAt(0).toUpperCase() + shape.slice(1) : prompt;
}

export function SculpturalWorkbench({ entry, ownerScope, mode, configuration, update, title, revisions, shapePanel, generationsLeft, footer, stageActions, workspaceError, onPendingEdit, guardSurfaceChange, keepsake,
  intentions, step, onStep, onPlacementProgress, onSaveReview, quoteRequest, onPreviewState, preparing, reveal, studyBrief }: {
  studyBrief?: React.ReactNode;
  entry: ShapeAttempt; ownerScope: string; mode: "choose" | "configure" | "review" | "compare";
  quoteRequest?: StudioQuoteRequest;
  configuration: ShapeConfiguration; update: (edit: ShapeConfigurationEdit, expected?: ShapeConfiguration) => ConfigurationCommit;
  title: string; revisions?: React.ReactNode; footer?: (previewReady: boolean) => React.ReactNode;
  shapePanel?: { view: string; title: string; content: React.ReactNode };
  generationsLeft?: number;
  stageActions?: React.ReactNode;
  workspaceError?: string;
  keepsake?: StudioKeepsakeContext;
  onPendingEdit: (edit: PendingSurfaceEdit | undefined, scope: string) => void;
  guardSurfaceChange: (change: () => void) => void;
  intentions?: Record<string, string>; step: Step; onStep: (step: OriginalStudioStep) => void; onSaveReview?: () => void;
  onPlacementProgress: (progress: OriginalPlacementProgress) => void;
  onPreviewState: (preview: { id: string; assetId: string; state: "ready" | "failed" }) => void;
  preparing: boolean;
  reveal?: boolean;
}) {
  const name = title.trim() || untitledOriginalDesign;
  const panelRef = useRef<HTMLElement>(null);
  const panelBodyRef = useRef<HTMLDivElement>(null);
  const panelContentRef = useRef<HTMLDivElement>(null);
  const gemListRef = useRef<HTMLUListElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const signatureOpener = useRef<HTMLElement | null>(null);
  const signatureFocusFrame = useRef(0);
  const committedSignatureTool = useRef<string>(undefined);
  const placementInstructionId = useId();
  const actionNoteId = useId();
  const sizeFormId = useId();
  const [interactionContext, setInteractionContext] = useState({ id: entry.id, mode, step });
  const [stoneEditor, setStoneEditor] = useState<StoneEditor>();
  const [repositioningCamera, setRepositioningCamera] = useState(false);
  const [snap, setSnap] = useState(true);
  const [symmetry, setSymmetry] = useState(false);
  const [history, setHistory] = useState<SurfaceChange[]>([]);
  const [removeConfirmation, setRemoveConfirmation] = useState<"all" | "stone" | "pair">();
  const [stoneCandidate, setStoneCandidate] = useState<CustomPlacement>();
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
  const [hoverBlock, setHoverBlock] = useState<PlacementBlock>();
  const [settingsOffscreen, setSettingsOffscreen] = useState(false);
  const [surface, setSurface] = useState<RingSurface>();
  const [auditedFor, setAuditedFor] = useState<string>();
  const [failedFor, setFailedFor] = useState<string>();
  const [loadedFor, setLoadedFor] = useState<string>();
  const [notice, setNotice] = useState<{ message: string; error?: true }>();
  const [placementBlock, setPlacementBlock] = useState<PlacementBlock | "NO_CLEAR_POINT">();
  const [orbit, setOrbit] = useState(false);
  const [appearance, setAppearance] = useState<{ revisionId: string; sample: ArtisanMaterial }>();
  const [fittedView, setFittedView] = useState<{ revisionId: string; mode: FittedPhotoMode }>();
  const [displayedView, setDisplayedView] = useState<{ revisionId: string; mode: FittedPhotoMode | null }>();
  const [photoToolbar, setPhotoToolbar] = useState<HTMLDivElement | null>(null);
  const [photoStatus, setPhotoStatus] = useState<HTMLDivElement | null>(null);
  const onFittingDisplayed = useCallback((view: FittedPhotoMode | null) => setDisplayedView({ revisionId: entry.id, mode: view }), [entry.id]);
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
  const previousStep = originalStudioSteps[stepIndex - 1];
  const materialColor = artisanMaterialLook(previewAppearance ?? configuration.catalogMaterial?.materialCode ?? configuration.materialSample)?.[1];
  const metalColor = materialColor ?? metals[metal ?? "white"];
  const previewRoughness = artisanCapabilities.finishes.find(({ id }) => id === configuration.finishPreference)?.roughness ?? undefined;
  const gemstoneStep = mode === "configure" && step === "gemstone";
  const activePlacement = gemstoneStep && stoneEditor?.phase === "place";
  const selectedStone = stoneEditor?.targetId;
  const signatureStep = mode === "configure" && step === "package";
  const [keepsakeOpen, setKeepsakeOpen] = useState(false);
  const activeSignature = signatureStep && placingSignature && Boolean(signature);
  const surfaceEditing = activePlacement || activeSignature;
  const canOrbit = !surfaceEditing || activePlacement && repositioningCamera;
  const lensSuspended = surfaceEditing || mode === "configure" && (step === "gemstone" && selectedStone || signatureStep && signature);
  const lensLook = lensSuspended || mode === "review" ? "design" : lensAppearance;
  const renderMode = lensLook === "original" || lensLook === "clay" ? lensLook : undefined;
  const displayMetal = lensLook !== "design" && lensLook !== "original" && lensLook !== "clay"
    ? artisanMaterialLook(lensLook)?.[1] ?? metalColor : metalColor;
  const moving = activePlacement ? selectedStone : undefined;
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
  const legacyWaveform = editedMark?.artwork.kind === "sample" && editedMark.artwork.ref === localWaveformArtwork;
  const markSpec = useMemo(() => {
    if (!signature || audioBusy) return;
    const spec = signatureSpecification(signature, verifiedMm ?? estimatedMm, style, hasRecording);
    return spec && legacyWaveform && editedMark && signature.width === signatureStart?.width
      ? { ...spec, requestedWidthMm: editedMark.requestedWidthMm, dimensions: editedMark.dimensions } : spec;
  }, [signature, signatureStart?.width, verifiedMm, estimatedMm, style, hasRecording, audioBusy, legacyWaveform, editedMark]);
  const hasSignatureEdit = signatureStep && Boolean(signature) && (audioBusy ||
    Boolean(activeSignature && signatureCandidate && JSON.stringify(signatureCandidate.anchor) !== JSON.stringify(editedMark?.anchor)) ||
    recording !== (editedMark && localRecordings[editedMark.layoutRevision]) ||
    signatureEditKey(signature) !== signatureEditKey(signatureStart));
  const markTool: EngravingTool | undefined = markSpec && !protectedMark && engravingAreas.includes(markSpec.side)
    ? { mode: "engraving", revision, moving: signature?.moving, snap: activeSignature && snap, engraving: markSpec } : undefined;
  const gemMode = stoneEditor?.phase ?? (configuration.placements.length ? "manage" : "overview");
  const initialStone = configuration.gemstonePreference?.stone ?? defaultArtisanGem;
  const newStone = initialStone === defaultArtisanGem && stoneScale !== "unavailable"
    ? { ...initialStone, requestedSizeMm: artisanCapabilities.sizeSample.initial } : initialStone;
  const initialSetting = configuration.gemstonePreference?.setting ?? configuration.settingPreference ?? "prongs";
  const workingStone = stoneEditor?.stone ?? initialStone;
  const setting = stoneEditor?.setting ?? initialSetting;
  // Keep raw placements. A failed revalidation changes the visible set only.
  const resolvedPreview = useMemo(() => resolveDesignPreview(placementSurface, configuration.placements, activeEngravings),
    [activeEngravings, configuration.placements, placementSurface]);
  const { stones: validated, marks: validatedMarks, portable } = resolvedPreview;
  const personalization = useMemo(() => originalPersonalization(configuration, auditedFor === previewKey ? validatedMarks : undefined, localRecordings),
    [configuration, auditedFor, previewKey, validatedMarks, localRecordings]);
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
  const showViewSelector = mode === "choose" || mode === "configure" || mode === "review" || mode === "compare";
  const canTryOn = Boolean(showViewSelector && !engravingEditorOpen && !surfaceEditing && fittingSource);
  const hasPortrait = Boolean(calibration && supportsOnModel(calibration));
  const photoMode = canTryOn && fittedView?.revisionId === entry.id &&
    (fittedView.mode === "hand" || hasPortrait) ? fittedView.mode : null;
  const visiblePhoto = photoMode && displayedView?.revisionId === entry.id ? displayedView.mode : null;
  const capability = placementSurface?.capability ?? "VIEW_ONLY";
  const pairsAvailable = Boolean(placementSurface?.symmetric);
  const unresolved = auditedFor === previewKey || failedFor === previewKey ? resolvedPreview.unresolvedStones : 0;
  const unresolvedMarks = auditedFor === previewKey || failedFor === previewKey ? resolvedPreview.unresolvedMarks : 0;
  useEffect(() => {
    onPlacementProgress({ revisionId: entry.id, unresolved, unresolvedMarks, placementError: activePlacement && Boolean(placementBlock) });
  }, [entry.id, unresolved, unresolvedMarks, activePlacement, placementBlock, onPlacementProgress]);

  const panelDetail = gemstoneStep ? [gemMode, stoneEditor?.id] : signatureStep
    ? signature ? [signature.service, signature.layout, activeSignature ? "placement" : "editor"]
      : ["overview", signatureManaging] : [];
  const panelViewKey = JSON.stringify([previewKey, mode, currentStep, shapePanel?.view, ...panelDetail]);
  useStudioPanelScroll(panelBodyRef, `${ownerScope}:${entry.designId}`, panelViewKey, !preparing);
  useStudioContentReveal(panelContentRef, panelViewKey, !preparing);
  useStudioContentReveal(gemListRef, JSON.stringify(configuration.placements.map(({ id }) => id)),
    gemstoneStep && gemMode === "manage" && !preparing, motionTiming.fast);
  useLayoutEffect(() => {
    if (gemstoneStep && !preparing && document.activeElement === document.body) {
      panelRef.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    }
  }, [gemstoneStep, gemMode, preparing]);
  useLayoutEffect(() => () => cancelAnimationFrame(signatureFocusFrame.current), []);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timeout = window.setTimeout(() => setNotice(undefined), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    const panel = panelRef.current;
    if (!activePlacement || !panel) return;
    const observer = new IntersectionObserver(([entry]) => setSettingsOffscreen(!entry.isIntersecting));
    observer.observe(panel);
    return () => observer.disconnect();
  }, [activePlacement]);

  function resetPlacementFeedback() {
    setSample(undefined); setNotice(undefined); setHoverBlock(undefined); setPlacementBlock(undefined);
    setSignaturePlacementError(false); setSignatureFeedback("");
    setSignatureHover(undefined);
  }

  function clearPlacement() {
    setRepositioningCamera(false);
    setStoneCandidate(undefined);
    resetPlacementFeedback();
  }

  function toggleStoneCamera(rotating: boolean) {
    if (rotating === repositioningCamera) return;
    setOrbit(false);
    setHoverBlock(undefined);
    setSample(undefined);
    setRepositioningCamera(rotating);
  }

  function focusGemstoneSettings(scroll = false) {
    const heading = panelRef.current?.querySelector<HTMLElement>("h2");
    heading?.focus({ preventScroll: true });
    if (scroll) heading?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "instant" : "smooth" });
  }

  function closeStoneEditor() {
    clearPlacement();
    setStoneEditor(undefined);
    setSymmetry(false);
  }

  function returnToStoneOptions() {
    setRepositioningCamera(false);
    setOrbit(false);
    resetPlacementFeedback();
    setStoneEditor((editor) => editor && { ...editor, phase: "configure" });
  }

  if (interactionContext.id !== entry.id || interactionContext.mode !== mode || interactionContext.step !== step) {
    setInteractionContext({ id: entry.id, mode, step });
    if (interactionContext.id !== entry.id) {
      setFittedView(undefined); setHistory([]);
    }
    if (mode === "review") { setLensAppearance("design"); setAppearance(undefined); setFittedView(undefined); }
    setSignature(undefined);
    setSignatureStart(undefined);
    setSignatureManaging(undefined);
    setRecording(undefined);
    setAudioBusy(false);
    setSignatureCandidate(undefined);
    setPlacingSignature(false);
    setSignatureFeedback("");
    setSignaturePlacementError(false);
    setRemoveConfirmation(undefined);
    closeStoneEditor();
  }

  function chooseStep(next: OriginalStudioStep) {
    if (next === currentStep) return;
    onStep(next);
  }

  function enterPlacement(editor = stoneEditor, resume = false) {
    if (!editor || !canPlaceStone(editor.stone, editor.setting)) return;
    const target = configuration.placements.find(({ id }) => id === editor.targetId);
    if (editor.targetId ? !target || Boolean(target.pairedWith && !pairsAvailable) : atStoneLimit) return;
    if (resume) {
      setRepositioningCamera(false);
      resetPlacementFeedback();
    } else clearPlacement();
    setOrbit(false);
    setFittedView(undefined);
    if (editor.targetId) setSymmetry(false);
    setStoneEditor({ ...editor, phase: "place" });
    if (window.matchMedia("(max-width: 767px), (max-height: 639px)").matches) {
      stageRef.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }
  }

  function chooseView(next: PreviewMode) {
    if (surfaceEditing || engravingEditorOpen) return;
    if (next === "3d") { setFittedView(undefined); return; }
    if (!canTryOn || next === "model" && !hasPortrait) return;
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
      const message = "The saved design changed. Undo is unavailable for this change.";
      if (signatureStep) setSignatureFeedback(message);
      else setNotice({ message, error: true });
      return;
    }
    const outcome = update((current) => ({ ...current, ...surfaceChoices(restored.choices ?? {}),
      placements: restored.stones, engravingPlacements: restored.engravings }), configuration);
    if (outcome === "rejected") return;
    closeStoneEditor();
    setHistory((items) => items.slice(0, -1));
    if (signatureStep) { setSignature(undefined); resetPlacementFeedback(); }
    else setNotice({ message: "Previous gemstone change restored." });
  }

  function inspectStone(id: string) {
    if (id === selectedStone || id === inspected?.pairedWith) return;
    guardSurfaceChange(() => {
      const editor = savedStoneEditor(id);
      if (!editor) return;
      clearPlacement();
      setOrbit(false);
      setStoneEditor(editor);
    });
  }

  function savedStoneEditor(id: string): StoneEditor | undefined {
    const record = configuration.placements.find((item) => item.id === id);
    if (record) return { phase: "configure", id, targetId: id, stone: record.stone, setting: record.setting };
  }

  function openGemstones() {
    clearPlacement();
    setStoneEditor({ phase: "configure", id: crypto.randomUUID(), stone: newStone, setting: initialSetting });
  }

  function updateStoneEditor(specification: Partial<Pick<StoneEditor, "stone" | "setting">>) {
    clearPlacement();
    setStoneEditor((editor) => editor?.phase === "configure" ? { ...editor, ...specification } : editor);
  }

  function switchToProng() {
    clearPlacement();
    setStoneEditor((editor) => editor && { ...editor, setting: "prongs" });
  }

  function saveStonePreference() {
    if (!stoneEditor || !savesStonePreference) return "rejected";
    const outcome = saveSurface({ ...configuration, gemstoneChoice: undefined, settingPreference: setting === "flush" ? "flush" : undefined,
      gemstonePreference: { setting, stone: workingStone } }, "stone");
    if (outcome === "rejected") {
      setNotice({ message: "The gemstone preference couldn’t be saved. Try again.", error: true });
      return outcome;
    }
    closeStoneEditor();
    return outcome;
  }

  function canPlaceStone(stone: StoneAppearance, style: CustomPlacement["setting"]) {
    if (!usable || style === "flush" && !flush) return false;
    if (stone.requestedSizeMm !== undefined || stone.dimensions.unit === "mm") {
      return Boolean(effectiveStoneDimensions(stone, verifiedMm, estimatedMm));
    }
    const { width, length, depth } = stone.dimensions;
    return Boolean(artisanGemDimensions("normalized", width, length, depth));
  }
  const atStoneLimit = configuration.placements.length >= placementLimit;
  const canPlace = canPlaceStone(workingStone, setting);
  const surfaceUnavailable = !usable && (auditedFor === previewKey || failedFor === previewKey);
  const canAutoPlaceStone = canPlace && Boolean(fixture || placementSurface?.hole);
  const pairWithinLimit = configuration.placements.length + 2 <= placementLimit;
  const changedStone = Boolean(inspected && (inspected.setting !== setting || !sameStoneSpecification(inspected.stone, workingStone)));
  const editPlan = useMemo(() => {
    if (!gemstoneStep || activePlacement || !canPlace || !placementSurface || !inspected || !changedStone) return;
    return planPlacementEdit(placementSurface, { revision, stone: workingStone, setting, moving: inspected.id, snap, symmetric: false },
      validated, configuration.placements, activeEngravings);
  }, [gemstoneStep, activePlacement, canPlace, placementSurface, inspected, changedStone, workingStone, setting, revision, snap, validated, configuration.placements, activeEngravings]);
  const stoneIntent = useMemo(() => ({ revision, stone: workingStone, setting, moving, snap, symmetric: !moving && pairsAvailable && symmetry }),
    [revision, workingStone, setting, moving, snap, pairsAvailable, symmetry]);
  const stonePlan = useMemo(() => activePlacement && stoneCandidate && canPlace && placementSurface
    ? planPlacement(placementSurface, reanchorPlacement(placementSurface, stoneCandidate), { ...stoneIntent, snap: false },
      validated, false, configuration.placements, activeEngravings)
    : undefined, [activePlacement, stoneCandidate, canPlace, placementSurface, stoneIntent, validated, configuration.placements, activeEngravings]);
  const stoneIssue = stonePlan?.status === "blocked" ? stonePlan.reason : placementBlock;
  const unsupportedFlush = usable && setting === "flush" && !flush;
  const flushLocationBlocked = flush && setting === "flush" &&
    (stoneIssue === "SETTING_UNAVAILABLE" || editPlan?.status === "blocked" && editPlan.reason === "SETTING_UNAVAILABLE");
  const placementBlocked = stoneIssue === "SETTING_UNAVAILABLE" || stoneIssue === "PROHIBITED_SURFACE" ||
    stoneIssue === "SYMMETRY_UNAVAILABLE" || stoneIssue === "NO_CLEAR_POINT";
  const canKeepStonePreference = surfaceUnavailable || usable && !canPlace || placementBlocked || flushLocationBlocked;
  const candidatePlan = activeSignature && signatureCandidate && placementSurface && markTool
    ? planEngraving(placementSurface, reanchorPlacement(placementSurface, signatureCandidate),
      { ...markTool, snap: false }, validated, activeEngravings) : undefined;
  const visibleMarks = activeSignature && candidatePlan?.status === "preview"
    ? validatedMarks.filter(({ id }) => !candidatePlan.replaced.includes(id)) : validatedMarks;
  function commitStone(plan: PlacementPlan, message: string): ConfigurationCommit {
    if (plan.status === "blocked") {
      setPlacementBlock(plan.reason);
      return "rejected";
    }
    const preference = configuration.gemstonePreference;
    const resolvesPreference = preference ? preference.setting === setting && sameStoneSpecification(preference.stone, workingStone)
      : configuration.settingPreference === setting;
    const outcome = saveStones([...configuration.placements.filter(({ id }) => !plan.replaced.includes(id)), ...plan.additions], undefined, resolvesPreference);
    if (outcome === "rejected") {
      setNotice({ message: "The change couldn’t be saved. Review your design and try again.", error: true });
      return outcome;
    }
    closeStoneEditor();
    setNotice({ message });
    return outcome;
  }

  function applyStoneChanges() {
    return canApplyStoneEdit && editPlan?.status === "preview" ? commitStone(editPlan, "Stone changes saved.") : "rejected";
  }

  function selectStonePosition(plan: PlacementPlan) {
    if (repositioningCamera || !stoneEditor || !activePlacement && !inspected) return;
    setSample(undefined);
    setNotice(undefined);
    if (plan.status === "blocked") {
      setStoneCandidate(undefined);
      setPlacementBlock(plan.reason);
      return;
    }
    if (!activePlacement) enterPlacement();
    else resetPlacementFeedback();
    setStoneCandidate(plan.additions[0]);
  }

  function confirmStonePosition(): ConfigurationCommit {
    if (!canConfirmStone || !stoneCandidate || !placementSurface) return "rejected";
    const plan = planPlacement(placementSurface, reanchorPlacement(placementSurface, stoneCandidate), { ...stoneIntent, snap: false },
      validated, true, configuration.placements, activeEngravings);
    return commitStone(plan, moving ? "Stone position updated." : plan.status === "preview" && plan.additions.length === 2 ? "Pair placed." : "Stone placed.");
  }

  function selectPlainBand() {
    if (configuration.placements.length) return;
    if (saveStones([], "none") === "rejected") return;
    closeStoneEditor();
    onPendingEdit(undefined, `${entry.id}:gemstone`);
    requestAnimationFrame(() => document.getElementById("atelier-step-heading")?.focus({ preventScroll: true }));
  }

  function removeStone(id: string) {
    const remaining = removePlacement(configuration.placements, id);
    if (remaining.length === configuration.placements.length) return;
    const removingPair = configuration.placements.length - remaining.length === 2;
    if (!remaining.length) { setRemoveConfirmation(removingPair ? "pair" : "stone"); return; }
    if (saveStones(remaining) !== "rejected") {
      closeStoneEditor();
      setNotice({ message: removingPair ? "Stone pair removed." : "Stone removed." });
    } else setNotice({ message: "The gemstone couldn’t be removed. Try again.", error: true });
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
        const panel = panelBodyRef.current;
        if (!panel || panel.scrollHeight <= panel.clientHeight) target.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    });
  }

  function reportRejectedSignature() {
    setSignaturePlacementError(true);
    setSignatureFeedback("This edit could not be saved. The saved design is unchanged. Review the draft and try again.");
  }

  function saveSignaturePreference() {
    if (!signature || !canApplySignaturePreference) return "rejected";
    const chosen = signedConfiguration(signature.service);
    const outcome = saveSurface(signature.service === "SOUNDWAVE" && signature.timing === "later"
      ? { ...chosen, soundwaveSourcePlan: "after-deposit" } : chosen, "engraving");
    if (outcome === "rejected") { reportRejectedSignature(); return outcome; }
    exitSignature();
    return outcome;
  }

  function removeSignatureService(service: EngravingService) {
    const outcome = selectSignatures((services ?? []).filter((choice) => choice !== service));
    if (outcome === "rejected") { reportRejectedSignature(); return outcome; }
    exitSignature();
    setSignatureManaging(undefined);
    restoreSignatureFocus(service);
    return outcome;
  }

  function removeSignatureMark() {
    if (!editedMark || protectedMark) return;
    const outcome = saveSurface({ ...configuration, ...(legacyWaveform && { soundwaveSourcePlan: "after-deposit" as const }),
      engravingPlacements: configuration.engravingPlacements?.filter(({ id }) => id !== editedMark.id) }, "engraving");
    if (outcome === "rejected") { reportRejectedSignature(); return; }
    exitSignature();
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
    if (window.matchMedia("(max-width: 767px), (max-height: 639px)").matches) {
      stageRef.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }
  }

  function commitSignature(plan: EngravingPlan): ConfigurationCommit {
    if (!canApplySignaturePlacement || !signature || committedSignatureTool.current === signature.layout) return "rejected";
    setSample(undefined);
    if (plan.status === "blocked") {
      setSignatureFeedback(signatureMessages[plan.reason]);
      setSignaturePlacementError(true);
      return "rejected";
    }
    const chosen = signedConfiguration(signature.service);
    const replacesRecording = signature.service === "SOUNDWAVE" && editedMark &&
      (plan.additions[0]?.artwork.ref !== editedMark.artwork.ref || recording !== localRecordings[editedMark.layoutRevision]);
    const next = [...(chosen.engravingPlacements ?? []).filter(({ id }) => !plan.replaced.includes(id)),
      ...plan.additions.map((mark) => replacesRecording ? { ...mark, id: crypto.randomUUID() } : mark)];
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
    resetPlacementFeedback();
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
    if (!canApplySignaturePlacement || !placementSurface || !markTool || !signatureCandidate) return "rejected";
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
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const direction = tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent, Math.sin(angle));
      const ray = new Ray(hole.center.clone().addScaledVector(direction, 1.6), direction.negate());
      const plan = planPlacement(placementSurface, placementSurface.cast(ray), stoneIntent, validated, false,
        configuration.placements, activeEngravings);
      if (plan.status === "blocked" && plan.reason === "PLACEMENT_LIMIT") {
        setPlacementBlock(plan.reason);
        return;
      }
      if (plan.status === "preview") {
        setSample({ ray });
        return;
      }
    }
    setPlacementBlock("NO_CLEAR_POINT");
  }
  const hasStoneEdit = gemstoneStep && Boolean(stoneEditor && (stoneCandidate || (inspected ? changedStone
    : setting !== initialSetting || !sameStoneSpecification(workingStone, newStone))));
  const canKeepSignaturePreference = Boolean(signature && signature.service !== "TEXT" && !signature.moving &&
    (!services?.includes(signature.service) || signature.service === "SOUNDWAVE" && configuration.soundwaveSourcePlan !== "after-deposit") &&
    (signature.service !== "SOUNDWAVE" || signature.timing === "later"));
  const signatureSurfaceStatus = engravingAreas.length ? "ready"
    : previewFailed || auditedFor === previewKey ? "unsupported" : loadedFor === previewKey ? "analyzing" : "model";
  const preferenceOnly = signatureSurfaceStatus === "unsupported" && canKeepSignaturePreference;
  const signatureBlocked = audioBusy || repositioningCamera || Boolean(protectedMark);
  const canApplySignaturePreference = !signatureBlocked && !activeSignature &&
    (preferenceOnly || signatureSurfaceStatus === "ready" && canKeepSignaturePreference);
  const canApplySignaturePlacement = !signatureBlocked && activeSignature && candidatePlan?.status === "preview";
  useLayoutEffect(() => {
    const gemstoneScope = `${entry.id}:gemstone`;
    const engravingScope = `${entry.id}:engraving`;
    if (!hasStoneEdit) onPendingEdit(undefined, gemstoneScope);
    if (!hasSignatureEdit) onPendingEdit(undefined, engravingScope);
    if (hasStoneEdit) {
      onPendingEdit({
        kind: "gemstone",
        apply: canConfirmStone ? confirmStonePosition : canApplyStoneEdit ? applyStoneChanges : savesStonePreference ? saveStonePreference : undefined,
        reason: stoneCandidate && (!activePlacement || repositioningCamera) ? "Return to placement to confirm your stone."
          : activePlacement && stonePlan?.status !== "preview" ? "Choose a valid position or cancel placement."
          : editPlan?.status === "blocked" ? placementMessages[editPlan.reason]
          : !canApplyStoneEdit && !savesStonePreference ? "Your stone choices haven’t been applied. Return to its options or discard the edit." : undefined,
        discard: closeStoneEditor,
      }, gemstoneScope);
    }
    if (hasSignatureEdit) {
      onPendingEdit({
        kind: "engraving",
        applyLabel: canApplySignaturePreference ? "Save service preference" : undefined,
        apply: canApplySignaturePlacement ? applySignaturePosition
          : canApplySignaturePreference ? saveSignaturePreference : undefined,
        reason: canApplySignaturePlacement || canApplySignaturePreference ? undefined
          : audioBusy ? "Your audio is still being processed."
          : protectedMark ? "This engraving is protected and cannot be changed here."
          : signatureSurfaceStatus === "unsupported" ? "This shape does not support the selected engraving placement."
          : repositioningCamera ? "Resume placement after adjusting the viewing angle."
          : signatureSurfaceStatus === "model" || signatureSurfaceStatus === "analyzing" ? "Wait for the ring and engraving areas to load."
          : candidatePlan?.status === "blocked" ? signatureMessages[candidatePlan.reason]
          : signaturePlacementError && signatureFeedback ? signatureFeedback
          : signature?.service === "TEXT" && !markTool ? "Enter valid engraving text and choose an available area."
          : "Choose a valid position on the ring before applying your engraving.",
        discard: () => { setPlacingSignature(false); setSignature(undefined); setSignatureStart(undefined); setSignatureCandidate(undefined);
          setRecording(undefined); setAudioBusy(false); setRepositioningCamera(false); resetPlacementFeedback(); },
      }, engravingScope);
    }
  });
  useLayoutEffect(() => () => {
    onPendingEdit(undefined, `${entry.id}:gemstone`);
    onPendingEdit(undefined, `${entry.id}:engraving`);
  }, [entry.id, onPendingEdit]);
  const onSizePending = useCallback((edit?: PendingSurfaceEdit) =>
    onPendingEdit(edit, `${entry.id}:size`), [entry.id, onPendingEdit]);

  const onSurfaceKeys = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || document.querySelector('[role="dialog"][data-state="open"]')) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest("textarea, input, select, [role=slider]")) &&
      !(signatureStep && event.key === "Escape")) return;
    if (event.key === "Escape" && (surfaceEditing || signatureStep && (signature || signatureManaging))) {
      event.preventDefault();
      if (activePlacement && repositioningCamera) {
        toggleStoneCamera(false);
      } else if (activeSignature && repositioningCamera) {
        setRepositioningCamera(false);
        resetPlacementFeedback();
      } else if (signature) exitSignature();
      else if (signatureManaging && !surfaceEditing) {
        setSignatureManaging(undefined);
        restoreSignatureFocus(signatureManaging);
      } else {
        returnToStoneOptions();
        focusGemstoneSettings();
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
  const configuring = mode === "configure" || mode === "review";
  const sizing = mode === "configure" && step === "size";
  const dossier = mode === "review" ? customDossierReadiness(configuration, previewReady) : undefined;
  const quoteIssue = !dossier?.locallyComplete ? undefined
    : unresolved ? "Review the gemstone positions on this shape before requesting a quote."
    : unresolvedMarks ? "Review the engraving positions on this shape before requesting a quote."
    : services?.includes("TEXT") && !activeEngravings.some(mark => mark.service === "TEXT" && originalEngravingText(configuration, mark.layoutRevision)?.trim())
      ? "Complete your text and placement in Personalization before requesting a quote."
    : services?.includes("SOUNDWAVE")
      ? "SoundWave requires an authorized recording and consent. Save your layout as a draft until uploads are available."
    : undefined;
  const panelTitle = shapePanel?.title ?? (gemstoneStep && gemMode === "configure" ? inspected ? "Edit your stone." : "Choose your stone."
    : gemstoneStep && gemMode === "place" ? moving ? "Move your stone." : "Position your stone."
    : gemstoneStep && gemMode === "manage" ? "Your gemstones."
    : mode === "review" ? "Your Design Dossier." : configuring ? stepTitles[currentStep]
    : mode === "compare" ? "Compare shapes." : "Your ring shape.");
  const panelEyebrow = configuring ? originalStudioSteps.find(({ id }) => id === currentStep)?.label : "Shape design";
  const shapeStudy = mode === "choose" && !shapePanel;
  const editorialSequence = shapeStudy || mode === "configure" && step === "material";
  const sequence = editorialSequence ? `${String(originalStudioSteps.findIndex(({ id }) => id === (shapeStudy ? "shape" : "material")) + 1).padStart(2, "0")} / ${String(originalStudioSteps.length).padStart(2, "0")}` : undefined;
  const signatureIssue = signaturePlacementError && signatureFeedback ? signatureFeedback
    : candidatePlan?.status === "blocked" ? signatureMessages[candidatePlan.reason]
      : activeSignature && signatureHover?.invalid ? signatureHover.message : undefined;
  const stoneGuidance = repositioningCamera ? "Rotate to inspect the setting."
    : stoneIssue ? placementMessages[stoneIssue]
      : stonePlan?.status === "preview" ? moving ? "Confirm this new position."
        : stonePlan.additions.length > 1 ? "Confirm to add this pair." : "Confirm to add this stone."
        : moving ? "Choose a new position for this stone." : "Select a spot on the ring.";
  const pointerIssue = !repositioningCamera && !stoneIssue && stonePlan?.status !== "preview" ? hoverBlock : undefined;
  const engravingGuidance = repositioningCamera ? "Rotate or zoom, then resume placement."
    : candidatePlan?.status === "preview" && !signatureIssue ? "Position selected. Apply when ready." : "Select a position on the ring.";
  const canConfirmStone = stonePlan?.status === "preview" && !repositioningCamera;
  const parkedStone = !activePlacement && Boolean(stoneCandidate);
  const canApplyStoneEdit = !parkedStone && editPlan?.status === "preview";
  const showFlushActions = unsupportedFlush || flushLocationBlocked;
  const savesStonePreference = Boolean(stoneEditor && canKeepStonePreference && !showFlushActions && !canConfirmStone && !repositioningCamera);
  const canUndoGemstone = !stoneEditor && history.at(-1)?.kind === "stone";
  const flushActions = showFlushActions && <div className={styles.gemActions}>
    <Button type="button" size="customer" variant="customer-secondary" onClick={switchToProng}>Switch to Prong</Button>
    <Button type="button" size="customer" variant="customer-secondary" onClick={saveStonePreference}>Keep Flush as a preference</Button>
  </div>;
  const stoneActionLabel = savesStonePreference ? "Save gemstone preference" : activePlacement ? "Confirm placement"
    : parkedStone ? inspected ? "Resume move" : "Resume placement"
    : canApplyStoneEdit ? "Apply stone changes" : inspected ? inspected.pairedWith ? "Move pair" : "Move stone" : "Place on ring";
  const stoneActionDisabled = !savesStonePreference && (activePlacement ? !canConfirmStone
    : !canApplyStoneEdit && (!canPlace || (!inspected && atStoneLimit) || Boolean(inspected?.pairedWith && !pairsAvailable)));
  const stoneActionNote = activePlacement
    ? repositioningCamera ? "Switch back to placement to choose a position." : undefined
    : stoneActionDisabled && atStoneLimit && !inspected ? placementMessages.PLACEMENT_LIMIT
      : stoneActionDisabled && inspected?.pairedWith && !pairsAvailable ? "This shape cannot reposition the pair."
        : stoneActionDisabled && !canPlace ? "Placement is unavailable for this shape or setting."
          : undefined;
  const signatureActionDisabled = activeSignature ? !canApplySignaturePlacement : !placementSurface || !markTool || signatureBlocked;
  const signatureActionNote = signatureActionDisabled && signatureSurfaceStatus === "ready" && !protectedMark
    ? repositioningCamera ? "Resume placement to apply your engraving."
      : audioBusy ? "Wait for the audio preview to finish processing."
        : signatureIssue || (activeSignature ? "Choose a valid position before applying the engraving."
          : signature?.service === "TEXT" && !markTool ? "Enter valid text and choose an available area first."
            : "Choose an available engraving area first.") : undefined;
  if (!modelUrl) return <p role="status">Shape preview unavailable.</p>;
  return <RingWorkbenchLayout className={styles.bench} data-pavilion-stage data-shape-capability={capability} data-design-step={currentStep}
    data-concierge-block={activePlacement || activeSignature || undefined}
    data-preparing-preview={preparing || undefined} aria-hidden={preparing || undefined} inert={preparing || undefined}
    aria-label="Original design workbench">
    <RingStage data-studio-preview-grid="" data-studio-reserve-rail={Boolean(fittingSource) || undefined}>
      {stageActions && <div data-studio-preview-meta=""><div className={styles.shapeActionsRow}>{stageActions}</div></div>}
      {canTryOn && <div data-studio-preview-rail="">
        <PreviewModeSwitcher vertical value={visiblePhoto ?? "3d"} onSelect={chooseView}
          available={(view) => view === "hand" || hasPortrait} onWarm={warmFittingPlate} />
      </div>}
      <div ref={stageRef} className={styles.stage} data-studio-preview-canvas="" data-private-atelier-canvas data-shape-reveal={reveal && previewReady && !preparing || undefined}
        data-fitting={visiblePhoto || undefined}>
        <div className={cn("absolute inset-0 focus-visible:outline-offset-[-4px]",
          visiblePhoto && "invisible",
          previewReady && (surfaceEditing && !repositioningCamera ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"))} data-live-ring="" data-active={!visiblePhoto} inert={Boolean(visiblePhoto)}
          role="group" aria-label={surfaceEditing && !repositioningCamera ? "Choose a position on the ring" : "Ring preview. Use arrow keys to rotate."}
          aria-describedby={activePlacement ? placementInstructionId : undefined}
          tabIndex={previewReady && !visiblePhoto && (!surfaceEditing || repositioningCamera) ? 0 : undefined}
          onKeyDown={(event) => {
            const action = keyboardOrbit[event.key as keyof typeof keyboardOrbit];
            if (!action || surfaceEditing && !repositioningCamera) return;
            event.preventDefault();
            setCommand({ action });
          }}>
          <RingCanvasErrorBoundary resetKey={previewKey} onError={() => setFailedFor(previewKey)} fallback={<p className="grid h-full place-items-center">This shape could not be displayed.</p>}>
            <StudioRingCanvas modelUrl={modelUrl} metalColor={displayMetal} previewRoughness={previewRoughness} command={command} preserveView lockOrbit={surfaceEditing && !repositioningCamera}
              onInteraction={leaveCameraPreset} displayMode={renderMode} lightPreset={lensLight === "studio" ? undefined : lensLight}
              autoRotate={orbit && !keepsakeOpen && canOrbit && !photoMode && mode !== "compare"} onReady={onReady} onUnavailable={() => setFailedFor(previewKey)} pageScroll atelierLighting="pavilion"
              renderSurfaceLayer={(model) => <CustomGemstoneLayer key={entry.id} model={model} intent={{
                revision, stone: workingStone, setting, moving, snap, symmetric: !moving && pairsAvailable && symmetry,
              }} bodyNodes={fixture ? bodyNodes : undefined} generatedPreview={isGenerated} sampleFlush={Boolean(fixture)} referenceDiameterMm={referenceDiameterMm}
                estimatedMm={estimatedMm} enabled={!repositioningCamera && (activePlacement && canPlace || activeSignature && Boolean(markTool))} metalColor={displayMetal} sample={sample}
                showDetails={!renderMode} showPlacementIssue
                placements={validated} placementCandidate={stonePlan?.status === "preview" ? stonePlan : undefined}
                placementRecords={configuration.placements} engravingPlacements={activeEngravings}
                renderSurface={placementSurface} visibleEngravings={visibleMarks} engravingTool={activeSignature ? markTool : undefined}
                dragPlacement={photoMode || surfaceEditing ? undefined : gemMode === "configure" && gemstoneStep && inspected && canPlace && (!inspected.pairedWith || pairsAvailable)
                  ? { id: inspected.id } : undefined}
                engravingText={(layout) => signature?.layout === layout ? signature.text : originalEngravingText(configuration, layout)}
                engravingRecording={(layout) => (signature?.layout === layout ? recording : localRecordings[layout])?.envelope}
                engravingCandidate={candidatePlan?.status === "preview" ? candidatePlan.additions[0] : undefined}
                findVisibleEngraving={findVisibleEngraving}
                selectedEngravingId={signature?.moving} onEngravingCommit={selectSignaturePosition}
                onEngravingSelect={signatureStep && !visiblePhoto && !surfaceEditing ? (markId) => {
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
                selectedId={selectedStone} onSelect={gemstoneStep && !visiblePhoto && !surfaceEditing ? inspectStone : undefined}
                onHover={(plan) => {
                  if (activePlacement && !repositioningCamera)
                    setHoverBlock(plan?.status === "blocked" && plan.reason !== "RAY_MISS" ? plan.reason : undefined);
                }}
                onSurface={publishSurface} onCommit={selectStonePosition} />} />
          </RingCanvasErrorBoundary>
          {!previewReady && !previewFailed && !preparing && <ModelPreviewSkeleton />}
        </div>
        {calibration && <div className={styles.fittingLayer}>
          <OnHandStage key={entry.id} name={name} calibration={calibration} mode={photoMode} source={fittingSource} fullscreen={false}
            fitNote="Fit reference only"
            onDisplayed={onFittingDisplayed} studioToolbar={photoToolbar} studioStatus={photoStatus} />
        </div>}
        {activePlacement && <div className={styles.placementDock}>
          <p className={styles.placementFeedback} aria-hidden="true" data-placement-error={!repositioningCamera && Boolean(pointerIssue || stoneIssue) || undefined}>
            {pointerIssue ? placementMessages[pointerIssue] : stoneGuidance}
          </p>
          <span id={placementInstructionId} role="status" className="sr-only">{stoneGuidance}</span>
        </div>}
        {activeSignature && <div className={styles.placementDock} role="group" aria-label="Engraving placement controls">
          <p className={styles.placementFeedback} role="status">{engravingGuidance}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button type="button" variant="customer-secondary" size="customer" onClick={() => {
              resetPlacementFeedback();
              setRepositioningCamera(!repositioningCamera);
            }}>{repositioningCamera ? "Resume placement" : "Adjust viewing angle"}</Button>
          </div>
        </div>}
      </div>
      <StudioPreviewToolbar photo={Boolean(visiblePhoto)} photoToolbar={setPhotoToolbar} photoStatus={setPhotoStatus} ready={previewReady && (!surfaceEditing || repositioningCamera)}
        orbiting={orbit && canOrbit} orbitDisabled={mode === "compare" || !canOrbit}
        modeControl={activePlacement && <PlacementModeSwitcher rotating={repositioningCamera} moving={Boolean(moving)} onChange={toggleStoneCamera} />}
        onZoom={(action) => {
          if (action === "reset") { setLensCamera("perspective"); setFreeCamera(false); setOrbit(false); }
          setCommand({ action });
        }} onOrbit={() => { if (!orbit) setFreeCamera(true); setOrbit(!orbit); }}
        controls={<OriginalPreviewSettings ready={previewReady && !lensSuspended} appearance={lensAppearance} light={lensLight}
          camera={freeCamera ? undefined : lensCamera} setAppearance={setLensAppearance} setLight={setLensLight} setCamera={(action) => {
            setOrbit(false); setLensCamera(action); setFreeCamera(false); setCommand({ action });
          }} onReset={() => {
            setLensAppearance("design"); setLensLight("studio"); setLensCamera("perspective"); setFreeCamera(false);
            setOrbit(false); setCommand({ action: "reset" });
          }} />}>
        {activePlacement && settingsOffscreen && <Button type="button" variant="customer-secondary" size="customer" className="md:hidden"
          onClick={() => focusGemstoneSettings(true)}>Back to settings</Button>}
        {!photoMode && lensLook !== "design" && <small className={styles.fitStatus}>Preview appearance only</small>}
      </StudioPreviewToolbar>
      {failedFor === previewKey && <p data-studio-preview-status="" role="status" className={styles.fitStatus}>The 3D preview is unavailable on this device.</p>}
    </RingStage>
    <SettingPanel ref={panelRef} className={styles.toolPanel} aria-labelledby="atelier-step-heading" data-atelier-panel
      data-gem-panel={gemstoneStep ? gemMode : undefined}
      data-shape-result={mode === "choose" || mode === "compare" || undefined}
      data-studio-overlay={configuring || undefined}
      contentFit={shapeStudy || mode === "configure" && (step === "material" || step === "size" || gemstoneStep && gemMode === "overview")}>
      <header className={styles.panelHeading}>
        <StudioPanelHeading compact accentLastWord id="atelier-step-heading" eyebrow={gemstoneStep ? undefined : panelEyebrow} sequence={sequence}>{panelTitle}</StudioPanelHeading>
        {gemstoneStep && stoneEditor && <OperationalDialog atelierMotion size="selection" title="Stone guide" description=""
          trigger={<button type="button" className={styles.stoneGuide}>Stone guide</button>}>
          <dl className={styles.stoneGuideRows}>
            <div><dt>Cut</dt><dd>Round and oval cuts have curved edges. A square cut has four straight sides.</dd></div>
            <div><dt>Setting</dt><dd>Prongs lift the stone above the band. A flush setting sits close to the metal. A rim surrounds the edge.</dd></div>
            <div><dt>Size</dt><dd>Measure the diameter for round stones, the short axis for ovals or one side for squares. A percentage changes only the visual scale.</dd></div>
          </dl>
        </OperationalDialog>}
        {configuring && step === "material" && studyBrief}
        {workspaceError && <p role="alert" data-studio-feedback="error" className="mt-2">{workspaceError}</p>}
      </header>
      <div ref={panelBodyRef} className={styles.panelBody} data-atelier-panel-body data-lenis-prevent
        role="region" aria-labelledby="atelier-step-heading" tabIndex={0}>
      <div ref={panelContentRef}>
      {mode === "configure" && <>
        <section aria-label={originalStudioSteps[stepIndex].label} className={styles.toolBody}>
          {step === "material" && <>
            <ArtisanMaterialLibrary material={configuration.catalogMaterial?.materialCode ?? configuration.materialSample} trying={previewAppearance}
              onReturn={() => setAppearance(undefined)} needsReview={!configuration.catalogMaterial || Boolean(configuration.materialCompatibility)}
              onMaterial={(id) => {
                if (configuration.catalogMaterial) setAppearance(id === configuration.catalogMaterial.materialCode ? undefined : { revisionId: entry.id, sample: id });
                else update((current) => ({ ...current, metal: artisanMaterialLook(id)?.[0], materialSample: id, materialCompatibility: "pending" }));
              }} />
            {intentions?.Material && <details className={styles.placementSettings}><summary>From your design brief</summary><p>{intentions.Material}</p></details>}
          </>}
          {gemstoneStep && <div className={styles.gemScene} data-gem-mode={gemMode}>
            {!usable && <p role="status" className={styles.note}>{!surfaceUnavailable
              ? "Checking where stones can be placed…" : previewFailed ? "The ring preview could not load."
                : "This shape cannot show gemstone placement. You can save your gemstone choices for jeweler review."}</p>}
            {gemMode === "overview" && <>
              {intentions?.Gemstones && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Gemstones}</p></div>}
              <div className={styles.gemDirections}>
                <button type="button" aria-pressed={configuration.gemstoneChoice === "none"} onClick={selectPlainBand}>
                  <span className={styles.gemDirectionIcon}><Circle size={24} aria-hidden /></span>
                  <strong>Plain band</strong>
                  <span>Keep the metal uninterrupted.</span>
                  {configuration.gemstoneChoice === "none" && <Check className={styles.gemDirectionCheck} size={17} aria-hidden />}
                </button>
                <button type="button" onClick={openGemstones}>
                  <span className={styles.gemDirectionIcon}><Gem size={24} aria-hidden /></span>
                  <strong>Add a gemstone</strong>
                  <span>Choose a cut, setting and size.</span>
                </button>
              </div>
            </>}
            {gemMode === "configure" && <>
              {inspected && <p className={styles.note}>Editing {inspected.stone.label}{inspected.pairedWith ? " pair" : ""}</p>}
              <ArtisanGemSpecification stone={workingStone} setting={setting} scale={stoneScale}
                settingNote={unsupportedFlush ? "This shape does not support a Flush preview." : flushLocationBlocked ? "The current position cannot show this Flush setting." : undefined}
                settingActions={flushActions}
                onGem={(id) => {
                  if (workingStone.provenance.kind === "fixture" && workingStone.provenance.id === id) return;
                  updateStoneEditor({ stone: artisanGem(id, workingStone) });
                }}
                onStone={(stone) => updateStoneEditor({ stone })} onSetting={(setting) => updateStoneEditor({ setting })} />
              {editPlan?.status === "blocked" && !flushLocationBlocked && <p role="status" className={styles.errorText}>{placementMessages[editPlan.reason]}</p>}
              {savesStonePreference && usable && <p className={styles.note}>Save these choices for jeweler review.</p>}
              {inspected && canApplyStoneEdit && <button type="button" className={cn(styles.link, "justify-self-start")}
                onClick={() => enterPlacement()}>{inspected.pairedWith ? "Move pair instead" : "Move stone instead"}</button>}
            </>}
            {gemMode === "place" && <>
              <div className={styles.stoneTicket}>
                <StoneSummary stone={workingStone} setting={setting} />
                <button type="button" className={styles.link} onClick={returnToStoneOptions}>Edit options</button>
              </div>
              {showFlushActions && !repositioningCamera && flushActions}
              <details className={styles.placementSettings}>
                <summary>Placement options{symmetry && pairsAvailable && !moving ? " · Symmetric pair" : ""}</summary>
                <label className="flex min-h-11 items-center gap-2"><Checkbox appearance="atelier" aria-label="Snap to surface" disabled={repositioningCamera} checked={snap} onCheckedChange={(checked) => {
                  resetPlacementFeedback();
                  setStoneCandidate(undefined);
                  setSnap(checked === true);
                }} /> Snap to surface</label>
                {pairsAvailable && !moving && <label className="flex min-h-11 items-center gap-2"><Checkbox appearance="atelier" aria-label="Symmetric pair" disabled={repositioningCamera || !pairWithinLimit} checked={symmetry} onCheckedChange={(checked) => {
                  resetPlacementFeedback();
                  setStoneCandidate(undefined);
                  setSymmetry(checked === true);
                }} /> Symmetric pair</label>}
              </details>
              {canAutoPlaceStone && <button type="button" className={cn(styles.link, "justify-self-start")} disabled={repositioningCamera}
                onClick={placeFromKeyboard}>{fixture ? "Preview on crown" : "Preview on outer band"}</button>}
            </>}
            {gemMode === "manage" && <>
              <div className={styles.gemListHeading}>
                <span>{configuration.placements.length} placed</span>
              </div>
              <ul ref={gemListRef} className={styles.gemRecords}>{stonePlacementGroups(configuration.placements, validated).map(({ stone: item, pair, needsReview }) => {
                const matchingPair = Boolean(pair && sameStoneSpecification(pair.stone, item.stone) && pair.setting === item.setting);
                const canReposition = canPlaceStone(item.stone, item.setting) && (!pair || pairsAvailable);
                return <li key={item.id} className={styles.gemRecord} data-gem-record={item.id}>
                  <div className={styles.gemRecordIntro}>
                    <div className={styles.gemPair}>
                      <StoneSummary stone={item.stone} setting={item.setting} pair={matchingPair} />
                      {pair && !matchingPair && <StoneSummary stone={pair.stone} setting={pair.setting} />}
                      {needsReview && (auditedFor === previewKey || failedFor === previewKey) &&
                        <small className={styles.errorText}>Placement needs review</small>}
                    </div>
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="customer-icon" size="customer-icon" aria-label={`More options for ${item.stone.label}`}><Ellipsis size={17} aria-hidden /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="motion-reduce:animate-none" onCloseAutoFocus={(event) => {
                        if (gemListRef.current?.querySelector(`[data-gem-record="${item.id}"]`)) return;
                        event.preventDefault();
                        focusGemstoneSettings();
                      }}>
                        <DropdownMenuItem variant="destructive" onSelect={() => removeStone(item.id)}>{pair ? "Remove pair" : "Remove stone"}</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className={styles.gemActions}>
                    <Button type="button" size="customer" variant="customer-secondary" onClick={() => inspectStone(item.id)}>Edit stone</Button>
                    {canReposition && <Button type="button" size="customer" variant="customer-secondary"
                      onClick={() => enterPlacement(savedStoneEditor(item.id))}>Reposition</Button>}
                  </div>
                </li>;
              })}</ul>
              <div className={styles.gemActions}>
                <Button type="button" size="customer" variant="customer-secondary" disabled={atStoneLimit} onClick={openGemstones}>
                  <Plus size={16} aria-hidden /> Add a gemstone
                </Button>
                {configuration.placements.length > 1 && <Button type="button" size="customer" variant="sculptural-utility"
                  onClick={() => setRemoveConfirmation("all")}>Remove all gemstones</Button>}
              </div>
              {atStoneLimit && <p className={styles.note}>{placementMessages.PLACEMENT_LIMIT}</p>}
            </>}
            {!stoneEditor && configuration.gemstonePreference && <div className={styles.intent}>
              <p>{configuration.gemstonePreference.stone.label} · {configuration.gemstonePreference.stone.cut} · {artisanSettingLabels[configuration.gemstonePreference.setting]} · {stoneSizeLabel(configuration.gemstonePreference.stone)}</p>
              <p role="status" className={styles.note}>Preference saved for jeweler review · Placement pending</p>
            </div>}
            <div className={cn(styles.gemNotice, !notice && !canUndoGemstone && "sr-only")}>
              <p role={notice?.error ? "alert" : "status"} data-studio-feedback={notice ? notice.error ? "error" : "success" : undefined}
                className={notice ? undefined : "sr-only"}>{notice?.message}</p>
              {canUndoGemstone && <Button type="button" size="customer" variant="sculptural-utility"
                onClick={undoStoneChange} aria-label="Undo gemstone change">Undo</Button>}
            </div>
            <StandardConfirmation atelierMotion open={Boolean(removeConfirmation)} onOpenChange={(open) => { if (!open) setRemoveConfirmation(undefined); }}
              title={removeConfirmation === "all" ? "Remove all gemstones?" : removeConfirmation === "pair" ? "Remove this pair?" : "Remove this stone?"}
              description="You can undo this change from the gemstone panel."
              destructive cancelLabel="Cancel" confirmLabel={removeConfirmation === "all" ? "Remove all gemstones" : removeConfirmation === "pair" ? "Remove pair" : "Remove stone"}
              failureMessage="Your gemstones couldn’t be removed. Try again."
              onCloseAutoFocus={(event) => {
                if (configuration.placements.length) return;
                event.preventDefault();
                focusGemstoneSettings();
              }}
              onConfirm={() => {
                if (!removeConfirmation || saveStones([], "none") === "rejected") return false;
                closeStoneEditor();
                setNotice({ message: removeConfirmation === "all" ? "Gemstones removed." : removeConfirmation === "pair" ? "Stone pair removed." : "Stone removed." });
                return true;
              }} />
          </div>}
          {sizing && <OriginalRingSize key={entry.id} id={sizeFormId} value={size} preference={intentions?.["Ring size"]}
            onPendingEdit={onSizePending} onChoose={(value) => update((current) => ({ ...current, size: value }))} onContinue={() => chooseStep("package")} />}
          {signatureStep && <>
            {!signature && intentions?.Engraving && <div className={styles.intent}><p>Mentioned in your idea · {intentions.Engraving}</p></div>}
            <OriginalSignatureAtelier presentation={personalization} editor={signature} protectedMark={protectedMark} legacyWaveform={legacyWaveform}
              managing={signatureManaging} setManaging={setSignatureManaging} surfaceStatus={signatureSurfaceStatus}
              placementIssue={repositioningCamera || signatureSurfaceStatus !== "ready" ? undefined : signatureIssue}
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
                if (outcome === "rejected") reportRejectedSignature();
                else resetPlacementFeedback();
                return outcome;
              }} onEditor={(edit) => {
                resetPlacementFeedback();
                if (edit.side !== signature?.side) {
                  setSignatureCandidate(undefined);
                  if (activeSignature) setCommand({ action: edit.side === "outer" ? "perspective" : edit.side === "inner" ? "front" : "side" });
                }
                setSignature(edit);
              }}
              onRemoveService={removeSignatureService} onRemoveMark={removeSignatureMark}
              onSaveAudioTiming={signature?.service === "SOUNDWAVE" && signature.timing === "later" && canKeepSignaturePreference &&
                signatureSurfaceStatus === "ready" && canApplySignaturePreference ? saveSignaturePreference : undefined} />
            {activeSignature && !repositioningCamera && <details className={styles.placementSettings}>
              <summary>Placement tools</summary>
              <Button type="button" variant="customer-secondary" size="customer" disabled={!markTool}
                onClick={placeSignatureFromKeyboard}>Find a clear spot</Button>
              {activeEngravings.some(({ id, side }) => id !== signature?.moving && side === signature?.side) &&
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <Checkbox appearance="atelier" aria-label="Align with nearby marks" checked={snap} onCheckedChange={(checked) => {
                    resetPlacementFeedback();
                    setSnap(checked === true);
                  }} /> Align with nearby marks
                </label>}
            </details>}
            {signatureFeedback && (!signatureIssue || signatureSurfaceStatus !== "ready") &&
              <p role="status" className={signaturePlacementError || candidatePlan?.status === "blocked" ? styles.errorText : styles.note}>
                {signatureFeedback}
              </p>}
            {!signature && history.at(-1)?.kind === "engraving" &&
              <button type="button" className={cn(styles.link, "justify-self-start")} onClick={undoStoneChange}>Undo engraving change</button>}
            {supportsDigitalSignature(services ?? []) && <DigitalMemoryBenefit previewOnly noExtraCost
              selected={Boolean(configuration.memoryPreview)} onChange={(memoryPreview) => {
                if (update((current) => ({ ...current, memoryPreview }), configuration) === "rejected") reportRejectedSignature();
              }}
              after={keepsake && <StudioKeepsake context={keepsake} selected={Boolean(configuration.memoryPreview)} previewOnly
                onOpenChange={setKeepsakeOpen} services={(services ?? []).filter(isDigitalSignatureService).flatMap<KeepsakeEngraving>((service) => {
                const marks = activeEngravings.filter((mark) => mark.service === service);
                return marks.length ? marks.map((mark) => ({ id: mark.id, service, caption: signatureSides[mark.side] }))
                  : [{ id: service, service }];
              })} />}>
              <div className={benefitPreviewGrid}><StudioBenefitPreview kind="memory" /><StudioBenefitPreview kind="ar" /></div>
            </DigitalMemoryBenefit>}
          </>}
          {unresolved > 0 && <p role="status">{unresolved} saved {unresolved === 1 ? "gemstone needs" : "gemstones need"} placement review.</p>}
        </section>
      </>}
      {mode === "review" && <section aria-label={`Design summary for ${name}`} className={styles.toolBody}>
        <FolioPaper compact studioReview>
        <header data-studio-bill-header="">
          <span data-studio-bill-caption="">MEMORA · Design summary</span>
          <h3>{name.normalize("NFC")}</h3>
          <p>{dossier?.locallyComplete ? "Concept ready for your review" : "Concept draft"} · Jeweler assessment required before quotation.</p>
        </header>
        <SpecLedger>
          <SummaryChoice label="Shape" onEdit={() => chooseStep("shape")}>Selected shape</SummaryChoice>
          <SummaryChoice label="Material" onEdit={() => chooseStep("material")}>
            {materialName(configuration) ?? (intentions?.Material ? `${intentions.Material} · Preference` : "Open decision")}
            {configuration.materialCompatibility && " · Needs compatibility review"}
            {(configuration.finishPreference || configuration.catalogMaterial?.finishId) &&
              <small className="block">{artisanCapabilities.finishes.find(({ id }) => id === configuration.finishPreference)?.label ??
                "Catalog finish · Needs verification"}</small>}
          </SummaryChoice>
          <SummaryChoice label="Gemstones" onEdit={() => chooseStep("gemstone")}>
            {configuration.placements.length ? <ul className="grid gap-1">{summarizeStones(configuration.placements, validated).map(({ label, quantity, needsReview }) =>
              <li key={label}>{quantity} × {label}{needsReview > 0 && ` · ${needsReview} need placement review`}</li>)}</ul>
              : configuration.gemstoneChoice === "none" ? "No gemstones" : intentions?.Gemstones ? `${intentions.Gemstones} · Preference` : "No gemstones added"}
            {configuration.gemstonePreference ? <small className="block">
              Preference for review · {configuration.gemstonePreference.stone.label} · {configuration.gemstonePreference.stone.cut}
              {" · "}{stoneSizeLabel(configuration.gemstonePreference.stone)} · {artisanSettingLabels[configuration.gemstonePreference.setting]}
            </small> : configuration.settingPreference === "flush" && <small className="block">Flush preference · Needs verification</small>}
          </SummaryChoice>
          <SummaryChoice label="Ring size" onEdit={() => chooseStep("size")}>
            {size ? `${size} · ${memoraSizeOptions.includes(size) ? "MEMORA chart" : "Needs size review"}`
              : intentions?.["Ring size"] ? `${intentions["Ring size"]} · Preference` : "Open decision"}
          </SummaryChoice>
          <SummaryChoice label="Personalization" onEdit={() => chooseStep("package")}>
            {services?.length ? <ul className="grid gap-3">{personalization.services.filter(({ selected }) => selected).map(({ service, name, layouts, source, needsReview }) =>
              <li key={service}>{name}
                  <small className="block">{[source, layouts.length ? `${layouts.length} ${layouts.length === 1 ? "layout" : "layouts"}` : service === "TEXT" ? "Setup needed" : "Layout open",
                  needsReview && "Placement needs review"].filter(Boolean).join(" · ")}</small>
                {!!layouts.length && <details className={styles.reviewDetails}>
                  <summary>Layout details</summary>
                  <ul className="grid gap-1">{layouts.map(({ mark, protected: locked }) => <li key={mark.id}>
                  <small className="block">{signatureSides[mark.side]} · {mark.requestedWidthMm
                    ? `${mark.requestedWidthMm.toFixed(1)} mm requested` : `${(mark.dimensions.width * 100).toFixed(1)}% visual width`}
                    {" · "}{locked ? "Protected layout" : mark.artwork.ref === localWaveformArtwork
                      ? localRecordings[mark.layoutRevision] ? "Local waveform preview" : "Audio preview unavailable"
                      : mark.service === "TEXT" ? "Lettering preview" : "Sample"}
                  </small>
                  {mark.service === "TEXT" && mark.artwork.kind === "sample" && <small className="block whitespace-pre-line wrap-anywhere">
                    {demoFonts[mark.fontId === "sans" ? "sans" : "serif"]} · {originalEngravingText(configuration, mark.layoutRevision)}
                  </small>}
                  </li>)}</ul>
                </details>}
              </li>)}</ul> : "No engraving selected"}
          </SummaryChoice>
          {supportsDigitalSignature(services ?? []) && <SummaryChoice label="Digital Memory & WebAR" onEdit={() => chooseStep("package")}>
            {configuration.memoryPreview ? <StudioKeepsakeReviewState context={keepsake} /> : "Not selected"}
          </SummaryChoice>}
        </SpecLedger>
        </FolioPaper>
        {unresolved > 0 && <p role="status">{unresolved} existing {unresolved === 1 ? "placement needs" : "placements need"} review before manufacture.</p>}
        {(validated.length > 0 || intentions?.["Areas of interest"]) && <details className={styles.reviewDetails}>
          <summary>Placement notes</summary>
          {validated.length > 0 && <p>{stoneScale === "verified" ? "Calibrated preview" : stoneScale === "estimated"
            ? "Estimated preview scale" : "Visual dimensions only"}. Your jeweler verifies fit and settings.</p>}
          {intentions?.["Areas of interest"] && <p>{intentions["Areas of interest"]}</p>}
        </details>}
        {dossier && !dossier.locallyComplete && <section aria-label="Quotation readiness" className={styles.intent}>
          <h3>Before quotation</h3>
          {dossier.missing.includes("shape") && <button type="button" className={styles.link} onClick={() => onStep("shape")}>Open your selected shape</button>}
          {dossier.missing.includes("material") && <button type="button" className={styles.link} onClick={() => chooseStep("material")}>Choose a metal</button>}
          {dossier.missing.includes("size") && <button type="button" className={styles.link} onClick={() => chooseStep("size")}>Choose a listed ring size</button>}
        </section>}
      </section>}
      {(mode === "choose" || mode === "compare") && (shapePanel ? <>
        {studyBrief}
        {shapePanel.content}
      </> : <section className={shapeStudy ? styles.shapeStudy : styles.toolBody}>
        {shapeStudy && <>
          <p>{visiblePhoto ? "Use zoom to inspect the fit. This view doesn’t determine your ring size."
            : canTryOn ? "Rotate the ring or see how it looks when worn." : "Rotate the ring to check its shape from every angle."}</p>
          <div className={styles.studyHeading}><h3>Shape details</h3>{studyBrief}</div>
          <SpecLedger>
            {entry.prompt.trim() && <SummaryChoice label="Description"><span className={styles.direction}>{studyDescription(entry.prompt)}</span></SummaryChoice>}
            <SummaryChoice label="Preview">{fixture ? "Sample 3D ring" : "Generated 3D concept"}</SummaryChoice>
            {generationsLeft !== undefined && <SummaryChoice label="Refinements">
              {generationsLeft} {generationsLeft === 1 ? "generation" : "generations"} left
            </SummaryChoice>}
          </SpecLedger>
        </>}
        {mode === "compare" && studyBrief}
        {revisions}
      </section>)}
      </div>
      </div>
      <footer className={styles.settingsFooter} data-studio-panel-footer="">
      {footer && <div className={styles.panelFooter}>{footer(previewReady)}</div>}
      {signatureStep && signature ? <StudioActionRow>
        {signatureActionNote && !preferenceOnly && <p id={actionNoteId} data-studio-feedback={signatureIssue ? "error" : "info"}
          className="basis-full">{signatureActionNote}</p>}
        <StudioActionButton intent="secondary"
          onClick={() => { if (!activeSignature && hasSignatureEdit) guardSurfaceChange(exitSignature); else exitSignature(); }}>
          {activeSignature ? editedMark ? "Cancel move" : "Cancel placement" : hasSignatureEdit ? "Cancel edits" : "Close editor"}
        </StudioActionButton>
        {preferenceOnly ? <StudioActionButton disabled={!canApplySignaturePreference} onClick={saveSignaturePreference}>Save service preference</StudioActionButton>
          : signature && !protectedMark && signatureSurfaceStatus === "ready" && <StudioActionButton
          disabled={signatureActionDisabled} aria-describedby={signatureActionNote ? actionNoteId : undefined}
          onClick={activeSignature ? applySignaturePosition : enterSignature}>{activeSignature
            ? signature.service === "SOUNDWAVE" && signature.timing === "now" ? "Confirm waveform layout" : "Apply engraving"
            : "Position on ring"}</StudioActionButton>}
      </StudioActionRow> : gemstoneStep && stoneEditor ?
        <StudioActionRow>
          {stoneActionNote && <p id={actionNoteId} data-studio-feedback={stoneActionDisabled ? stoneIssue ? "error" : "info" : undefined}
            className={cn("basis-full", !stoneActionDisabled && styles.note)}>{stoneActionNote}</p>}
          <StudioActionButton intent="secondary" back={!activePlacement && !hasStoneEdit}
            onClick={() => { if (hasStoneEdit) guardSurfaceChange(closeStoneEditor); else closeStoneEditor(); }}>{activePlacement ? moving ? "Cancel move" : "Cancel placement"
              : hasStoneEdit ? "Cancel edits" : configuration.placements.length ? "Back to stones" : "Back"}</StudioActionButton>
          <StudioActionButton
            disabled={stoneActionDisabled} aria-describedby={stoneActionNote ? actionNoteId : undefined}
            onClick={() => {
              if (savesStonePreference) saveStonePreference();
              else if (activePlacement) confirmStonePosition();
              else if (canApplyStoneEdit) applyStoneChanges();
              else enterPlacement(stoneEditor, parkedStone);
            }}>{stoneActionLabel}<span className={styles.stoneArrow}><ArrowRight size={16} aria-hidden /></span></StudioActionButton>
        </StudioActionRow> : configuring && <StudioActionRow>
        {mode === "review" ? dossier?.locallyComplete ? <StudioQuoteActions
            request={quoteIssue ? { available: false, reason: quoteIssue } : quoteRequest}
            onSave={onSaveReview} onEdit={() => chooseStep(unresolved ? "gemstone" : quoteIssue ? "package" : "material")} />
          : <>
            <StudioActionButton intent="secondary" disabled={!onSaveReview} onClick={onSaveReview}>Save draft</StudioActionButton>
            <StudioActionButton onClick={() =>
              chooseStep(dossier?.missing[0] ?? previousStep.id)}>Continue editing</StudioActionButton>
          </> : <>
          <StudioActionButton intent="secondary" back onClick={() => chooseStep(previousStep.id)}>
            {previousStep.label}
          </StudioActionButton>
          <StudioActionButton type={sizing ? "submit" : "button"} form={sizing ? sizeFormId : undefined} disabled={activeSignature}
            onClick={sizing ? undefined : (event) => {
              event.preventDefault();
              chooseStep(originalStudioSteps[stepIndex + 1].id);
            }}>
            {nextLabels[currentStep]}
          </StudioActionButton>
        </>}
      </StudioActionRow>}
      </footer>
    </SettingPanel>
  </RingWorkbenchLayout>;
}
