"use client";

import { cn } from "@/lib/utils";
import gsap from "gsap";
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
import { RingModel } from "./ring-model";
import type { RingStudioConfig } from "./ring-studio-config";
import {
  CAM_X_FAR,
  CAM_X_NEAR,
  CAM_Y_FAR,
  CAM_Y_NEAR,
  CAM_Z_DEFAULT,
  CAM_Z_MAX,
  CAM_Z_MIN,
  DEFAULT_VIEW_ZOOM,
  FOV_FAR,
  FOV_NEAR,
  RING_BASE_Y,
  RING_LIFT_LOOK_IGNORE,
  STAGE_GROUP_Y,
  VIEW_ZOOM_DURATION,
  VIEW_ZOOM_EASE,
  VIEW_ZOOM_WHEEL_SENS,
  lerpCam,
  lookAtYBias,
  ringLiftForZoom,
  zoomFromCamZ,
} from "./ring-view-zoom";

export type RingMotion = {
  scale: number;
  y: number;
};

export type ViewZoomChange = (zoom: number) => void;

export { DEFAULT_VIEW_ZOOM };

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
  /** Fires when wheel zoom changes (0 = far, 1 = near). */
  onZoomChange?: ViewZoomChange;
};

type CanvasCursor = "default" | "grab" | "grabbing";

const RING_DISPLAY_SCALE = 0.28;
const STAGE_TILT_X = 0.1;

const _qx = new Quaternion();
const _qy = new Quaternion();
const _qDelta = new Quaternion();
const _camRight = new Vector3();
const _camUp = new Vector3();
const _parentInv = new Quaternion();
const _lookTarget = new Vector3(-0.02, STAGE_GROUP_Y + RING_BASE_Y, 0.25);

function createInitialSpinQuat() {
  return new Quaternion().setFromEuler(new Euler(0.12, 0, 0, "YXZ"));
}

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

        _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
        _camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);

        const parent = ringRoot.current?.parent;
        if (parent) {
          parent.getWorldQuaternion(_parentInv);
          _parentInv.invert();
          _camRight.applyQuaternion(_parentInv);
          _camUp.applyQuaternion(_parentInv);
        }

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
  zoomStateRef,
  spinQuatRef,
  offsetX,
  preview,
}: {
  config: RingStudioConfig;
  motionRef: MutableRefObject<RingMotion>;
  wrapperRef: RefObject<HTMLDivElement | null>;
  setCursor: Dispatch<SetStateAction<CanvasCursor>>;
  zoomStateRef: MutableRefObject<{ z: number }>;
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

  // Paint once when the scene mounts / config changes (needed for demand frameloop).
  useEffect(() => {
    invalidate();
  }, [invalidate, config, offsetX, preview]);

  useFrame(() => {
    const cam = cameraRef.current;
    if (!cam) return;

    const camZ = zoomStateRef.current.z;
    const t = zoomFromCamZ(camZ);

    const group = groupRef.current;
    if (group) {
      const { scale, y } = motionRef.current;
      const lift = ringLiftForZoom(t);
      group.scale.setScalar(RING_DISPLAY_SCALE * scale);
      // Near max zoom, lift the ring clear of the hand.
      group.position.y = RING_BASE_Y + y * 0.2 + lift;
      group.quaternion.copy(spinQuatRef.current);
      // Aim near the ring, but do NOT fully chase the lift — otherwise
      // the camera recenters and the ring stays glued over the palm.
      group.getWorldPosition(_lookTarget);
      _lookTarget.y -= lookAtYBias(t) + lift * RING_LIFT_LOOK_IGNORE;
    }

    cam.position.set(
      lerpCam(CAM_X_FAR, CAM_X_NEAR, t),
      lerpCam(CAM_Y_FAR, CAM_Y_NEAR, t),
      camZ,
    );
    const nextFov = lerpCam(FOV_FAR, FOV_NEAR, t);
    if (Math.abs(cam.fov - nextFov) > 0.01) {
      cam.fov = nextFov;
      cam.updateProjectionMatrix();
    }
    cam.lookAt(_lookTarget);
  });

  return (
    <>
      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        position={[CAM_X_FAR, CAM_Y_FAR, CAM_Z_DEFAULT]}
        fov={lerpCam(FOV_FAR, FOV_NEAR, DEFAULT_VIEW_ZOOM)}
      />

      <ambientLight
        intensity={preview ? 0.5 : 0.42}
        color="#fff8f0"
      />
      <directionalLight
        position={[-2.8, 6.2, 5.0]}
        intensity={preview ? 1.1 : 1.25}
        castShadow={!preview}
        shadow-mapSize={preview ? undefined : ([1024, 1024] as [number, number])}
        shadow-bias={preview ? undefined : -0.0001}
        color="#fff6ea"
      />
      <directionalLight
        position={[3.4, 2.4, -1.8]}
        intensity={preview ? 0.4 : 0.28}
        color="#c9ad7a"
      />
      {!preview ? (
        <spotLight
          position={[0.2, 4.4, 2.6]}
          angle={0.55}
          penumbra={0.9}
          intensity={0.85}
          color="#fff3e0"
        />
      ) : null}
      <pointLight position={[1.1, 1.0, 2.4]} intensity={0.18} color="#fffaf4" />
      <pointLight
        position={[-1.6, 0.6, 1.2]}
        intensity={0.12}
        color="#e8d5b5"
      />

      <group
        rotation={[STAGE_TILT_X, 0, 0]}
        position={[-0.02 + offsetX, STAGE_GROUP_Y, 0.25]}
      >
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
          opacity={0.2}
          scale={2.5}
          blur={2.6}
          far={1.6}
          color="#4a4034"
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
  onZoomChange,
}: RingEditorCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const targetZRef = useRef(CAM_Z_DEFAULT);
  const zoomStateRef = useRef({ z: CAM_Z_DEFAULT });
  const spinQuatRef = useRef(createInitialSpinQuat());
  const invalidateRef = useRef<(() => void) | null>(null);
  const onZoomChangeRef = useRef(onZoomChange);
  const [cursor, setCursor] = useState<CanvasCursor>("default");
  const preview = variant === "preview";

  useEffect(() => {
    onZoomChangeRef.current = onZoomChange;
  }, [onZoomChange]);

  useEffect(() => {
    onZoomChangeRef.current?.(zoomFromCamZ(zoomStateRef.current.z));
  }, []);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const zoomState = zoomStateRef.current;

    const emitZoom = () => {
      onZoomChangeRef.current?.(zoomFromCamZ(zoomState.z));
      invalidateRef.current?.();
    };

    const zTo = gsap.quickTo(zoomState, "z", {
      duration: VIEW_ZOOM_DURATION,
      ease: VIEW_ZOOM_EASE,
      onUpdate: emitZoom,
    });

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();

      const nextTarget = Math.min(
        CAM_Z_MAX,
        Math.max(
          CAM_Z_MIN,
          targetZRef.current + event.deltaY * VIEW_ZOOM_WHEEL_SENS,
        ),
      );
      targetZRef.current = nextTarget;

      if (prefersReducedMotion()) {
        gsap.killTweensOf(zoomState);
        zoomState.z = nextTarget;
        emitZoom();
        return;
      }

      zTo(nextTarget);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      gsap.killTweensOf(zoomState);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className={cn("h-full min-h-0 w-full", className)}
      style={{ cursor }}
    >
      <Canvas
        shadows={!preview}
        dpr={
          preview
            ? ([1, 1.25] as [number, number])
            : ([1, 1.75] as [number, number])
        }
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
            zoomStateRef={zoomStateRef}
            spinQuatRef={spinQuatRef}
            offsetX={offsetX}
            preview={preview}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
