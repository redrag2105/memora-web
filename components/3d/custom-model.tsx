"use client";

import React, { forwardRef, useRef, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { MTLLoader } from "three/examples/jsm/loaders/MTLLoader.js";
import { Center, Preload } from "@react-three/drei";

interface CustomModelProps {
  modelPath?: string;
  scale?: number;
  enableAnimation?: boolean;
  rotationSpeed?: number;
  floatSpeed?: number;
  floatAmount?: number;
  position?: [number, number, number];
  initialRotation?: [number, number, number];
}

// ... (giữ các import cũ)

export const CustomModel = forwardRef<THREE.Group, CustomModelProps>(
  (
    {
      modelPath = "/models/arduino-uno.glb",
      scale = 5,
      enableAnimation = true,
      rotationSpeed = 0.5,
      floatSpeed = 1.5,
      floatAmount = 0.1,
      position = [0, 0, 0],
      initialRotation = [0, 0, 0],
    },
    ref,
  ) => {
    const innerRef = useRef<THREE.Group>(null);
    const isObj = modelPath.toLowerCase().endsWith(".obj");
    const mtlPath = isObj ? modelPath.replace(".obj", ".mtl") : null;

    // Load materials only if it's an OBJ file
    const materials = useLoader(MTLLoader, isObj ? mtlPath! : [], (loader) => {
      // Optional: configure loader
    });

    // Load the model (OBJ or GLTF)
    const model = useLoader(
      isObj ? OBJLoader : GLTFLoader,
      modelPath,
      (loader) => {
        if (isObj && materials && !Array.isArray(materials)) {
          materials.preload();
          (loader as OBJLoader).setMaterials(materials);
        }
      },
    );

    const processedModel = useMemo(() => {
      if (!model) return null;

      // GLTFLoader returns an object with .scene, OBJLoader returns the Group directly
      const target = isObj ? (model as THREE.Group) : (model as any).scene;

      if (!target) return null;

      // Clone to avoid modifying the cached original in useLoader
      const clone = target.clone();

      // Compute bounding box for normalization
      const box = new THREE.Box3().setFromObject(clone);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);

      if (maxDim > 0) {
        clone.scale.setScalar(1 / maxDim);
      }

      clone.rotation.set(
        initialRotation[0],
        initialRotation[1],
        initialRotation[2],
      );

      clone.traverse((child: any) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            // Ensure material is visible from both sides
            if (Array.isArray(child.material)) {
              child.material.forEach((m: any) => {
                m.side = THREE.DoubleSide;
                m.precision = "lowp";
              });
            } else {
              child.material.side = THREE.DoubleSide;
              child.material.precision = "lowp";
            }
          }
        }
      });
      return clone;
    }, [model, isObj, initialRotation]);

    useFrame(({ clock }) => {
      if (innerRef.current && enableAnimation) {
        const t = clock.getElapsedTime();
        innerRef.current.position.y = Math.sin(t * floatSpeed) * floatAmount;
        innerRef.current.rotation.y += rotationSpeed * 0.01;
      }
    });

    if (!processedModel) return null;

    return (
      <group ref={ref} position={position} dispose={null}>
        <group ref={innerRef}>
          <Center>
            <primitive object={processedModel} scale={scale} />
          </Center>

          <ambientLight intensity={0.6} />
          <pointLight position={[5, 5, 5]} intensity={50} color="#ffffff" />
          <pointLight position={[-5, 5, -5]} intensity={35} color="#4a795f" />
          <spotLight
            position={[0, 10, 0]}
            intensity={30}
            angle={0.3}
            penumbra={1}
          />
        </group>
        <Preload all />
      </group>
    );
  },
);
CustomModel.displayName = "CustomModel";
