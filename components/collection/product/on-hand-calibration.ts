import type { FittedRingProjection } from "@/components/3d/ring-thumbnail-image";

export type PhotoPlate = {
  source: string; skinMask: string; width: number; height: number;
  tone?: { light: readonly number[]; deep: readonly number[] };
};

const onHandPhoto = {
  source: "/image/on-hand/hand-master.webp",
  skinMask: "/image/on-hand/skin-mask.svg",
  width: 1536,
  height: 1024,
};

export type PortraitModel = "female" | "male";
export type FittedPhotoView = "hand" | PortraitModel;
const portraitPlacement = {
  female: { center: [989, 717], angle: 41, width: 64, viewpoint: [0.016, 1, 0.1], deep: [.42, .36, .32], light: [1.18, 1.31, 1.41] },
  male: { center: [1005, 739], angle: 33, width: 58, viewpoint: [-0.018, 1, 0.12], deep: [.43, .37, .33], light: [1.16, 1.29, 1.4] },
} satisfies Record<PortraitModel, { center: readonly [number, number]; angle: number; width: number;
  viewpoint: FittedRingProjection["viewpoint"]; deep: number[]; light: number[] }>;

export function photoPlate(view: FittedPhotoView): PhotoPlate {
  if (view === "hand") return onHandPhoto;
  const { light, deep } = portraitPlacement[view];
  return { width: 1536, height: 1024, source: `/image/on-model/${view}-master.webp`, skinMask: `/image/on-model/${view}-mask.svg`, tone: { light, deep } };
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

// Both verified meshes have the bore along +Z and the ring face toward +Y.
const barOnHand = calibrateOnHand("bar-hand-v3", 18, 22.15, -0.006);
const signetClassicOnHand = calibrateOnHand("signet-002-hand-v1", 18, 22.7, -0.0154);

function calibratePortrait(hand: OnHandCalibration, portrait: PortraitModel): OnHandCalibration {
  const pose = portraitPlacement[portrait];
  const boreDiameter = hand.projection.fingerRadius * 2;
  return {
    version: `${hand.version}-portrait-${portrait}-v2`, anchor: pose.center, fingerAngle: pose.angle,
    frameSize: pose.width * cameraSpan / boreDiameter,
    projection: { ...hand.projection, viewpoint: pose.viewpoint, lighting: "portrait" },
  };
}

const onModelCalibrations = new Map([barOnHand, signetClassicOnHand].map((hand) => [hand, {
  female: calibratePortrait(hand, "female"), male: calibratePortrait(hand, "male"),
}]));

export function supportsOnModel(calibration: OnHandCalibration) { return onModelCalibrations.has(calibration); }

export function photoCalibration(calibration: OnHandCalibration, view: FittedPhotoView) {
  if (view === "hand") return calibration;
  const portraits = onModelCalibrations.get(calibration);
  if (!portraits) throw new Error("This ring does not have a portrait calibration.");
  return portraits[view];
}

export function getOnHandCalibration(templateId: string | undefined, modelUrl: string | undefined) {
  if (templateId === "044cd74f-3d57-46d6-8d6e-08ab9d674b0e" && modelUrl === "https://cdn.memora.style/models/BAR_001_SW.glb") {
    return barOnHand;
  }
  if (templateId === "d640d39d-c5d3-472c-9a25-b6119c662fd0" && modelUrl === "https://cdn.memora.style/models/SIGNET_002_FP.glb") {
    return signetClassicOnHand;
  }
}
