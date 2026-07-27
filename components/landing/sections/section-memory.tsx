"use client";

import Image from "next/image";
import { X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { gsap } from "@/lib/gsap-setup";
import { useSectionMemoryPortalAnimation } from "../use-section-memory-portal-animation";

type MemoryCard = {
  id: string;
  label: string;
  title: string;
  detail: string;
  motif: string;
  pattern: string;
  x: number;
  y: number;
  rotation: number;
};

const MEMORY_CARDS: MemoryCard[] = [
  {
    id: "vow",
    label: "Vow",
    title: "A private promise",
    detail: "A handwritten note, a voice memo, and the first words kept for the one who unlocks it.",
    motif: "Note",
    pattern: "bg-[radial-gradient(circle_at_20%_24%,rgba(220,201,160,0.34),transparent_34%),linear-gradient(135deg,rgba(255,255,255,0.16),rgba(26,39,42,0.2))]",
    x: 1510, y: 1450, rotation: 0,
  },
  {
    id: "date",
    label: "Date",
    title: "The day remembered",
    detail: "Anniversary details, places, and gentle traces arranged like a keepsake invitation.",
    motif: "Calendar",
    pattern: "bg-[linear-gradient(90deg,rgba(201,173,122,0.14)_1px,transparent_1px),linear-gradient(180deg,rgba(201,173,122,0.12)_1px,transparent_1px),linear-gradient(160deg,rgba(255,255,255,0.08),rgba(14,24,27,0.25))] [background-size:26px_26px,26px_26px,100%_100%]",
    x: 2020, y: 1330, rotation: 0,
  },
  {
    id: "bloom",
    label: "Bloom",
    title: "Biometric florals",
    detail: "Fingerprint, pulse, and waveform lines blooming around the memory card design.",
    motif: "Bloom",
    pattern: "bg-[radial-gradient(ellipse_at_72%_26%,rgba(142,221,232,0.25),transparent_38%),radial-gradient(ellipse_at_28%_72%,rgba(220,201,160,0.18),transparent_40%),linear-gradient(145deg,rgba(255,255,255,0.12),rgba(14,30,34,0.32))]",
    x: 2440, y: 1510, rotation: 0,
  },
  {
    id: "secret",
    label: "Secret",
    title: "Unlocked for one",
    detail: "A hidden page opens only with the private key carried by the ring.",
    motif: "Key",
    pattern: "bg-[linear-gradient(115deg,rgba(23,56,68,0.3),transparent_38%),radial-gradient(circle_at_70%_66%,rgba(201,173,122,0.26),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.1),rgba(10,18,20,0.38))]",
    x: 1360, y: 1850, rotation: 0,
  },
  {
    id: "voice",
    label: "Voice",
    title: "A saved waveform",
    detail: "Soft audio lines become a private visual pulse around the message.",
    motif: "Wave",
    pattern: "bg-[repeating-linear-gradient(90deg,rgba(177,229,238,0.14)_0_2px,transparent_2px_13px),linear-gradient(145deg,rgba(255,255,255,0.1),rgba(13,31,35,0.34))]",
    x: 1840, y: 1740, rotation: 0,
  },
  {
    id: "place",
    label: "Place",
    title: "Where it began",
    detail: "A tiny map, coordinates, and the room the memory first belonged to.",
    motif: "Map",
    pattern: "bg-[radial-gradient(circle_at_30%_38%,rgba(184,224,230,0.4)_0_2px,transparent_3px),radial-gradient(circle_at_70%_58%,rgba(201,173,122,0.32)_0_2px,transparent_3px),linear-gradient(135deg,rgba(255,255,255,0.1),rgba(18,31,30,0.32))]",
    x: 2310, y: 1900, rotation: 0,
  },
  {
    id: "pulse",
    label: "Pulse",
    title: "Held in rhythm",
    detail: "Heartbeat, fingerprint arcs, and light marks arranged as a living keepsake.",
    motif: "Pulse",
    pattern: "bg-[linear-gradient(120deg,transparent_0%,rgba(142,221,232,0.22)_34%,transparent_62%),radial-gradient(circle_at_50%_50%,rgba(220,201,160,0.2),transparent_42%),linear-gradient(180deg,rgba(255,255,255,0.12),rgba(18,34,37,0.35))]",
    x: 1600, y: 2180, rotation: 0,
  },
  {
    id: "trace",
    label: "Trace",
    title: "The shape of touch",
    detail: "A fingerprint becomes an abstract line — recognisable only to the hands that know it.",
    motif: "Print",
    pattern: "bg-[radial-gradient(ellipse_at_38%_42%,rgba(201,173,122,0.28),transparent_30%),repeating-radial-gradient(ellipse_at_48%_46%,transparent_0_8px,rgba(177,229,238,0.1)_9px_10px),linear-gradient(160deg,rgba(255,255,255,0.1),rgba(12,26,29,0.36))]",
    x: 2090, y: 2100, rotation: 0,
  },
  {
    id: "letter",
    label: "Letter",
    title: "Words kept close",
    detail: "The longer version of a promise, held for the moment it needs to be read.",
    motif: "Script",
    pattern: "bg-[repeating-linear-gradient(0deg,transparent_0_26px,rgba(220,201,160,0.1)_27px_28px),linear-gradient(145deg,rgba(255,255,255,0.12),rgba(22,30,30,0.35))]",
    x: 820, y: 1120, rotation: 0,
  },
  {
    id: "orbit",
    label: "Orbit",
    title: "A familiar place",
    detail: "Coordinates, a room, and the route back to the beginning.",
    motif: "Map",
    pattern: "bg-[radial-gradient(circle_at_26%_38%,rgba(201,173,122,0.24)_0_2px,transparent_3px),radial-gradient(circle_at_75%_66%,rgba(177,229,238,0.22)_0_2px,transparent_3px),linear-gradient(135deg,rgba(255,255,255,0.1),rgba(15,28,31,0.36))]",
    x: 2900, y: 1210, rotation: 0,
  },
  {
    id: "still",
    label: "Still",
    title: "One quiet frame",
    detail: "A small image and the exact light in which it became important.",
    motif: "Image",
    pattern: "bg-[radial-gradient(ellipse_at_70%_22%,rgba(220,201,160,0.25),transparent_34%),linear-gradient(150deg,rgba(255,255,255,0.12),rgba(16,35,37,0.42))]",
    x: 940, y: 2530, rotation: 0,
  },
  {
    id: "echo",
    label: "Echo",
    title: "A voice returns",
    detail: "The waveform remains, even after the room has gone quiet.",
    motif: "Audio",
    pattern: "bg-[repeating-linear-gradient(90deg,rgba(177,229,238,0.14)_0_2px,transparent_2px_10px),linear-gradient(140deg,rgba(255,255,255,0.1),rgba(12,29,33,0.4))]",
    x: 2840, y: 2420, rotation: 0,
  },
];

const EASE = "power3.inOut";
const BOARD_COLUMNS = 9;
const BOARD_ROWS = 5;
const BOARD_CARD_POSITIONS = Array.from(
  { length: BOARD_COLUMNS * BOARD_ROWS },
  (_, index) => {
    const column = index % BOARD_COLUMNS;
    const row = Math.floor(index / BOARD_COLUMNS);
    return {
      x: 80 + column * 370 + (row % 2) * 46,
      y: 140 + row * 380 + ((column * 53) % 82),
    };
  },
);
const BOARD_CARDS = BOARD_CARD_POSITIONS.map((position, index) => {
  const template = MEMORY_CARDS[index % MEMORY_CARDS.length];
  return {
    ...template,
    ...position,
    id: `${template.id}-${index + 1}`,
  };
});
const CARD_WIDTH = 320;
const CARD_HEIGHT = 300;
const BOARD_CONTENT_BOUNDS = BOARD_CARDS.reduce(
  (bounds, card) => ({
    left: Math.min(bounds.left, card.x),
    top: Math.min(bounds.top, card.y),
    right: Math.max(bounds.right, card.x + CARD_WIDTH),
    bottom: Math.max(bounds.bottom, card.y + CARD_HEIGHT),
  }),
  {
    left: Number.POSITIVE_INFINITY,
    top: Number.POSITIVE_INFINITY,
    right: Number.NEGATIVE_INFINITY,
    bottom: Number.NEGATIVE_INFINITY,
  },
);

function clampBoardPosition(x: number, y: number) {
  const minX = Math.min(
    -BOARD_CONTENT_BOUNDS.left,
    window.innerWidth - BOARD_CONTENT_BOUNDS.right,
  );
  const maxX = -BOARD_CONTENT_BOUNDS.left;
  const minY = Math.min(
    -BOARD_CONTENT_BOUNDS.top,
    window.innerHeight - BOARD_CONTENT_BOUNDS.bottom,
  );
  const maxY = -BOARD_CONTENT_BOUNDS.top;

  return {
    x: gsap.utils.clamp(minX, maxX, x),
    y: gsap.utils.clamp(minY, maxY, y),
  };
}

function getExpandedCardBox() {
  const rootFontSize = Number.parseFloat(
    window.getComputedStyle(document.documentElement).fontSize,
  );
  const width = Math.min(600, window.innerWidth - 32);
  const height = Math.min(
    window.innerHeight * 0.8,
    rootFontSize * 48,
    window.innerHeight - 32,
  );

  return {
    left: (window.innerWidth - width) / 2,
    top: (window.innerHeight - height) / 2,
    width,
    height,
  };
}

function MemoryCardFace({ card, expanded = false }: { card: MemoryCard; expanded?: boolean }) {
  return (
    <>
      <div className="pointer-events-none absolute inset-3 rounded-xl border border-white/15" />
      <div className="relative z-10 flex h-full flex-col p-6">
        <div className="flex items-start justify-between gap-4">
          <p className="font-sans text-[10px] tracking-[0.34em] text-[#dcc695]/80 uppercase">
            {card.label}
          </p>
          <span className="rounded-md border border-[#dcc695]/25 bg-[#dcc695]/10 px-2.5 py-1 font-sans text-[9px] tracking-[0.18em] text-[#e7d5ad]/75 uppercase">
            {card.motif}
          </span>
        </div>
        <div className="mt-auto">
          <div className="h-px w-14 bg-linear-to-r from-[#d4b677]/70 to-transparent" />
          <h3 className="mt-5 max-w-[11ch] font-serif text-[clamp(1.8rem,2.8vw,2.6rem)] leading-[0.92] font-medium tracking-normal text-[#f7f2e7]">
            {card.title}
          </h3>
          <p className="mt-4 max-w-120 font-sans text-sm leading-relaxed text-[#dae5e4]/64">
            {card.detail}
          </p>
          {expanded && (
            <div className="mt-8 border-t border-white/10 pt-6">
              <p className="font-serif text-lg leading-relaxed text-[#f2eee6]/78 italic">
                This private page is held behind your ring&apos;s Secret. Keep a
                voice, a place, or the small detail that makes this memory yours.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3 font-sans text-[10px] tracking-[0.2em] text-[#d9c18e]/65 uppercase">
                <span>Private archive</span>
                <span className="text-right">01 / 01</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function SectionMemory() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<string, HTMLDivElement>());
  const pushedCardIdsRef = useRef<string[]>([]);
  const dragRef = useRef({ active: false, moved: false, x: 0, y: 0 });
  const panRef = useRef({ x: -1450, y: -1050 });
  const scrollFloatFrameRef = useRef<number | null>(null);
  const activeCloneRef = useRef<HTMLElement | null>(null);
  const hiddenOriginRef = useRef<HTMLElement | null>(null);
  const transitioningRef = useRef(false);
  const [activeCard, setActiveCard] = useState<MemoryCard | null>(null);

  useSectionMemoryPortalAnimation(sectionRef);

  const setBoardPosition = useCallback((x: number, y: number) => {
    const nextPosition = clampBoardPosition(x, y);
    panRef.current = nextPosition;
    if (boardRef.current) {
      gsap.set(boardRef.current, { ...nextPosition, force3D: true });
    }
  }, []);

  const floatNearbyCards = useCallback((direction: number) => {
    if (scrollFloatFrameRef.current !== null) return;
    scrollFloatFrameRef.current = requestAnimationFrame(() => {
      scrollFloatFrameRef.current = null;
      const { x, y } = panRef.current;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const visibleCards = BOARD_CARDS.filter(
        (card) =>
          card.x + x > -360 &&
          card.x + x < viewportWidth + 80 &&
          card.y + y > -320 &&
          card.y + y < viewportHeight + 80,
      );

      visibleCards.forEach((card, index) => {
        const element = cardRefs.current.get(card.id);
        if (!element) return;
        gsap.killTweensOf(element, "y");
        gsap.to(element, {
          y: (index % 2 === 0 ? -1 : 1) * (2.5 + Math.min(Math.abs(direction), 12) * 0.06),
          duration: 0.85,
          ease: "sine.inOut",
          yoyo: true,
          repeat: 1,
          overwrite: "auto",
        });
      });
    });
  }, []);

  useEffect(() => {
    setBoardPosition(panRef.current.x, panRef.current.y);
    const clampOnResize = () => {
      setBoardPosition(panRef.current.x, panRef.current.y);
    };
    window.addEventListener("resize", clampOnResize);

    return () => {
      window.removeEventListener("resize", clampOnResize);
      if (scrollFloatFrameRef.current !== null) {
        cancelAnimationFrame(scrollFloatFrameRef.current);
      }
      if (activeCloneRef.current) {
        gsap.killTweensOf(activeCloneRef.current);
        activeCloneRef.current.remove();
        activeCloneRef.current = null;
      }
      if (hiddenOriginRef.current) {
        hiddenOriginRef.current.style.visibility = "";
        hiddenOriginRef.current = null;
      }
    };
  }, [setBoardPosition]);

  const animateClone = useCallback((
    source: HTMLElement,
    from: DOMRect,
    to: { left: number; top: number; width: number; height: number },
    onComplete: () => void,
  ) => {
    const clone = source.cloneNode(true) as HTMLElement;
    clone.setAttribute("aria-hidden", "true");
    clone.style.cssText = [
      "position:fixed",
      `left:${from.left}px`,
      `top:${from.top}px`,
      `width:${from.width}px`,
      `height:${from.height}px`,
      "margin:0",
      "z-index:100",
      "pointer-events:none",
      "transform:none",
      "transform-origin:0 0",
      "transition:none",
      "will-change:transform",
    ].join(";");
    document.body.appendChild(clone);
    clone.scrollTop = source.scrollTop;
    source.style.visibility = "hidden";
    activeCloneRef.current = clone;

    gsap.to(clone, {
      x: to.left - from.left,
      y: to.top - from.top,
      scaleX: to.width / from.width,
      scaleY: to.height / from.height,
      duration: 0.68,
      ease: EASE,
      force3D: true,
      onComplete: () => {
        onComplete();
        clone.remove();
        if (activeCloneRef.current === clone) {
          activeCloneRef.current = null;
        }
      },
    });
  }, []);

  const openCard = (card: MemoryCard, element: HTMLElement) => {
    if (activeCard || transitioningRef.current || dragRef.current.moved) return;
    transitioningRef.current = true;
    hiddenOriginRef.current = element;
    const rect = element.getBoundingClientRect();
    const {
      left: targetLeft,
      top: targetTop,
      width,
      height,
    } = getExpandedCardBox();
    const targetCenterX = targetLeft + width / 2;
    const targetCenterY = targetTop + height / 2;
    const pushedIds: string[] = [];

    cardRefs.current.forEach((nearbyCard, id) => {
      if (id === card.id) return;
      gsap.killTweensOf(nearbyCard);
      gsap.set(nearbyCard, { x: 0, y: 0 });
      const nearbyRect = nearbyCard.getBoundingClientRect();
      const overlapsTarget =
        nearbyRect.right > targetLeft - 24 &&
        nearbyRect.left < targetLeft + width + 24 &&
        nearbyRect.bottom > targetTop - 24 &&
        nearbyRect.top < targetTop + height + 24;
      if (!overlapsTarget) return;

      const deltaX = nearbyRect.left + nearbyRect.width / 2 - targetCenterX;
      const deltaY = nearbyRect.top + nearbyRect.height / 2 - targetCenterY;
      const requiredX = width / 2 + nearbyRect.width / 2 + 36 - Math.abs(deltaX);
      const requiredY = height / 2 + nearbyRect.height / 2 + 36 - Math.abs(deltaY);
      const moveHorizontally = requiredX <= requiredY;
      const direction = moveHorizontally
        ? Math.sign(deltaX || (id > card.id ? 1 : -1))
        : Math.sign(deltaY || (id > card.id ? 1 : -1));

      pushedIds.push(id);
      gsap.to(nearbyCard, {
        x: moveHorizontally ? direction * Math.max(requiredX, 0) : 0,
        y: moveHorizontally ? 0 : direction * Math.max(requiredY, 0),
        duration: 0.68,
        ease: EASE,
        overwrite: "auto",
      });
    });
    pushedCardIdsRef.current = pushedIds;

    animateClone(
      element,
      rect,
      { left: targetLeft, top: targetTop, width, height },
      () => {
        flushSync(() => setActiveCard(card));
        transitioningRef.current = false;
      },
    );
  };

  const closeCard = () => {
    if (!activeCard || transitioningRef.current) return;
    transitioningRef.current = true;
    const origin = canvasRef.current?.querySelector<HTMLElement>(
      `[data-memory-card-id="${activeCard.id}"]`,
    );
    if (!origin) {
      setActiveCard(null);
      transitioningRef.current = false;
      return;
    }
    const rect = origin.getBoundingClientRect();
    const source = document.querySelector<HTMLElement>("[data-memory-expanded-card]");
    if (!source) {
      setActiveCard(null);
      origin.style.visibility = "";
      hiddenOriginRef.current = null;
      transitioningRef.current = false;
      return;
    }
    const expandedRect = source.getBoundingClientRect();
    pushedCardIdsRef.current.forEach((id) => {
      const nearbyCard = cardRefs.current.get(id);
      if (!nearbyCard) return;
      gsap.to(nearbyCard, {
        x: 0,
        y: 0,
        duration: 0.62,
        ease: EASE,
        overwrite: "auto",
      });
    });
    pushedCardIdsRef.current = [];
    animateClone(
      source,
      expandedRect,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      () => {
        flushSync(() => setActiveCard(null));
        origin.style.visibility = "";
        hiddenOriginRef.current = null;
        transitioningRef.current = false;
      },
    );
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (
      activeCard ||
      transitioningRef.current ||
      !sectionRef.current?.classList.contains("memory-canvas-ready")
    )
      return;
    dragRef.current = { active: true, moved: false, x: event.clientX, y: event.clientY };
    if (!(event.target as HTMLElement).closest("[data-memory-card-id]")) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (
      !dragRef.current.active ||
      activeCard ||
      transitioningRef.current ||
      !sectionRef.current?.classList.contains("memory-canvas-ready")
    )
      return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 14) dragRef.current.moved = true;
    dragRef.current.x = event.clientX;
    dragRef.current.y = event.clientY;
    const current = panRef.current;
    setBoardPosition(current.x + dx, current.y + dy);
    floatNearbyCards(dx + dy);
  };

  const stopDragging = () => {
    dragRef.current.active = false;
    window.setTimeout(() => {
      dragRef.current.moved = false;
    }, 0);
  };

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (
      activeCard ||
      transitioningRef.current ||
      !sectionRef.current?.classList.contains("memory-canvas-ready")
    )
      return;
    const distance = event.shiftKey
      ? event.deltaX || event.deltaY
      : event.deltaY || event.deltaX;
    const nextX = clampBoardPosition(
      panRef.current.x - distance,
      panRef.current.y,
    ).x;
    if (nextX === panRef.current.x && distance !== 0) return;
    event.preventDefault();
    setBoardPosition(nextX, panRef.current.y);
    floatNearbyCards(distance);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && activeCard) {
        document.querySelector<HTMLButtonElement>("[data-memory-close]")?.click();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCard]);

  return (
    <section
      ref={sectionRef}
      id="memory"
      className="section-memory-portal relative z-20 -mt-px h-[480svh] overflow-clip bg-[#050606]"
      aria-label="BioRing memory card portal"
    >
      <div className="memory-portal-pin sticky top-0 h-svh min-h-svh overflow-hidden bg-[#050606]">
        <div className="memory-process-echo pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_28%,rgba(220,201,160,0.2),transparent_26%),radial-gradient(circle_at_82%_58%,rgba(142,221,232,0.22),transparent_34%),radial-gradient(ellipse_at_50%_42%,rgba(238,250,253,0.11),transparent_48%),linear-gradient(135deg,#07151a_0%,#16303a_42%,#071012_100%)]" />
        <div className="memory-white-wash pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(219,249,255,0.72),rgba(255,255,255,0.96)_44%,#ffffff_74%)] opacity-0" />
        <div className="memory-portal-field absolute inset-0 flex items-center justify-center perspective-[1400px]">
          <div className="memory-portal-visual relative aspect-video w-[min(150vw,62rem)] origin-center will-change-transform md:w-[min(112vw,76rem)]">
            <div className="memory-portal-core absolute top-1/2 left-1/2 z-10 aspect-square w-[31.6%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[radial-gradient(circle_at_42%_32%,#ffffff_0%,#f7fdff_42%,#d8f4fb_72%,#b8e6f0_100%)] opacity-0 shadow-[inset_0_0_42px_rgba(84,177,194,0.2),0_0_80px_rgba(128,219,235,0.24)]">
              <div className="memory-portal-text-track absolute top-1/2 left-0 flex w-[235%] -translate-y-1/2 items-center justify-center will-change-transform">
                <span className="memory-portal-text block whitespace-nowrap font-serif text-[clamp(1.45rem,4.6vw,4.4rem)] leading-none font-medium tracking-normal text-[#163844] opacity-0">
                  Your memory card
                </span>
              </div>
            </div>
            <Image src="/image/memory-portal-ring.png" alt="" fill priority sizes="(max-width: 768px) 150vw, 76rem" className="memory-portal-ring relative z-20 object-contain drop-shadow-[0_34px_70px_rgba(0,0,0,0.42)] will-change-transform" />
            <div className="memory-ring-aura pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[45%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-ring-accent/18 opacity-0 shadow-[0_0_120px_rgba(220,201,160,0.22)]" />
          </div>
        </div>

        <div className="memory-exit-glow pointer-events-none absolute inset-x-0 bottom-[-18%] h-[40%] bg-[radial-gradient(ellipse_at_50%_100%,rgba(186,235,243,0.55),transparent_70%)] opacity-0" />

        <div
          className="memory-canvas-stage absolute inset-0 z-30 overflow-hidden bg-[#080d0e] opacity-0"
          style={{
            borderRadius: "50% / 5%",
            boxShadow:
              "inset 0 38px 70px rgba(255,255,255,0.07), inset 0 -48px 80px rgba(0,0,0,0.48), 0 26px 60px rgba(0,0,0,0.4)",
          }}
        >
          <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.12),transparent_34%),radial-gradient(circle_at_center,transparent_48%,rgba(2,5,6,0.22)_100%)]" />
          <div className="pointer-events-none absolute right-5 bottom-6 z-20 rounded-full border border-white/10 bg-[#0a1213]/70 px-4 py-2 text-right shadow-lg backdrop-blur-md sm:right-8">
            <p className="font-sans text-[10px] tracking-[0.38em] text-[#d9c18e]/70 uppercase">Memory archive</p>
            <p className="mt-1 font-serif text-sm text-white/55 italic">Drag or scroll sideways · select a card to open</p>
          </div>
          <div
            ref={canvasRef}
            data-lenis-prevent
            className={`h-full w-full touch-none select-none ${activeCard ? "cursor-default" : "cursor-grab active:cursor-grabbing"}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={stopDragging}
            onPointerCancel={stopDragging}
            onWheel={onWheel}
          >
            <div
              ref={boardRef}
              className="relative h-1000 w-1000 will-change-transform"
            >
              <div className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(rgba(217,193,142,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(217,193,142,0.07)_1px,transparent_1px)] bg-size-[120px_120px] opacity-30" />
              {BOARD_CARDS.map((card) => (
                <div
                  key={card.id}
                  ref={(element) => {
                    if (element) cardRefs.current.set(card.id, element);
                    else cardRefs.current.delete(card.id);
                  }}
                  className="absolute z-10 h-75 w-80 will-change-transform"
                  style={{ left: card.x, top: card.y, transform: `rotate(${card.rotation}deg)` } as CSSProperties}
                  onPointerEnter={(event) => {
                    gsap.to(event.currentTarget, {
                      y: -5,
                      duration: 0.7,
                      ease: "sine.out",
                      overwrite: "auto",
                    });
                  }}
                  onPointerLeave={(event) => {
                    gsap.to(event.currentTarget, {
                      y: 0,
                      duration: 0.9,
                      ease: "sine.inOut",
                      overwrite: "auto",
                    });
                  }}
                >
                  <button
                    type="button"
                    data-memory-card-id={card.id}
                    onClick={(event) => openCard(card, event.currentTarget)}
                    className={`group h-full w-full overflow-hidden rounded-2xl border border-white/12 bg-[#142022]/95 text-left shadow-[0_24px_60px_rgba(0,0,0,0.36)] transition-[transform,box-shadow,opacity] duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] hover:-translate-y-2 hover:scale-[1.02] hover:shadow-[0_36px_80px_rgba(0,0,0,0.56)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d9c18e] ${card.pattern} ${activeCard?.id === card.id ? "opacity-0" : ""}`}
                  >
                    <MemoryCardFace card={card} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {activeCard &&
        createPortal(
          <div className="fixed inset-0 z-90 flex items-center justify-center p-4">
            <button type="button" aria-label="Close memory card" className="absolute inset-0 cursor-default bg-black/25 backdrop-blur-[1px]" onClick={closeCard} />
            <article data-memory-expanded-card className={`relative z-10 h-[min(80svh,48rem)] w-full max-w-150 overflow-y-auto rounded-3xl border border-white/16 bg-[#142022] shadow-[0_40px_120px_rgba(0,0,0,0.7)] ${activeCard.pattern}`}>
              <button type="button" data-memory-close onClick={closeCard} className="absolute top-5 right-5 z-20 rounded-full border border-white/15 bg-black/20 p-2 text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="Close memory card">
                <X className="size-4" />
              </button>
              <MemoryCardFace card={activeCard} expanded />
            </article>
          </div>,
          document.body,
        )}
    </section>
  );
}
