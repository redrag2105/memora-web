"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import type { MutableRefObject, ReactNode, RefObject } from "react";
import type {
  EngravableBio,
  RingStudioConfig,
} from "@/components/shop-3d/ring-studio-config";
import type { RingMotion } from "@/components/shop-3d/ring-editor-canvas";
import { StudioModelLoading } from "@/components/shop-3d/studio-model-loading";
import { HAND_RING_SRC } from "./constants";

const RingEditorCanvas = dynamic(
  () =>
    import("@/components/shop-3d/ring-editor-canvas").then(
      (mod) => mod.RingEditorCanvas,
    ),
  {
    ssr: false,
    loading: () => <StudioModelLoading forceShow />,
  },
);

type DesignerStageProps = {
  studioConfig: RingStudioConfig;
  motionRef: MutableRefObject<RingMotion>;
  washRef: RefObject<HTMLDivElement | null>;
  handStageRef: RefObject<HTMLDivElement | null>;
  handImageRef: RefObject<HTMLImageElement | null>;
  lightSweepRef: RefObject<HTMLDivElement | null>;
  lockedSurface?: EngravableBio;
  previewFallback?: ReactNode;
  showEngravingControls?: boolean;
};

export function DesignerStage({
  studioConfig,
  motionRef,
  washRef,
  handStageRef,
  handImageRef,
  lightSweepRef,
  lockedSurface,
  previewFallback,
  showEngravingControls,
}: DesignerStageProps) {
  return (
    <>
      <div
        ref={washRef}
        className="pointer-events-none absolute inset-0 z-0"
        aria-hidden
      >
        {/* Soft ivory base */}
        <div className="absolute inset-0 bg-[#f7f1e8]" />
        {/* Layered depth: cool highlight above, warm champagne mid, soft umber falloff */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_48%_at_48%_18%,rgba(255,253,249,0.95),transparent_68%),radial-gradient(ellipse_55%_42%_at_72%_58%,rgba(214,186,140,0.16),transparent_70%),radial-gradient(ellipse_50%_40%_at_18%_72%,rgba(232,220,200,0.35),transparent_72%),linear-gradient(180deg,rgba(255,252,247,0.55)_0%,transparent_38%,rgba(236,226,210,0.28)_100%)]" />
        {/* Quiet diagonal sheen */}
        <div className="absolute inset-0 bg-[linear-gradient(128deg,rgba(255,255,255,0.42)_0%,transparent_28%,transparent_62%,rgba(201,173,122,0.07)_100%)]" />
        {/* Soft key bloom behind the product */}
        <div className="absolute top-[6%] left-1/2 h-[46vh] w-[52vw] max-w-3xl -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.55),rgba(255,246,230,0.18)_46%,transparent_74%)] blur-3xl" />
        {/* Subtle side atmosphere — low contrast, no busy orbs */}
        <div className="absolute top-[32%] left-[-4%] h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.35),transparent_70%)] blur-3xl md:h-64 md:w-64" />
        <div className="absolute top-[24%] right-[-2%] h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(201,173,122,0.12),transparent_72%)] blur-3xl md:h-72 md:w-72" />
        {/* Grounding fade into the panel */}
        <div className="absolute inset-x-0 bottom-0 h-[48%] bg-linear-to-t from-[#efe6d8]/90 via-[#f3ebe0]/35 to-transparent" />
      </div>

      <div
        ref={handStageRef}
        className="pointer-events-none absolute inset-0 z-1 overflow-hidden"
        aria-hidden
      >
        <div className="absolute inset-0">
          {/* Soft pedestal glow under the hand — quiet depth cue */}
          <div className="absolute top-[22%] left-1/2 h-[52vh] w-[58vw] max-w-3xl -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.4),rgba(255,244,224,0.14)_50%,transparent_76%)] blur-2xl" />
          <div className="absolute top-[34%] left-1/2 h-[34vh] w-[42vh] -translate-x-1/2 rounded-full bg-white/[0.06] shadow-[0_0_80px_rgba(255,255,255,0.16)] md:top-[30%] md:h-[40vh] md:w-[50vh]" />
          <div
            ref={lightSweepRef}
            className="absolute top-[10%] left-[18%] h-[68vh] w-[22vw] rotate-18 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.28),rgba(255,240,210,0.1),transparent)] blur-2xl"
          />
          <div className="absolute top-[60%] left-1/2 w-auto -translate-x-[52%] -translate-y-1/2 md:top-[62%]">
            <Image
              ref={handImageRef}
              src={HAND_RING_SRC}
              alt=""
              width={960}
              height={1280}
              priority
              unoptimized
              sizes="(max-width: 768px) 98vw, 48vw"
              className="h-[min(72vh,46rem)] w-auto max-w-none mask-[linear-gradient(90deg,transparent_0%,rgba(0,0,0,0.15)_5%,rgba(0,0,0,0.55)_11%,black_20%)] object-contain drop-shadow-[0_28px_48px_rgba(84,70,50,0.14)] select-none [-webkit-mask-image:linear-gradient(90deg,transparent_0%,rgba(0,0,0,0.15)_5%,rgba(0,0,0,0.55)_11%,black_20%)] md:h-[min(74vh,48rem)]"
            />
            <div
              className="pointer-events-none absolute top-[28%] left-0 h-[52%] w-[22%] -translate-x-[18%] bg-[linear-gradient(90deg,rgba(247,241,232,0.88)_0%,rgba(243,235,224,0.4)_42%,transparent_100%)] blur-md md:w-[18%]"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute top-[22%] left-0 h-[58%] w-[14%] -translate-x-[10%] bg-[radial-gradient(ellipse_at_center,rgba(255,250,242,0.55),transparent_72%)] blur-xl"
              aria-hidden
            />
          </div>
          <div className="absolute top-[78%] left-1/2 h-[12vh] w-[36vw] max-w-lg -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(91,77,56,0.12),transparent_72%)] blur-2xl" />
        </div>
        <div className="absolute inset-0 mask-[radial-gradient(ellipse_42%_56%_at_50%_55%,transparent_0%,transparent_60%,black_86%)] backdrop-blur-[0.15px]" />
      </div>

      <div className="absolute inset-0 z-10">
        {previewFallback ?? <RingEditorCanvas
          config={studioConfig}
          motionRef={motionRef}
          lockedSurface={lockedSurface}
          showEngravingControls={showEngravingControls}
          className="h-full! w-full!"
        />}
      </div>
    </>
  );
}
