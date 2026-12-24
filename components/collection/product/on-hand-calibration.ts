import type { FittedRingProjection } from "@/components/3d/ring-thumbnail-image";
import type { storefrontTemplateCodeSchema } from "@/lib/catalog/public-catalog";
import type { DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import type { GeometryFixture } from "@/lib/design-geometry/fixture-models";

export type PhotoPlate = {
  source: string; skinMask: string; studioMatte: string; width: number; height: number;
};

const onHandPhoto = {
  source: "/image/on-hand/hand-master.webp",
  skinMask: "/image/on-hand/hand-skin-regions.png",
  studioMatte: "/image/on-hand/hand-studio-matte.png",
  width: 1536,
  height: 1024,
};

export type PortraitModel = "female" | "male";
export type FittedPhotoView = "hand" | PortraitModel;
const portraitPlacement = {
  female: { center: [989, 717], angle: 41, width: 64, viewpoint: [0.016, 1, 0.1] },
  male: { center: [1005, 739], angle: 33, width: 58, viewpoint: [-0.018, 1, 0.12] },
} satisfies Record<PortraitModel, { center: readonly [number, number]; angle: number; width: number;
  viewpoint: FittedRingProjection["viewpoint"] }>;

export function photoPlate(view: FittedPhotoView): PhotoPlate {
  if (view === "hand") return onHandPhoto;
  return { width: 1536, height: 1024, source: `/image/on-model/${view}-master.webp`,
    skinMask: `/image/on-model/${view}-skin-regions.png`, studioMatte: `/image/on-model/${view}-studio-matte.png` };
}

// Landmarks on the proximal phalanx of the photographed ring finger, in master-image pixels.
const ringFinger = { axisStart: [691, 382], axisEnd: [723, 336], center: [697, 370], width: 104 } as const;

const cameraSpan = 2.2;
const fingerAngle = Math.atan2(ringFinger.axisEnd[0] - ringFinger.axisStart[0], ringFinger.axisStart[1] - ringFinger.axisEnd[1]) * 180 / Math.PI;

export type OnHandCalibration = {
  version: string;
  anchor: readonly [number, number];
  frameSize: number;
  fingerAngle: number;
  projection: FittedRingProjection;
};

function calibrateOnHand(version: string, boreDiameter: number, longestDimension: number, boreOffsetY: number): OnHandCalibration {
  const normalizedBore = boreDiameter / longestDimension;
  return {
    version,
    anchor: ringFinger.center,
    frameSize: ringFinger.width * cameraSpan / normalizedBore,
    fingerAngle,
    projection: {
      viewpoint: [0.025, 1, 0.2], span: cameraSpan, fingerRadius: normalizedBore / 2, fingerOffsetY: boreOffsetY,
    } satisfies FittedRingProjection,
  };
}

// The published GLBs have the bore along +Z and the ring face toward +Y.
const presetFittings = {
  BAR_001_SW: { templateId: "044cd74f-3d57-46d6-8d6e-08ab9d674b0e", hand: calibrateOnHand("bar-hand-v3", 18, 22.15, -0.006) },
  BYPASS_001_SW: { templateId: "41274f34-cbce-4ae4-8adc-c1ea0b67bf48", hand: calibrateOnHand("bypass-001-hand-v1", 18, 21.88, -0.0075) },
  SIGNET_001_FP: { templateId: "9898929b-c9aa-4136-aecb-345098ee3d7c", hand: calibrateOnHand("signet-001-hand-v1", 18, 23.2, -0.0276) },
  SIGNET_002_FP: { templateId: "d640d39d-c5d3-472c-9a25-b6119c662fd0", hand: calibrateOnHand("signet-002-hand-v1", 18, 22.7, -0.0154) },
  SIGNET_003_FP: { templateId: "8ce54c55-a35b-4e12-9150-b8281d17c0fb", hand: calibrateOnHand("signet-003-hand-v1", 18, 21.85, 0.007) },
} satisfies Record<(typeof storefrontTemplateCodeSchema.options)[number], { templateId: string; hand: OnHandCalibration }>;

const fittingByTemplate = new Map(Object.entries(presetFittings).map(([code, { templateId, hand }]) => [
  templateId, { modelUrl: `https://cdn.memora.style/models/${code}.glb`, hand },
]));

function calibratePortrait(hand: OnHandCalibration, portrait: PortraitModel): OnHandCalibration {
  const pose = portraitPlacement[portrait];
  const boreDiameter = hand.projection.fingerRadius * 2;
  return {
    version: `${hand.version}-portrait-${portrait}-v2`, anchor: pose.center, fingerAngle: pose.angle,
    frameSize: pose.width * cameraSpan / boreDiameter,
    projection: { ...hand.projection, viewpoint: pose.viewpoint, lighting: "portrait" },
  };
}

// Bore measurements use the normalized fixture geometry. These are photo previews, not ring-size measurements.
const fixtureFittings = {
  band: calibrateOnHand("atelier-band-v1", .558, 1, 0),
  sculptural: calibrateOnHand("atelier-sculptural-v1", .509, 1, -.037),
} satisfies Record<GeometryFixture, OnHandCalibration>;

const calibratedHands = [...Object.values(presetFittings).map(({ hand }) => hand), ...Object.values(fixtureFittings)];
const onModelCalibrations = new Map(calibratedHands.map((hand) => [hand, {
  female: calibratePortrait(hand, "female"), male: calibratePortrait(hand, "male"),
}]));

export function getFixtureFittingCalibration(fixture?: GeometryFixture) {
  return fixture ? fixtureFittings[fixture] : undefined;
}

export function supportsOnModel(calibration: OnHandCalibration) { return onModelCalibrations.has(calibration); }

export function photoCalibration(calibration: OnHandCalibration, view: FittedPhotoView) {
  if (view === "hand") return calibration;
  const portraits = onModelCalibrations.get(calibration);
  if (!portraits) throw new Error("This ring does not have a portrait calibration.");
  return portraits[view];
}

export function getOnHandCalibration(templateId: string | undefined, modelUrl: string | undefined) {
  const fitting = templateId ? fittingByTemplate.get(templateId) : undefined;
  return fitting && fitting.modelUrl === modelUrl ? fitting.hand : undefined;
}

export function calibratedFittingSource(calibration: OnHandCalibration | undefined, ready: boolean,
  modelUrl: string | undefined, metalColor: string, gemstones?: readonly DesignThumbnailScene["gemstones"][number][],
  anchors?: DesignThumbnailScene["anchors"], customPlacements?: DesignThumbnailScene["customPlacements"]): DesignThumbnailScene | undefined {
  if (!calibration || !ready || !modelUrl) return;
  return {
    key: JSON.stringify([modelUrl, metalColor, gemstones, anchors, customPlacements]),
    modelUrl, metalColor, gemstones: [...(gemstones ?? [])], anchors, customPlacements,
  };
}
