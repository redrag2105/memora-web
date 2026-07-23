"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion, type DesignerComponent } from "./designer-types";

gsap.registerPlugin(useGSAP);

/**
 * ChronographBezel — a precision-instrument dial that frames the 3D ring and
 * doubles as the step overview. It never captures pointer events (so the canvas
 * stays fully draggable); it reflects state only:
 *  - a progress arc + sweeping needle that rotate to the active step,
 *  - graduated tick marks,
 *  - each step's NAME positioned at its mark (expanded when active, compacted
 *    when inactive).
 */

const VB = 400;
const C = 200; // center
const PROGRESS_R = 150;
const PROGRESS_CIRC = 2 * Math.PI * PROGRESS_R;

/** Deterministic rounding so SSR + client stringify SVG numbers identically. */
const r = (n: number) => Math.round(n * 100) / 100;

type ChronographBezelProps = {
  components: DesignerComponent[];
  activeIndex: number;
  className?: string;
};

export function ChronographBezel({
  components,
  activeIndex,
  className,
}: ChronographBezelProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sweepRef = useRef<SVGGElement>(null);
  const arcRef = useRef<SVGCircleElement>(null);
  const spinRef = useRef<SVGGElement>(null);
  const labelsRef = useRef<Array<SVGTextElement | null>>([]);
  const pipsRef = useRef<Array<SVGCircleElement | null>>([]);

  const steps = Math.max(components.length, 1);
  const fraction = activeIndex / steps; // top → clockwise
  const activeAngle = fraction * 360;

  // Mount + continuous slow rotation of the outer dashed ring.
  useGSAP(
    () => {
      const root = rootRef.current;
      if (root) {
        gsap.fromTo(
          root,
          { autoAlpha: 0, scale: 0.94 },
          { autoAlpha: 1, scale: 1, duration: 1.4, ease: "power3.out" },
        );
      }
      if (spinRef.current && !prefersReducedMotion()) {
        gsap.to(spinRef.current, {
          rotation: 360,
          svgOrigin: `${C} ${C}`,
          duration: 90,
          ease: "none",
          repeat: -1,
        });
      }
    },
    { scope: rootRef },
  );

  // Sweep needle, progress arc, and label animations react to the active step.
  useGSAP(
    () => {
      const sweep = sweepRef.current;
      const arc = arcRef.current;
      const reduce = prefersReducedMotion();
      const dur = reduce ? 0 : 0.9;
      
      if (sweep) {
        gsap.to(sweep, {
          rotation: activeAngle,
          svgOrigin: `${C} ${C}`,
          duration: dur,
          ease: "power3.inOut",
          overwrite: true,
        });
      }
      if (arc) {
        gsap.to(arc, {
          strokeDashoffset: PROGRESS_CIRC * (1 - fraction),
          duration: dur,
          ease: "power3.inOut",
          overwrite: true,
        });
      }

      // Animate labels and pips smoothly
      labelsRef.current.forEach((label, i) => {
        if (!label) return;
        const active = i === activeIndex;
        const done = i < activeIndex;
        const fill = active
          ? "#e6d2a5"
          : done
            ? "rgba(220,201,160,0.5)"
            : "rgba(220,201,160,0.32)";
        
        // We use scale to grow the text smoothly without layout jitter
        gsap.to(label, {
          scale: active ? 1.6 : 1,
          fill: fill,
          fontWeight: active ? 700 : 500,
          duration: dur,
          ease: "power3.inOut",
          transformOrigin: "center center",
          overwrite: true,
        });
      });

      pipsRef.current.forEach((pip, i) => {
        if (!pip) return;
        const active = i === activeIndex;
        const done = i < activeIndex;
        const fill = active || done ? "#dcc9a0" : "rgba(201,173,122,0.28)";
        
        gsap.to(pip, {
          attr: { r: active ? 3.4 : 2.2 },
          fill: fill,
          duration: dur,
          ease: "power3.inOut",
          overwrite: true,
        });
      });
    },
    { dependencies: [activeAngle, fraction, activeIndex] },
  );

  // Minor ticks every 5°, major every 30°.
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const major = i % 6 === 0;
    const angle = (i / 72) * 360;
    const rad = (angle - 90) * (Math.PI / 180);
    const rOuter = 194;
    const rInner = major ? 178 : 186;
    return {
      key: i,
      x1: r(C + Math.cos(rad) * rOuter),
      y1: r(C + Math.sin(rad) * rOuter),
      x2: r(C + Math.cos(rad) * rInner),
      y2: r(C + Math.sin(rad) * rInner),
      major,
    };
  });

  // Step marks + labels — labels sit OUTSIDE the outer ring (r=196).
  const marks = components.map((comp, i) => {
    const rad = ((i / steps) * 360 - 90) * (Math.PI / 180);
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const labelR = 205; // Base radius for labels
    
    return {
      key: comp.id,
      label: comp.label,
      pipX: r(C + cosA * PROGRESS_R),
      pipY: r(C + sinA * PROGRESS_R),
      labelX: r(C + cosA * labelR),
      labelY: r(C + sinA * labelR),
      anchor: cosA > 0.25 ? "start" : cosA < -0.25 ? "end" : "middle",
      active: i === activeIndex,
    } as const;
  });

  return (
    <div
      ref={rootRef}
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center justify-center",
        className,
      )}
      aria-hidden
    >
      <div className="relative aspect-square w-[min(80vmin,44rem)]">
        <svg
          viewBox={`0 0 ${VB} ${VB}`}
          className="absolute inset-0 size-full overflow-visible"
          fill="none"
        >
          <defs>
            <linearGradient id="bezel-arc" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#dcc9a0" />
              <stop offset="55%" stopColor="#c9ad7a" />
              <stop offset="100%" stopColor="#8a6f42" />
            </linearGradient>
            <radialGradient id="bezel-face" cx="42%" cy="36%" r="70%">
              <stop offset="0%" stopColor="rgba(201,173,122,0.08)" />
              <stop offset="60%" stopColor="rgba(60,100,130,0.04)" />
              <stop offset="100%" stopColor="rgba(5,10,13,0)" />
            </radialGradient>
          </defs>

          {/* Instrument face wash */}
          <circle cx={C} cy={C} r="176" fill="url(#bezel-face)" />

          {/* Outer rings */}
          <circle cx={C} cy={C} r="196" stroke="rgba(201,173,122,0.34)" strokeWidth="0.8" />
          <circle cx={C} cy={C} r="176" stroke="rgba(201,173,122,0.14)" strokeWidth="0.6" />

          {/* Graduated ticks */}
          <g>
            {ticks.map((t) => (
              <line
                key={t.key}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={
                  t.major ? "rgba(220,201,160,0.6)" : "rgba(201,173,122,0.22)"
                }
                strokeWidth={t.major ? 1 : 0.6}
                strokeLinecap="round"
              />
            ))}
          </g>

          {/* Slow-spinning dashed ring for life */}
          <g ref={spinRef}>
            <circle
              cx={C}
              cy={C}
              r="165"
              stroke="rgba(201,173,122,0.2)"
              strokeWidth="0.5"
              strokeDasharray="1 7"
              strokeLinecap="round"
            />
          </g>

          {/* Progress track + arc */}
          <circle
            cx={C}
            cy={C}
            r={PROGRESS_R}
            stroke="rgba(201,173,122,0.12)"
            strokeWidth="1.5"
          />
          <circle
            ref={arcRef}
            cx={C}
            cy={C}
            r={PROGRESS_R}
            stroke="url(#bezel-arc)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={r(PROGRESS_CIRC)}
            strokeDashoffset={r(PROGRESS_CIRC * (1 - fraction))}
            transform={`rotate(-90 ${C} ${C})`}
            style={{ filter: "drop-shadow(0 0 5px rgba(201,173,122,0.55))" }}
          />

          {/* Step marks + names */}
          {marks.map((m, i) => (
            <g key={m.key}>
              {m.active && (
                <circle
                  cx={m.pipX}
                  cy={m.pipY}
                  r="6.5"
                  fill="none"
                  stroke="rgba(201,173,122,0.4)"
                  strokeWidth="1"
                />
              )}
              <circle
                ref={(el) => {
                  pipsRef.current[i] = el;
                }}
                cx={m.pipX}
                cy={m.pipY}
                r={2.2}
                fill="rgba(201,173,122,0.28)"
                style={
                  m.active
                    ? { filter: "drop-shadow(0 0 6px rgba(201,173,122,0.9))" }
                    : undefined
                }
              />
              <text
                ref={(el) => {
                  labelsRef.current[i] = el;
                }}
                x={m.labelX}
                y={m.labelY}
                textAnchor={m.anchor}
                dominantBaseline="middle"
                fill="rgba(220,201,160,0.32)"
                fontSize={6.4}
                letterSpacing={1.2}
                style={{
                  fontFamily: "var(--font-lato), sans-serif",
                  fontWeight: 500,
                  textTransform: "uppercase",
                }}
              >
                {m.label}
              </text>
            </g>
          ))}

          {/* Sweeping needle (points to active step) */}
          <g ref={sweepRef}>
            <line
              x1={C}
              y1={C - 118}
              x2={C}
              y2={C - PROGRESS_R - 4}
              stroke="rgba(220,201,160,0.5)"
              strokeWidth="1"
            />
            <path
              d={`M ${C} ${C - PROGRESS_R - 12} l 5 9 l -5 4 l -5 -4 z`}
              fill="#e6d2a5"
              style={{ filter: "drop-shadow(0 0 6px rgba(201,173,122,0.8))" }}
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
