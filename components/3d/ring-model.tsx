"use client";

import React, { forwardRef, useRef, useMemo } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useLoader, useFrame } from "@react-three/fiber";
import { HERO_RING, heroScrollState } from "./ring-3d-config";
import { RING_MODEL_PATH } from "./ring-model-config";
import { prepareRingModelScene } from "./prepare-ring-model";

export interface RingMaterialColors {
  primary: string;
  secondary: string;
  gem?: string;
}

interface RingModelProps {
  scale?: number;
  enableAnimation?: boolean;
  rotationSpeed?: number;
  floatSpeed?: number;
  floatAmount?: number;
  floatTiltSpeed?: number;
  floatTiltAmount?: number;
  position?: [number, number, number];
  initialRotation?: [number, number, number];
  /** Hero scroll: chỉ float nhẹ, không tự quay (tránh giật với GSAP) */
  heroMode?: boolean;
  bandScale?: number;
  /** Lower poly + no shadows — for pinned scroll / design preview */
  preview?: boolean;
}

if (typeof window !== "undefined") {
  useLoader.preload(GLTFLoader, RING_MODEL_PATH);
}

export const RingModel = forwardRef<THREE.Group, RingModelProps>(
  (
    {
      scale = 5,
      enableAnimation = true,
      rotationSpeed = 0.5,
      floatSpeed = 1.5,
      floatAmount = 0.1,
      floatTiltSpeed = 0.5,
      floatTiltAmount = 0.03,
      position = [0, 0, 0],
      initialRotation = [0, 0, 0],
      heroMode = false,
      bandScale = 1,
      preview = false,
    },
    ref,
  ) => {
    const innerRef = useRef<THREE.Group>(null);
    const sceneContainerRef = useRef<THREE.Group>(null);
    const gltf = useLoader(GLTFLoader, RING_MODEL_PATH);

    const processedModel = useMemo(
      () =>
        prepareRingModelScene(gltf.scene, {
          bandScale,
          preview,
        }),
      [gltf, bandScale, preview],
    );

    useFrame(({ clock }) => {
      if (heroMode && sceneContainerRef.current) {
        const { scaleStart, scaleHold } = HERO_RING.scroll;
        const scaleT = heroScrollState.easedScale;
        const heroScale = scaleStart + (scaleHold - scaleStart) * scaleT;
        sceneContainerRef.current.scale.setScalar(heroScale);
      }

      if (!innerRef.current || !enableAnimation) return;

      const t = clock.getElapsedTime();
      const scrollBlend = heroMode ? heroScrollState.progress : 0;
      const floatDamp = 1 - scrollBlend * 0.75;

      innerRef.current.position.y =
        Math.sin(t * floatSpeed) * floatAmount * floatDamp;

      if (heroMode) {
        const tiltDamp = 1 - scrollBlend * 0.6;
        innerRef.current.rotation.z =
          Math.sin(t * floatTiltSpeed) * floatTiltAmount * tiltDamp;
      }

      if (rotationSpeed > 0) {
        const spinDamp = heroMode ? 1 - scrollBlend * 0.5 : 1;
        innerRef.current.rotation.y += rotationSpeed * 0.01 * spinDamp;
      }
    });

    return (
      <group ref={ref} position={position} dispose={null}>
        <group ref={innerRef} name="FloatingContainer">
          {heroMode ? (
            <group
              ref={sceneContainerRef}
              name="SceneContainer"
              rotation={initialRotation}
            >
              <primitive object={processedModel} />
            </group>
          ) : (
            <group
              name="SceneContainer"
              scale={scale}
              rotation={initialRotation}
            >
              <primitive object={processedModel} />
            </group>
          )}
        </group>
      </group>
    );
  },
);

RingModel.displayName = "RingModel";
