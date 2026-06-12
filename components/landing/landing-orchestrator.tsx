"use client";

import React, { useRef, useState, useLayoutEffect } from "react";
import * as THREE from "three";
import { SceneWrapper } from "@/components/3d/scene-wrapper";
import { RingModel } from "@/components/3d/ring-model";
import { HERO_RING } from "@/components/3d/ring-3d-config";
import { useLandingAnimations } from "./use-landing-animations";
import { ScrollTrigger } from "@/lib/gsap-setup";
import { MarketingFooter } from "@/components/ui/marketing-footer";

import { HeroSection } from "./sections/bioring-hero";
import { StorySection } from "./sections/story-section";
import { HowItWorksSection } from "./sections/how-it-works";
import { RingShowcaseSection } from "./sections/ring-showcase";
import { VideoDemoSection } from "./sections/video-demo";
import { AIAssistantSection } from "./sections/ai-assistant";
import { MemoryExperienceSection } from "./sections/memory-experience";
import { FinalCTASection } from "./sections/final-cta";

export default function LandingOrchestrator() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState<THREE.Group | null>(null);

  useLayoutEffect(() => {
    if (typeof window !== "undefined") {
      window.history.scrollRestoration = "manual";

      const refresh = () => ScrollTrigger.refresh();
      window.addEventListener("load", refresh);
      return () => window.removeEventListener("load", refresh);
    }
  }, []);

  useLandingAnimations(containerRef, model, canvasRef);

  return (
    <div ref={containerRef} className="relative w-full overflow-hidden">
      <div
        ref={canvasRef}
        className="canvas-pin-wrapper pointer-events-none fixed inset-0 z-5 h-screen w-full"
        aria-hidden
      >
        <SceneWrapper className="pointer-events-none absolute inset-0 h-full w-full">
          <RingModel
            ref={setModel}
            heroMode
            position={HERO_RING.position}
            scale={HERO_RING.meshScale}
            initialRotation={HERO_RING.initialRotation}
            enableAnimation
            floatSpeed={HERO_RING.floatSpeed}
            floatAmount={HERO_RING.floatAmount}
            floatTiltSpeed={HERO_RING.floatTiltSpeed}
            floatTiltAmount={HERO_RING.floatTiltAmount}
            rotationSpeed={HERO_RING.rotationSpeed}
          />
        </SceneWrapper>
      </div>

      <div className="relative z-10 w-full">
        <HeroSection />
        <StorySection />
        <HowItWorksSection />
        <VideoDemoSection />
        <RingShowcaseSection />
        <div className="specs-stopper">
          <AIAssistantSection />
        </div>
        <MemoryExperienceSection />
        <FinalCTASection />
        <MarketingFooter />
      </div>
    </div>
  );
}

