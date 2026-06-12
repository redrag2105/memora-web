/**

 * Ring 3D Config — chỉnh kích cỡ & vị trí nhẫn tại đây

 * =====================================================

 *

 * HERO_RING  → nhẫn scroll-pinned (kiến trúc giống IotKit cũ)

 * SHOWCASE_RING → nhẫn trong khung Interactive 3D

 */

/** Nhẫn scroll-pinned ở Hero — pattern IotKit */

export const HERO_RING = {
  /** Scale geometry trong SceneContainer (sau normalize) */

  meshScale: 3,

  /** Vị trí mount trên orchestrator */

  position: [8, 0, 0] as [number, number, number],

  /** Y=π/2: nhẫn đứng dọc (mặt phẳng YZ), viên đá hướng +Y */

  initialRotation: [0, Math.PI / 2, 0] as [number, number, number],

  floatSpeed: 1.2,

  floatAmount: 0.12,

  floatTiltSpeed: 0.5,

  floatTiltAmount: 0.03,

  rotationSpeed: 0.35,

  /** GSAP scroll timeline — outer group (OrchidPal / IotKit) */

  scroll: {
    /** Nhỏ khi vừa bay ra (scale SceneContainer) */
    scaleStart: 0.1,

    scaleShrink: 0.26,

    scaleHidden: 0,

    scaleReappear: 0.85,

    positionStart: { x: 7, y: 0, z: 0 },

    positionMid: { x: 2.2, y: 0, z: 0.4 },

    positionEnd: { x: 0.5, y: 0.8, z: -0.8 },

    positionReappear: { x: -2.2, y: 0, z: 0.4 },

    rotationStart: { x: 0, y: 0, z: 0 },

    rotationMid: { y: 0.35 },

    rotationEnd: { y: Math.PI * 0.95 },

    rotationReappear: { x: 0.12, y: Math.PI * 2 + 0.4, z: 0 },

    /** Sau 3 lần cuộn — giữ cố định đến hết pin */

    positionHold: { x: 2.2, y: 0, z: 0.4 },

    rotationHold: { y: 0.35 },

    /** To dần khi scroll xuống (scale SceneContainer) */
    scaleHold: 3.2,
  },
} as const;

/** Progress 0→1 từ GSAP scroll — RingModel đọc mỗi frame để scale */
export const heroScrollState = { progress: 0 };

/** Hero 3D — ~3 notch cuộn chuột rồi model đứng yên */

export const HERO_3D_SCROLL = {
  wheelStepPx: 120,

  animateScrolls: 3,
} as const;

export function getHero3dScrollDistance() {
  return HERO_3D_SCROLL.wheelStepPx * HERO_3D_SCROLL.animateScrolls;
}

/** Nhẫn trong khung Ring Showcase */

export const SHOWCASE_RING = {
  meshScale: 1.2,

  position: [0, 0, 0] as [number, number, number],

  initialRotation: [Math.PI / 2 + 0.15, 0.6, 0] as [number, number, number],

  rotationSpeed: 0.15,

  floatSpeed: 0.9,

  floatAmount: 0.04,

  camera: {
    position: [0, 0.2, 5.2] as [number, number, number],

    fov: 42,
  },

  orbit: {
    minDistance: 2.8,

    maxDistance: 8,

    autoRotateSpeed: 0.6,
  },
} as const;

/** Scroll scrub — số càng cao càng mượt (giây “đuổi theo” cuộn) */

export const SCROLL_SMOOTH = {
  video: 1.25,

  memoryHorizontal: 2,

  hero3d: 2.5,
} as const;
