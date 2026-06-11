"use client";

import { memo, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Plus,
  Key,
  FileText,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { gsap, useGSAP, prefersReducedMotion } from "@/lib/gsap-setup";

// ============================================================================
// QUICK ACTION CONFIG
// ============================================================================
interface QuickAction {
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accentClass: string;
  bgClass: string;
  onClick?: () => void;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "Add Product",
    icon: Plus,
    accentClass: "text-orchid-deep",
    bgClass: "bg-orchid-main/10",
  },
  {
    label: "Generate Key",
    icon: Key,
    accentClass: "text-[#4a795f]",
    bgClass: "bg-[#4a795f]/10",
  },
  {
    label: "New Invoice",
    icon: FileText,
    accentClass: "text-amber-600",
    bgClass: "bg-amber-50",
  },
  {
    label: "Add Customer",
    icon: UserPlus,
    accentClass: "text-blue-600",
    bgClass: "bg-blue-50",
  },
];

// ============================================================================
// QUICK ACTIONS GRID
// ============================================================================
export const QuickActions = memo(function QuickActions() {
  const gridRef = useRef<HTMLDivElement>(null);
  const hasPlayed = useRef(false);

  useGSAP(() => {
    if (!gridRef.current || prefersReducedMotion() || hasPlayed.current) return;
    
    const cards = gridRef.current.querySelectorAll(".action-card");
    if (!cards.length) return;

    hasPlayed.current = true;

    gsap.fromTo(
      cards,
      { opacity: 0, y: 16, scale: 0.96 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        stagger: 0.08,
        duration: 0.5,
        ease: "back.out(1.2)",
        scrollTrigger: {
          trigger: gridRef.current,
          start: "top 95%",
        },
      }
    );
  }, { scope: gridRef });

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const card = e.currentTarget;
    const iconWrapper = card.querySelector(".icon-wrapper");
    
    gsap.to(card, {
      y: -4,
      scale: 1.02,
      duration: 0.3,
      ease: "power2.out",
      boxShadow: "0 8px 24px -8px rgba(20,40,29,0.12)",
    });

    if (iconWrapper) {
      gsap.to(iconWrapper, {
        scale: 1.1,
        duration: 0.4,
        ease: "back.out(1.5)",
      });
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const card = e.currentTarget;
    const iconWrapper = card.querySelector(".icon-wrapper");
    
    gsap.to(card, {
      y: 0,
      scale: 1,
      duration: 0.3,
      ease: "power2.out",
      boxShadow: "0 4px 16px -4px rgba(20,40,29,0.08)",
    });

    if (iconWrapper) {
      gsap.to(iconWrapper, {
        scale: 1,
        duration: 0.3,
        ease: "power2.out",
      });
    }
  };

  return (
    <div ref={gridRef} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {QUICK_ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <Card
            key={action.label}
            className={cn(
              "action-card cursor-pointer border-ink/[0.04] bg-white rounded-2xl",
              "transition-colors duration-200 shadow-[0_4px_16px_-4px_rgba(20,40,29,0.08)]",
              "active:scale-[0.98]"
            )}
            onClick={action.onClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <CardContent className="flex flex-col items-center gap-2.5 py-5 px-3">
              <div
                className={cn(
                  "icon-wrapper flex h-10 w-10 items-center justify-center rounded-xl",
                  action.bgClass
                )}
              >
                <Icon className={cn("h-[18px] w-[18px]", action.accentClass)} strokeWidth={1.8} />
              </div>
              <span className="text-xs font-semibold text-ink/80 text-center">
                {action.label}
              </span>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
});
