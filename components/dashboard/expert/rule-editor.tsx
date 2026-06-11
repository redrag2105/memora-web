"use client";

import React, { memo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { OrchidSpecies, ConditionState } from "./mock-data";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import {
  gsap,
  useGSAP,
  Observer,
  SCRAMBLE_CHARS_NUMERIC,
  Flip
} from "@/lib/gsap-setup";
import { Droplet, Sun, Thermometer, Wind, Settings, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface RuleEditorProps {
  plant: OrchidSpecies | null;
  conditions: ConditionState;
}

export const RuleEditor = memo(({ plant, conditions }: RuleEditorProps) => {
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const tempRef = useRef<HTMLSpanElement>(null);
  const humidityRef = useRef<HTMLSpanElement>(null);
  const lightRef = useRef<HTMLSpanElement>(null);
  const waterRef = useRef<HTMLSpanElement>(null);
  const svgOutlineRef = useRef<SVGPathElement>(null);

  const { contextSafe } = useGSAP({ scope: containerRef });

  const toggleAdvanced = contextSafe(() => {
    const state = Flip.getState(".advanced-container, .advanced-content");
    
    flushSync(() => {
      setIsAdvancedOpen(!isAdvancedOpen);
    });

    Flip.from(state, {
      duration: 0.5,
      ease: "power2.inOut",
      absolute: true,
      onEnter: (elements) => gsap.fromTo(elements, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: 0.2 }),
      onLeave: (elements) => gsap.to(elements, { opacity: 0, duration: 0.3 })
    });
  });

  // Entrance & DrawSVG on Plant Select
  useGSAP(() => {
    if (!plant || !containerRef.current) return;

    const tl = gsap.timeline();

    // Fade in module
    tl.fromTo(
      containerRef.current,
      { opacity: 0, y: 15 },
      { opacity: 1, y: 0, duration: 0.6, ease: "machined", force3D: true }
    );

    // Draw Blueprint SVG Outline
    if (svgOutlineRef.current) {
      tl.fromTo(
        svgOutlineRef.current,
        { drawSVG: "0%" },
        { drawSVG: "100%", duration: 1.8, ease: "power2.inOut" },
        "<0.2"
      );
    }
  }, [plant?.id]); // Re-run when plant changes

  // Data Scramble Updates
  useGSAP(() => {
    if (!plant) return;

    const scrambleSettings = {
      duration: 0.8,
      chars: SCRAMBLE_CHARS_NUMERIC,
      ease: "machined",
      revealDelay: 0.1,
      speed: 1,
    };

    // Scramble values when conditions or plant change
    if (titleRef.current) {
      gsap.to(titleRef.current, {
        scrambleText: { text: `Target Config: ${plant.name}`, chars: "upperAndLowerCase", speed: 0.6 },
        duration: 0.6,
      });
    }

    // Apply some slight modifiers based on conditions just for visual flair
    const tempModifier = conditions.season === "summer" ? 2 : conditions.season === "winter" ? -2 : 0;
    const waterModifier = conditions.region === "south-vietnam" ? -10 : conditions.region === "central-vietnam" ? 15 : 5;

    const currentTemp = `Temp: ${plant.baseTemp[0] + tempModifier}°C - ${plant.baseTemp[1] + tempModifier}°C`;
    const currentHumidity = `Hum: ${plant.baseHumidity[0]}% - ${plant.baseHumidity[1]}%`;
    const currentLight = `Lgt: ${plant.baseLight} klx`;
    const currentWater = `${plant.waterReq + waterModifier} ml / cycle`;

    if (tempRef.current) gsap.to(tempRef.current, { scrambleText: { ...scrambleSettings, text: currentTemp } });
    if (humidityRef.current) gsap.to(humidityRef.current, { scrambleText: { ...scrambleSettings, text: currentHumidity } });
    if (lightRef.current) gsap.to(lightRef.current, { scrambleText: { ...scrambleSettings, text: currentLight } });
    if (waterRef.current) gsap.to(waterRef.current, { scrambleText: { ...scrambleSettings, text: currentWater } });

  }, [plant, conditions]);

  // Observer 3D Tilt Effect
  useGSAP(() => {
    if (!cardRef.current || !containerRef.current) return;

    const tilt = Observer.create({
      target: containerRef.current,
      type: "pointer",
      onMove: (e) => {
        // Calculate tilt
        const rect = containerRef.current!.getBoundingClientRect();
        const x = (e.x ?? 0) - rect.left - rect.width / 2;
        const y = (e.y ?? 0) - rect.top - rect.height / 2;

        gsap.to(cardRef.current, {
          rotationY: (x / rect.width) * 4,
          rotationX: -(y / rect.height) * 4,
          transformPerspective: 1000,
          transformOrigin: "center center",
          ease: "power3.out",
          duration: 0.8,
        });
      },
      onHover: () => {
        gsap.to(cardRef.current, { scale: 1.005, duration: 0.4, ease: "power2.out" });
      },
      onHoverEnd: () => {
        gsap.to(cardRef.current, {
          rotationY: 0,
          rotationX: 0,
          scale: 1,
          duration: 0.8,
          ease: "power3.out",
        });
      },
    });

    return () => tilt.kill();
  }, []);

  if (!plant) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-ink-light/40 border border-dashed border-ink/10 rounded-xl bg-paper/20">
        <Settings className="w-10 h-10 mb-4 opacity-30" />
        <p className="text-sm font-medium">Select an orchid profile to configure automation rules</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full relative perspective-[1000px]">
      <Card ref={cardRef} className="h-full bg-white/5 backdrop-blur-md border border-white/10 shadow-lg rounded-xl flex flex-col overflow-hidden">
        <CardHeader className="border-b border-ink/4 bg-linear-to-r from-paper/30 to-transparent p-5">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle ref={titleRef} className="text-lg font-bold text-ink">
                Target Config: Loading...
              </CardTitle>
              <CardDescription className="text-xs uppercase tracking-widest mt-1 text-ink-light/60">
                Live Precision Logic Builder
              </CardDescription>
            </div>
            
            {/* SVG Blueprint Outline Icon */}
            <div className="w-12 h-12 rounded-full border border-orchid-main/30 bg-orchid-main/5 flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-7 h-7 text-orchid-main" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path ref={svgOutlineRef} d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 p-6 flex flex-col gap-8 overflow-y-auto">
          {/* Target Rules Matrix */}
          <div>
            <h3 className="text-[11px] font-bold text-ink-light/50 uppercase tracking-widest mb-4">
              Environmental Baselines
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Temp Box */}
              <div className="flex flex-col p-4 rounded-xl border border-ink/4 bg-paper/60 shadow-sm relative overflow-hidden group">
                <Thermometer className="w-4 h-4 text-rose-500 mb-2" />
                <span className="text-[10px] uppercase text-ink-light/70 font-semibold mb-1">Temperature</span>
                <span ref={tempRef} className="text-sm font-mono text-ink tracking-tight font-medium">--</span>
              </div>

              {/* Humidity Box */}
              <div className="flex flex-col p-4 rounded-xl border border-ink/4 bg-paper/60 shadow-sm relative overflow-hidden group">
                <Droplet className="w-4 h-4 text-blue-500 mb-2" />
                <span className="text-[10px] uppercase text-ink-light/70 font-semibold mb-1">Humidity</span>
                <span ref={humidityRef} className="text-sm font-mono text-ink tracking-tight font-medium">--</span>
              </div>

              {/* Light Box */}
              <div className="flex flex-col p-4 rounded-xl border border-ink/4 bg-paper/60 shadow-sm relative overflow-hidden group">
                <Sun className="w-4 h-4 text-amber-500 mb-2" />
                <span className="text-[10px] uppercase text-ink-light/70 font-semibold mb-1">Luminance</span>
                <span ref={lightRef} className="text-sm font-mono text-ink tracking-tight font-medium">--</span>
              </div>

              {/* Water Box */}
              <div className="flex flex-col p-4 rounded-xl border border-ink/4 bg-paper/60 shadow-sm relative overflow-hidden group">
                <Wind className="w-4 h-4 text-teal-500 mb-2" />
                <span className="text-[10px] uppercase text-ink-light/70 font-semibold mb-1">Irrigation</span>
                <span ref={waterRef} className="text-sm font-mono text-ink tracking-tight font-medium">--</span>
              </div>
            </div>
          </div>

          {/* Logic Builder Settings */}
          <div className="flex-1">
            <h3 className="text-[11px] font-bold text-ink-light/50 uppercase tracking-widest mb-4">
              Action Modifiers
            </h3>
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex justify-between text-xs font-medium text-ink">
                  <span>LED Intensity Override</span>
                  <span className="text-orchid-main font-mono">1.2x</span>
                </div>
                <Slider defaultValue={[50]} max={100} step={1} className="w-full" />
              </div>

              <div className="space-y-3">
                <div className="flex justify-between text-xs font-medium text-ink">
                  <span>Water Pump Duration</span>
                  <span className="text-blue-500 font-mono">12s</span>
                </div>
                <Slider defaultValue={[12]} max={30} step={1} className="w-full" />
              </div>
            </div>

            {/* Advanced Settings */}
            <div className="mt-6 border border-ink/10 rounded-xl bg-white/30 advanced-container">
              <button 
                onClick={toggleAdvanced}
                className="flex items-center justify-between w-full p-4 text-xs font-bold text-ink hover:bg-white/50 transition-colors"
              >
                <span className="uppercase tracking-widest text-ink-light/70">Advanced Settings</span>
                <ChevronDown className={cn("w-4 h-4 text-ink-light/50 transition-transform", isAdvancedOpen && "rotate-180")} />
              </button>
              
              <div className={cn("advanced-content overflow-hidden", !isAdvancedOpen && "hidden")}>
                <div className="p-4 pt-0 space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between text-xs font-medium text-ink">
                      <span>pH Level Target</span>
                      <span className="text-emerald-500 font-mono">6.5</span>
                    </div>
                    <Slider defaultValue={[65]} max={140} step={1} className="w-full" />
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between text-xs font-medium text-ink">
                      <span>CO2 Threshold (ppm)</span>
                      <span className="text-slate-500 font-mono">800</span>
                    </div>
                    <Slider defaultValue={[800]} max={2000} step={50} className="w-full" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>

        <CardFooter className="p-4 bg-paper/30 border-t border-ink/4 flex items-center justify-end gap-3">
          <Button variant="outline" size="sm" className="bg-white/50 border-ink/10 h-8 text-xs font-medium">
            Reset Defaults
          </Button>
          <Button size="sm" className="h-8 text-xs font-medium bg-orchid-main hover:bg-orchid-main/90 text-white shadow-sm shadow-orchid-main/20">
            Deploy to Nodes
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
});
RuleEditor.displayName = "RuleEditor";
