"use client";

import { memo, useMemo, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import type { TimelineEvent } from "./mock-data";

interface SimulationTimelineProps {
  events: TimelineEvent[];
}

export const SimulationTimeline = memo(function SimulationTimeline({ events }: SimulationTimelineProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const path = svgRef.current?.querySelector("[data-sim-path]");
      if (!path) return;

      gsap.fromTo(
        path,
        { drawSVG: "0%" },
        { drawSVG: "100%", duration: 1.4, ease: "power2.inOut" }
      );
    },
    { scope: svgRef, dependencies: [events] }
  );

  const points = useMemo(
    () =>
      events.map((event, index) => ({
        ...event,
        x: 48 + index * 92,
        y: event.status === "active" ? 62 : event.status === "monitoring" ? 92 : 118,
      })),
    [events]
  );

  const pathData = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
    .join(" ");

  return (
    <Card className="border-ink/6 bg-white/70 shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl text-ink">24h Action Timeline</CardTitle>
        <CardDescription>DrawSVG keeps the projected control path readable while experts validate actuator order.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="overflow-x-auto rounded-2xl border border-ink/6 bg-paper/70 p-4">
          <svg ref={svgRef} viewBox="0 0 420 150" className="h-[160px] min-w-[420px] w-full">
            <defs>
              <linearGradient id="timelineStroke" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="#14281d" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#9f5f80" stopOpacity="0.9" />
              </linearGradient>
            </defs>

            <path d="M32 118 H388" stroke="#14281d" strokeOpacity="0.15" strokeWidth="2" />
            <path data-sim-path d={pathData} fill="none" stroke="url(#timelineStroke)" strokeWidth="4" strokeLinecap="round" />

            {points.map((point) => (
              <g key={point.id}>
                <circle cx={point.x} cy={point.y} r="8" fill="#fdfcf8" stroke="#9f5f80" strokeWidth="2" />
                <text x={point.x} y={138} textAnchor="middle" fill="#3a5a40" fontSize="10" letterSpacing="1.5">{point.hour}</text>
              </g>
            ))}
          </svg>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {events.map((event) => (
            <div key={event.id} className="rounded-2xl border border-ink/6 bg-paper/65 p-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold tracking-tight text-ink">{event.label}</div>
                  <div className="text-xs text-ink-light/70">{event.hour}</div>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "capitalize",
                    event.status === "active" && "border-orchid-main/25 bg-orchid-main/10 text-orchid-deep",
                    event.status === "monitoring" && "border-sky-200 bg-sky-50 text-sky-900",
                    event.status === "scheduled" && "border-ink/10 bg-white/70 text-ink-light"
                  )}
                >
                  {event.status}
                </Badge>
              </div>
              <div className="text-sm leading-6 text-ink-light">{event.detail}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
});