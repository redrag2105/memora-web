"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin"; // Import if available
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin);

export function PlantMorph() {
  const svgRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      if (!svgRef.current) return;

      // PATHS
      const healthy = "M50,150 C20,120 10,50 50,10 C90,50 80,120 50,150";

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: svgRef.current,
          start: "top 80%", // Start when visible
          end: "bottom 20%",
          scrub: 1,
        },
      });

      // Morph Action
      tl.to("#leaf-path", {
        morphSVG: healthy,
        stroke: "#9F5F80", // Change color to healthy purple/green
        strokeWidth: 3,
        duration: 2,
      });
    },
    { scope: svgRef },
  );

  return (
    <div className="flex flex-col items-center justify-center">
      <svg
        ref={svgRef}
        width="100"
        height="200"
        viewBox="0 0 100 200"
        className="overflow-visible"
      >
        {/* Initial State: Wilted */}
        <path
          id="leaf-path"
          d="M50,150 C20,150 0,100 20,80 C40,60 60,100 50,150"
          fill="none"
          stroke="#A0A0A0"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <p className="mt-4 font-serif text-sm text-ink-light italic">
        Scroll to Heal
      </p>
    </div>
  );
}
