"use client";

import { memo, useRef, useCallback, useEffect, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { cn } from "@/lib/utils";

// ============================================================================
// TYPES
// ============================================================================
export interface QuickAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  accentColor: string;
  onClick?: () => void;
}

export interface QuickActionsGridProps {
  actions: QuickAction[];
  title?: string;
  columns?: 2 | 3 | 4;
  className?: string;
  animateOnMount?: boolean;
}

// ============================================================================
// TOUCH DETECTION HOOK
// ============================================================================
const useTouchDevice = () => {
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      setIsTouch(
        "ontouchstart" in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia("(pointer: coarse)").matches
      );
    };
    checkTouch();
    // Re-check on resize for hybrid devices
    window.addEventListener("resize", checkTouch);
    return () => window.removeEventListener("resize", checkTouch);
  }, []);

  return isTouch;
};

// ============================================================================
// HOVER ANIMATION HOOK - Subtle, elegant interactions
// ============================================================================
const useQuickActionHover = (isTouchDevice: boolean) => {
  const { contextSafe } = useGSAP();

  const handleMouseEnter = contextSafe((element: HTMLElement, _accentColor: string) => {
    // Skip hover animations on touch devices
    if (isTouchDevice) return;

    gsap.killTweensOf(element);
    
    // Ensure element is fully visible (fixes blur during entrance)
    gsap.set(element, { autoAlpha: 1, filter: "blur(0px)" });

    const shimmer = element.querySelector(".action-shimmer") as HTMLElement;

    // Subtle lift without glow - elegant and refined
    gsap.to(element, {
      y: -2,
      boxShadow: "0 4px 12px -4px rgba(0, 0, 0, 0.1)",
      duration: 0.25,
      ease: "power3.out",
      force3D: true,
    });

    if (shimmer) {
      gsap.fromTo(
        shimmer,
        { x: "-100%", opacity: 0.4 },
        { x: "100%", opacity: 0, duration: 0.5, ease: "power2.out" }
      );
    }
  });

  const handleMouseLeave = contextSafe((element: HTMLElement) => {
    // Skip hover animations on touch devices
    if (isTouchDevice) return;

    gsap.killTweensOf(element);

    gsap.to(element, {
      y: 0,
      boxShadow: "0 0 0 0px transparent",
      duration: 0.2,
      ease: "power2.out",
      force3D: true,
      onComplete: () => {
        gsap.set(element, { clearProps: "y,boxShadow,filter,transform" });
      },
    });
  });

  return { handleMouseEnter, handleMouseLeave };
};

// ============================================================================
// QUICK ACTION TILE - Touch-friendly with larger tap targets on mobile
// ============================================================================
interface QuickActionTileProps {
  id: string;
  label: string;
  icon: React.ReactNode;
  accentColor: string;
  onClick?: () => void;
  isTouchDevice: boolean;
}

const QuickActionTile = memo(function QuickActionTile({
  id,
  label,
  icon,
  accentColor,
  onClick,
  isTouchDevice,
}: QuickActionTileProps) {
  const { handleMouseEnter, handleMouseLeave } = useQuickActionHover(isTouchDevice);

  return (
    <button
      data-action-id={id}
      onClick={onClick}
      onMouseEnter={(e) => handleMouseEnter(e.currentTarget, accentColor)}
      onMouseLeave={(e) => handleMouseLeave(e.currentTarget)}
      className={cn(
        "action-tile group relative flex flex-col items-center gap-2.5 rounded-xl cursor-pointer overflow-hidden will-change-transform transition-colors duration-200 invisible",
        "border border-ink/6 bg-paper/80 backdrop-blur-sm hover:bg-paper",
        // Responsive padding: larger tap targets on mobile
        "px-3 py-4 sm:px-4 sm:py-4",
        // Active state for touch feedback
        "active:scale-[0.98] active:bg-paper/90"
      )}
    >
      {/* Shimmer overlay */}
      <div
        className="action-shimmer absolute inset-0 bg-linear-to-r from-transparent via-white/20 to-transparent pointer-events-none"
        style={{ transform: "translateX(-100%)" }}
      />

      {/* Icon container */}
      <div
        className="relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-200"
        style={{
          backgroundColor: accentColor.replace("0.8", "0.1"),
          color: accentColor.replace("0.8", "1"),
        }}
      >
        {icon}
      </div>

      {/* Label */}
      <span className="text-[13px] font-medium text-ink/80 group-hover:text-ink transition-colors duration-200">
        {label}
      </span>
    </button>
  );
});

// ============================================================================
// QUICK ACTIONS GRID - Props-driven, role-agnostic
// ============================================================================
export const QuickActionsGrid = memo(function QuickActionsGrid({
  actions,
  title = "Quick Actions",
  columns = 4,
  className,
  animateOnMount = true,
}: QuickActionsGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);
  const isTouchDevice = useTouchDevice();

  useGSAP(
    () => {
      if (hasAnimated.current || !animateOnMount) return;

      const tiles = containerRef.current?.querySelectorAll(".action-tile");
      if (!tiles || tiles.length === 0) return;

      hasAnimated.current = true;

      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion) {
        gsap.set(tiles, { autoAlpha: 1, y: 0 });
        return;
      }

      // Reduced animation distance on mobile/touch devices
      const yDistance = isTouchDevice ? 10 : 15;
      const duration = isTouchDevice ? 0.35 : 0.45;

      gsap.fromTo(
        tiles,
        { autoAlpha: 0, y: yDistance },
        {
          autoAlpha: 1,
          y: 0,
          duration,
          ease: "power3.out",
          stagger: 0.06,
          delay: 0.25,
          force3D: true,
        }
      );
    },
    { scope: containerRef, dependencies: [isTouchDevice] }
  );

  const gridColsClass = {
    2: "grid-cols-2",
    3: "grid-cols-2 sm:grid-cols-3",
    4: "grid-cols-2 sm:grid-cols-4",
  }[columns];

  return (
    <div className={cn("quick-actions-container", className)}>
      {title && (
        <div className="flex items-center mb-3">
          <h3 className="text-sm font-semibold tracking-tight text-ink">{title}</h3>
        </div>
      )}

      <div
        ref={containerRef}
        className={cn(
          "grid gap-2 p-1.5 rounded-2xl border border-ink/4 bg-paper-dark/50 backdrop-blur-sm",
          gridColsClass
        )}
      >
        {actions.map((action) => (
          <QuickActionTile
            key={action.id}
            id={action.id}
            label={action.label}
            icon={action.icon}
            accentColor={action.accentColor}
            onClick={action.onClick}
            isTouchDevice={isTouchDevice}
          />
        ))}
      </div>
    </div>
  );
});

// ============================================================================
// PRESET ACTION ICONS - Reusable across roles
// ============================================================================
export const ActionIcons = {
  addProduct: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  ),
  generateKey: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  newInvoice: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  addCustomer: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="7" r="4" />
      <path d="M19 8v6M22 11h-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  addPlant: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M12 22V8m0 0c-3 0-7 2-7 5.5S12 8 12 8zm0 0c3 0 7 2 7 5.5S12 8 12 8z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 8c0-3.5 3-6 6-6-3 0-6 2.5-6 6zm0 0c0-3.5-3-6-6-6 3 0 6 2.5 6 6z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  scheduleConsult: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  viewReports: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M18 20V10M12 20V4M6 20v-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  settings: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  ),
};

// ============================================================================
// PRESET ACCENT COLORS - Harmonized orchid-based palette
// ============================================================================
export const AccentColors = {
  orchid: "rgba(159, 95, 128, 0.85)",      // Primary orchid-main
  orchidDeep: "rgba(88, 44, 77, 0.85)",    // Deep orchid
  sage: "rgba(58, 90, 64, 0.85)",          // Muted green (ink-light)
  clay: "rgba(150, 120, 100, 0.85)",       // Warm clay tone
  slate: "rgba(71, 85, 105, 0.85)",        // Soft slate blue-gray
  stone: "rgba(120, 113, 108, 0.85)",      // Warm stone gray
  // Legacy aliases (subdued versions)
  indigo: "rgba(88, 44, 77, 0.85)",        // Maps to orchidDeep
  green: "rgba(58, 90, 64, 0.85)",         // Maps to sage
  orange: "rgba(150, 120, 100, 0.85)",     // Maps to clay
  blue: "rgba(71, 85, 105, 0.85)",         // Maps to slate
  purple: "rgba(159, 95, 128, 0.85)",      // Maps to orchid
  emerald: "rgba(58, 90, 64, 0.85)",       // Maps to sage
  cyan: "rgba(71, 85, 105, 0.85)",         // Maps to slate
  red: "rgba(159, 95, 128, 0.85)",         // Maps to orchid
  amber: "rgba(150, 120, 100, 0.85)",      // Maps to clay
};
