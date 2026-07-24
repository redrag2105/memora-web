"use client";

import { cn } from "@/lib/utils";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  type SetStateAction,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  PerspectiveCamera,
} from "@react-three/drei";
import {
  Euler,
  Quaternion,
  Raycaster,
  Vector2,
  Vector3,
  type Group,
  type Object3D,
  type PerspectiveCamera as ThreePerspectiveCamera,
} from "three";
import { ExhibitionPedestal } from "./exhibition-pedestal";
import { RingModel } from "./ring-model";
import type { RingStudioConfig } from "./ring-studio-config";

/** Animated ring framing — driven by GSAP, applied each frame. */
export type RingMotion = {
  scale: number;
  y: number;
};

type RingEditorCanvasProps = {
  config: RingStudioConfig;
  className?: string;
  motionRef?: MutableRefObject<RingMotion>;
  /** Shift the exhibition stage on X (positive = toward the right of the panel). */
  offsetX?: number;
  /**
   * `preview` = demand frameloop + lighter lighting (product pages).
   * `studio` = continuous render + full quality (Ring Studio).
   */
  variant?: "studio" | "preview";
};

type CanvasCursor = "default" | "grab" | "grabbing";

/** Cap top ≈ y -0.1; ring rests just above the statue plinth. */
const RING_BASE_Y = 0.52;
/** Ring sits on the plinth without dwarfing it. */
const RING_DISPLAY_SCALE = 0.48;
/** Tip the whole display toward the camera so the plinth top faces the user. */
const STAGE_TILT_X = 0.18;

const CAM_Z_MIN = 3.2;
const CAM_Z_MAX = 5.6;
const CAM_Z_DEFAULT = 4.2;

const _qx = new Quaternion();
const _qy = new Quaternion();
const _qDelta = new Quaternion();
const _camRight = new Vector3();
const _camUp = new Vector3();
const _parentInv = new Quaternion();

function createInitialSpinQuat() {
  return new Quaternion().setFromEuler(new Euler(0.12, 0, 0, "YXZ"));
}

/**
 * Pointer → quaternion spin only (screen-space trackball).
 * Axes follow the camera so drag direction matches what you see.
 */
function useRingPointerSpin({
  ringRoot,
  wrapperRef,
  setCursor,
  spinQuatRef,
}: {
  ringRoot: MutableRefObject<Group | null>;
  wrapperRef: RefObject<HTMLDivElement | null>;
  setCursor: Dispatch<SetStateAction<CanvasCursor>>;
  spinQuatRef: MutableRefObject<Quaternion>;
}) {
  const { camera, invalidate } = useThree();
  const dragging = useRef(false);
  const last = useRef({ x: 0, y: 0 });
  const raycasterRef = useRef(new Raycaster());
  const pointerRef = useRef(new Vector2());

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const hitsRing = (clientX: number, clientY: number) => {
      const root = ringRoot.current;
      if (!root) return false;
      const rect = el.getBoundingClientRect();
      pointerRef.current.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      const raycaster = raycasterRef.current;
      raycaster.setFromCamera(pointerRef.current, camera);
      return raycaster.intersectObject(root as Object3D, true).length > 0;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (dragging.current) {
        const dx = event.clientX - last.current.x;
        const dy = event.clientY - last.current.y;
        last.current = { x: event.clientX, y: event.clientY };

        // Screen axes from camera → parent-local (stage may be tilted)
        _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
        _camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);

        const parent = ringRoot.current?.parent;
        if (parent) {
          parent.getWorldQuaternion(_parentInv);
          _parentInv.invert();
          _camRight.applyQuaternion(_parentInv);
          _camUp.applyQuaternion(_parentInv);
        }

        // Follow the finger: drag right/down moves that side of the ring
        const sens = 0.008;
        _qy.setFromAxisAngle(_camUp, dx * sens);
        _qx.setFromAxisAngle(_camRight, dy * sens);
        _qDelta.copy(_qy).multiply(_qx);
        spinQuatRef.current.premultiply(_qDelta);
        invalidate();
        return;
      }
      setCursor(hitsRing(event.clientX, event.clientY) ? "grab" : "default");
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (!hitsRing(event.clientX, event.clientY)) return;
      dragging.current = true;
      last.current = { x: event.clientX, y: event.clientY };
      setCursor("grabbing");
      el.setPointerCapture(event.pointerId);
      invalidate();
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!dragging.current) return;
      dragging.current = false;
      try {
        el.releasePointerCapture(event.pointerId);
      } catch {
        /* already released */
      }
      setCursor(hitsRing(event.clientX, event.clientY) ? "grab" : "default");
      invalidate();
    };

    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerUp);

    return () => {
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerUp);
    };
  }, [camera, invalidate, ringRoot, setCursor, spinQuatRef, wrapperRef]);
}

function Scene({
  config,
  motionRef,
  wrapperRef,
  setCursor,
  camZRef,
  spinQuatRef,
  offsetX,
  preview,
}: {
  config: RingStudioConfig;
  motionRef: MutableRefObject<RingMotion>;
  wrapperRef: RefObject<HTMLDivElement | null>;
  setCursor: Dispatch<SetStateAction<CanvasCursor>>;
  camZRef: MutableRefObject<number>;
  spinQuatRef: MutableRefObject<Quaternion>;
  offsetX: number;
  preview: boolean;
}) {
  const groupRef = useRef<Group | null>(null);
  const cameraRef = useRef<ThreePerspectiveCamera | null>(null);
  const { invalidate } = useThree();

  useRingPointerSpin({
    ringRoot: groupRef,
    wrapperRef,
    setCursor,
    spinQuatRef,
  });

  // Paint once when the scene mounts (needed for demand frameloop).
  useEffect(() => {
    invalidate();
  }, [invalidate, config, offsetX, preview]);

  // Own the Three.js mutations here — local refs, not hook/prop values.
  useFrame(() => {
    const cam = cameraRef.current;
    if (cam) {
      cam.position.z = camZRef.current;
    }

    const group = groupRef.current;
    if (!group) return;

    const { scale, y } = motionRef.current;

    group.scale.setScalar(RING_DISPLAY_SCALE * scale);
    group.position.y = RING_BASE_Y + y * 0.45;
    group.quaternion.copy(spinQuatRef.current);
  });

  return (
    <>
      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        position={[0.15, 0.85, CAM_Z_DEFAULT]}
        fov={40}
      />

      <ambientLight intensity={preview ? 0.48 : 0.34} />
      <directionalLight
        position={[3.8, 5.5, 3.2]}
        intensity={preview ? 1.2 : 1.45}
        castShadow={!preview}
        shadow-mapSize={preview ? undefined : ([1024, 1024] as [number, number])}
        shadow-bias={preview ? undefined : -0.0002}
      />
      <directionalLight
        position={[-3.2, 2.4, -2.2]}
        intensity={preview ? 0.55 : 0.42}
        color="#c9ad7a"
      />
      <pointLight position={[1.2, 0.5, 2.2]} intensity={0.22} color="#faf7f2" />

      {/* Tilted toward the viewer — plinth top faces the user */}
      <group
        rotation={[STAGE_TILT_X, 0, 0]}
        position={[offsetX, 0.55, 0.25]}
      >
        <ExhibitionPedestal />

        <group
          ref={groupRef}
          position={[0, RING_BASE_Y, 0]}
          scale={RING_DISPLAY_SCALE}
        >
          <RingModel config={config} autoRotate={false} />
          <mesh visible={false}>
            <sphereGeometry args={[1.35, 16, 16]} />
            <meshBasicMaterial />
          </mesh>
        </group>
      </group>

      {!preview ? (
        <ContactShadows
          position={[offsetX, -1.55, 0.2]}
          opacity={0.3}
          scale={9}
          blur={3}
          far={4.5}
        />
      ) : null}
      {/* Keep IBL for metal look; with demand frameloop this only paints on interact. */}
      <Environment preset="studio" environmentIntensity={preview ? 0.75 : 1} />
    </>
  );
}

const defaultMotion: MutableRefObject<RingMotion> = {
  current: { scale: 1.12, y: 0 },
};

export function RingEditorCanvas({
  config,
  className = "",
  motionRef = defaultMotion,
  offsetX = 0,
  variant = "studio",
}: RingEditorCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const camZRef = useRef(CAM_Z_DEFAULT);
  const spinQuatRef = useRef(createInitialSpinQuat());
  const invalidateRef = useRef<(() => void) | null>(null);
  const [cursor, setCursor] = useState<CanvasCursor>("default");
  const preview = variant === "preview";

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const next = camZRef.current + event.deltaY * 0.0025;
      camZRef.current = Math.min(CAM_Z_MAX, Math.max(CAM_Z_MIN, next));
      invalidateRef.current?.();
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <div
      ref={wrapperRef}
      className={cn("h-full min-h-0 w-full", className)}
      style={{ cursor }}
    >
      <Canvas
        shadows={!preview}
        dpr={preview ? ([1, 1.25] as [number, number]) : ([1, 1.75] as [number, number])}
        frameloop={preview ? "demand" : "always"}
        gl={{
          antialias: !preview,
          alpha: true,
          powerPreference: "high-performance",
          stencil: false,
          depth: true,
        }}
        className="h-full! w-full!"
        onCreated={({ invalidate }) => {
          invalidateRef.current = invalidate;
          invalidate();
        }}
      >
        <Suspense fallback={null}>
          <Scene
            config={config}
            motionRef={motionRef}
            wrapperRef={wrapperRef}
            setCursor={setCursor}
            camZRef={camZRef}
            spinQuatRef={spinQuatRef}
            offsetX={offsetX}
            preview={preview}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
