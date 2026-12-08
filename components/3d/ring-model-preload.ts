"use client";

import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useLoader } from "@react-three/fiber";
import { RING_MODEL_PATH } from "./ring-model-config";

let started = false;

/** Prefetch ring.glb before the first 3D canvas mounts. */
export function preloadRingModel() {
  if (started || typeof window === "undefined") return;
  started = true;
  useLoader.preload(GLTFLoader, RING_MODEL_PATH);
}
