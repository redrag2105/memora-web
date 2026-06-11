"use client";

import { memo, useRef, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { gsap, prefersReducedMotion } from "@/lib/gsap-setup";

// ============================================================================
// TYPES
// ============================================================================
export interface LicenseData {
  id: string;
  licenseKey: string;
  action: "activated" | "renewed" | "generated" | "expired" | "revoked";
  device?: string;
  user: string;
  timestamp: string;
}

// ============================================================================
// ACTION STYLES
// ============================================================================
const ACTION_STYLES: Record<
  LicenseData["action"],
  { label: string; dotColor: string; textColor: string }
> = {
  activated: {
    label: "Activated",
    dotColor: "bg-[#4a795f]",
    textColor: "text-[#4a795f]",
  },
  renewed: {
    label: "Renewed",
    dotColor: "bg-orchid-main",
    textColor: "text-orchid-main",
  },
  generated: {
    label: "Generated",
    dotColor: "bg-blue-500",
    textColor: "text-blue-600",
  },
  expired: {
    label: "Expired",
    dotColor: "bg-clay",
    textColor: "text-amber-700",
  },
  revoked: {
    label: "Revoked",
    dotColor: "bg-red-400",
    textColor: "text-red-600",
  },
};

// ============================================================================
// LICENSE ACTIVITY
// ============================================================================
export const LicenseActivity = memo(function LicenseActivity({
  licenses,
  onViewAll,
}: {
  licenses: LicenseData[];
  onViewAll?: () => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!listRef.current || prefersReducedMotion()) return;

    const items = listRef.current.querySelectorAll(".license-item");
    if (items.length) {
      gsap.from(items, {
        opacity: 0,
        x: -12,
        stagger: 0.06,
        duration: 0.35,
        ease: "power3.out",
        delay: 0.1,
      });
    }
  }, [licenses]);

  return (
    <Card className="border-ink/[0.04] bg-white/90 backdrop-blur-sm shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)] rounded-2xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="font-serif text-lg font-bold text-ink tracking-tight">
              License Activity
            </CardTitle>
            <CardDescription className="text-sm text-ink-light/60">
              Recent license events
            </CardDescription>
          </div>
          {onViewAll && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onViewAll}
              className="text-orchid-main hover:text-orchid-deep hover:bg-orchid-main/5 rounded-xl gap-1.5 text-xs font-semibold"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div ref={listRef} className="relative space-y-0">
          {/* Timeline line */}
          <div className="absolute left-[11px] top-2 bottom-2 w-px bg-ink/[0.06]" />

          {licenses.map((license, i) => {
            const style = ACTION_STYLES[license.action];
            return (
              <div
                key={license.id}
                className={cn(
                  "license-item relative flex items-start gap-4 py-3",
                  i < licenses.length - 1 && "border-b border-transparent"
                )}
              >
                {/* Timeline dot */}
                <div className="relative z-10 mt-1.5 shrink-0">
                  <div
                    className={cn(
                      "h-[9px] w-[9px] rounded-full ring-[3px] ring-white",
                      style.dotColor
                    )}
                  />
                </div>

                {/* Content */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={cn(
                        "text-xs font-bold uppercase tracking-wider",
                        style.textColor
                      )}
                    >
                      {style.label}
                    </span>
                    <span className="text-[10px] text-ink-light/40">
                      {license.timestamp}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-ink/80">
                    <span className="font-mono text-xs text-ink-light/50">
                      {license.licenseKey}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-ink-light/50">
                    {license.user}
                    {license.device && (
                      <>
                        {" · "}
                        <span className="text-ink/60">{license.device}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
});
