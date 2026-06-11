"use client";

import React, { useRef, useState, useLayoutEffect } from "react";
import * as THREE from "three";
import { SceneWrapper } from "@/components/3d/scene-wrapper";
import { CustomModel } from "@/components/3d/custom-model";
import { useLandingAnimations } from "./use-landing-animations";
import { MarketingFooter } from "@/components/ui/marketing-footer";

import { HeroSection } from "./sections/hero";
import { ProblemSection } from "../landing/sections/problem";
import { SpecsSection } from "./sections/specs";
import { AISection } from "./sections/ai";
import { ExpertsSection } from "./sections/experts";
import { VideoDemoSection } from "./sections/video-demo";
import { AppShowcaseSection } from "./sections/app-showcase";
import { FaqSection } from "./sections/faq";

export default function LandingOrchestrator() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState<THREE.Group | null>(null);

  useLayoutEffect(() => {
    if (typeof window !== "undefined") {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useLandingAnimations(containerRef, model);

  return (
    <div ref={containerRef} className="relative w-full overflow-hidden">
      <div className="canvas-pin-wrapper absolute top-0 left-0 z-0 h-screen w-full">
        <SceneWrapper>
          <CustomModel
            ref={setModel}
            position={[8, 4, 0]}
            modelPath="/models/ESP32Wroom.obj"
            scale={45}
            initialRotation={[Math.PI / 2, Math.PI / 2, 0]}
            enableAnimation={true}
            rotationSpeed={1.0}
            floatSpeed={1.2}
            floatAmount={0.15}
          />
        </SceneWrapper>
      </div>

      <div className="relative z-10 w-full">
        <HeroSection />
        <ProblemSection />
        <VideoDemoSection />
        <div className="specs-stopper">
          <SpecsSection />
        </div>
        <AppShowcaseSection />
        <AISection />
        <ExpertsSection />
        <FaqSection />
        <MarketingFooter />
      </div>
    </div>
  );
}
