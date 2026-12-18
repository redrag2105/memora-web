import type { FittedRingProjection } from "@/components/3d/ring-thumbnail-image";

export const onHandPhoto = {
  source: "/image/on-hand/hand-master.webp",
  skinMask: "/image/on-hand/skin-mask.svg",
  width: 1536,
  height: 1024,
};

// Landmarks on the proximal phalanx of the photographed ring finger, in master-image pixels.
const ringFinger = { axisStart: [691, 382], axisEnd: [723, 336], center: [697, 370], width: 104 } as const;

const cameraSpan = 2.2;
const fingerAngle = Math.atan2(ringFinger.axisEnd[0] - ringFinger.axisStart[0], ringFinger.axisStart[1] - ringFinger.axisEnd[1]) * 180 / Math.PI;

function calibrateOnHand(version: string, boreDiameter: number, longestDimension: number, boreOffsetY: number) {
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

export type OnHandCalibration = ReturnType<typeof calibrateOnHand>;

export function getOnHandCalibration(templateId: string | undefined, modelUrl: string | undefined) {
  if (templateId === "044cd74f-3d57-46d6-8d6e-08ab9d674b0e" && modelUrl === "https://cdn.memora.style/models/BAR_001_SW.glb") {
    return barOnHand;
  }
  if (templateId === "d640d39d-c5d3-472c-9a25-b6119c662fd0" && modelUrl === "https://cdn.memora.style/models/SIGNET_002_FP.glb") {
    return signetClassicOnHand;
  }
}
