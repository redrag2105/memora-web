"use client";

import { memo, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import type { RuleFlowNode } from "./mock-data";

interface RuleFlowCanvasProps {
  nodes: RuleFlowNode[];
}

const FLOW_PATHS = [
  "M138 70 C198 70 210 70 262 118",
  "M138 188 C198 188 210 188 262 118",
  "M354 118 C420 118 434 72 502 72",
  "M354 118 C420 118 434 194 502 194",
];

export const RuleFlowCanvas = memo(function RuleFlowCanvas({ nodes }: RuleFlowCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedNodeId, setSelectedNodeId] = useState(nodes[2]?.id ?? nodes[0]?.id ?? "");

  useGSAP(
    () => {
      const paths = containerRef.current?.querySelectorAll("[data-flow-path]");
      if (!paths?.length) return;

      gsap.fromTo(
        paths,
        { drawSVG: "0%" },
        {
          drawSVG: "100%",
          duration: 1.2,
          ease: "power2.inOut",
          stagger: 0.08,
        }
      );
    },
    { scope: containerRef, dependencies: [nodes] }
  );

  const kindTone = (kind: RuleFlowNode["kind"]) => {
    if (kind === "condition") return "bg-white text-ink border-ink/10";
    if (kind === "decision") return "bg-orchid-main/12 text-orchid-deep border-orchid-main/20";
    return "bg-emerald-50 text-emerald-900 border-emerald-200";
  };

  return (
    <Card className="overflow-hidden border-ink/6 bg-white/70 shadow-sm">
      <CardHeader className="border-b border-ink/6 bg-linear-to-r from-paper to-paper-dark/60">
        <CardTitle className="text-xl text-ink">Node Logic Flow</CardTitle>
        <CardDescription>Condition, decision, and action nodes stay visually isolated so rule edits do not affect dashboard chrome.</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div ref={containerRef} className="relative min-h-[320px] overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(159,95,128,0.08),_transparent_45%),linear-gradient(180deg,rgba(255,255,255,0.92),rgba(240,239,234,0.8))]">
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 680 280" fill="none">
            {FLOW_PATHS.map((path) => (
              <path
                key={path}
                data-flow-path
                d={path}
                stroke="#9f5f80"
                strokeOpacity="0.4"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="4 8"
              />
            ))}
          </svg>

          <div className="relative h-[320px]">
            {nodes.map((node) => {
              const selected = selectedNodeId === node.id;

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={cn(
                    "absolute w-[150px] rounded-2xl border p-4 text-left shadow-[0_18px_40px_-24px_rgba(20,40,29,0.32)] transition-all duration-200 hover:-translate-y-0.5",
                    kindTone(node.kind),
                    selected && "ring-2 ring-orchid-main/30"
                  )}
                  style={{ left: node.x, top: node.y }}
                >
                  <Badge variant="outline" className="mb-3 border-current/15 bg-white/50 text-[10px] uppercase tracking-[0.22em]">
                    {node.kind}
                  </Badge>
                  <div className="text-sm font-semibold tracking-tight">{node.title}</div>
                  <div className="mt-1 text-xs opacity-70">{node.detail}</div>
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
});