"use client";

import React, { forwardRef, useRef, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Preload } from "@react-three/drei";
import { HERO_RING, heroScrollState } from "./ring-3d-config";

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
}

function createWaveformCurve(radius: number): THREE.CatmullRomCurve3 {
  const points: THREE.Vector3[] = [];
  const segments = 64;

  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const wave = Math.sin(t * 8) * 0.025 + Math.sin(t * 14) * 0.012;
    points.push(
      new THREE.Vector3(
        Math.cos(t) * (radius + wave),
        wave * 0.5,
        Math.sin(t) * (radius + wave),
      ),
    );
  }

  return new THREE.CatmullRomCurve3(points, true);
}

function buildRingMeshGroup(): THREE.Group {
  const group = new THREE.Group();

  const goldMaterial = new THREE.MeshStandardMaterial({
    color: "#c9a962",
    metalness: 0.92,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });

  const goldDarkMaterial = new THREE.MeshStandardMaterial({
    color: "#a8874a",
    metalness: 0.95,
    roughness: 0.22,
    side: THREE.DoubleSide,
  });

  const gemMaterial = new THREE.MeshStandardMaterial({
    color: "#f5f0e8",
    metalness: 0.1,
    roughness: 0.05,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });

  const band = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.09, 32, 128),
    goldMaterial,
  );
  band.castShadow = true;
  band.receiveShadow = true;
  group.add(band);

  const innerBand = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.065, 24, 128),
    goldDarkMaterial,
  );
  innerBand.scale.setScalar(0.98);
  group.add(innerBand);

  const waveform = new THREE.Mesh(
    new THREE.TubeGeometry(createWaveformCurve(0.92), 128, 0.012, 8, true),
    goldDarkMaterial,
  );
  group.add(waveform);

  const setting = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 0.14, 16),
    goldMaterial,
  );
  setting.position.set(0, 1.02, 0);
  group.add(setting);

  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), gemMaterial);
  gem.position.set(0, 1.18, 0);
  group.add(gem);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const prong = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.18, 0.025),
      goldMaterial,
    );
    prong.position.set(Math.cos(angle) * 0.1, 1.1, Math.sin(angle) * 0.1);
    prong.rotation.set(0, -angle, 0.25);
    group.add(prong);
  }

  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);

  if (maxDim > 0) {
    group.scale.setScalar(1 / maxDim);
  }

  return group;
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
    },
    ref,
  ) => {
    const innerRef = useRef<THREE.Group>(null);
    const sceneContainerRef = useRef<THREE.Group>(null);

    const processedModel = useMemo(() => {
      const clone = buildRingMeshGroup();
      clone.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material) {
          child.castShadow = true;
          child.receiveShadow = true;
          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material];
          materials.forEach((material) => {
            material.side = THREE.DoubleSide;
          });
        }
      });
      return clone;
    }, []);

    useFrame(({ clock }) => {
      if (heroMode && sceneContainerRef.current) {
        const { scaleStart, scaleHold } = HERO_RING.scroll;
        const scale =
          scaleStart + (scaleHold - scaleStart) * heroScrollState.progress;
        sceneContainerRef.current.scale.setScalar(scale);
      }

      if (!innerRef.current || !enableAnimation) return;

      const t = clock.getElapsedTime();
      innerRef.current.position.y = Math.sin(t * floatSpeed) * floatAmount;

      if (heroMode) {
        innerRef.current.rotation.z =
          Math.sin(t * floatTiltSpeed) * floatTiltAmount;
      }

      if (rotationSpeed > 0) {
        innerRef.current.rotation.y += rotationSpeed * 0.01;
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
        <Preload all />
      </group>
    );
  },
);

RingModel.displayName = "RingModel";

