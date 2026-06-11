"use client";

import { useRef } from "react";
import { gsap, useGSAP, ScrollTrigger, MorphSVGPlugin } from "@/lib/gsap-setup";

export function PlantMorph() {
  const svgRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      if (!svgRef.current) return;

      // Đường dẫn lá tươi (Căng mọng, hướng lên)
      const healthyPath = "M50,170 C20,140 15,60 50,20 C85,60 80,140 50,170";
      
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: svgRef.current,
          start: "top 80%",
          end: "bottom 20%",
          scrub: 1.5,
        },
      });

      tl.to("#leaf-shape", {
        morphSVG: healthyPath,
        fill: "#4a795f", // Màu xanh lá sâu
        duration: 2,
      })
      .to("#leaf-glow", {
        opacity: 0.6,
        scale: 1.2,
        duration: 2,
      }, 0);
    },
    { scope: svgRef }
  );

  return (
    <div className="relative flex flex-col items-center justify-center p-4">
      {/* Hiệu ứng phát sáng phía sau */}
      <div 
        id="leaf-glow" 
        className="absolute h-32 w-20 rounded-[100%] bg-orchid-light/20 blur-2xl opacity-0 transition-all"
      />
      
      <svg
        ref={svgRef}
        width="120"
        height="200"
        viewBox="0 0 100 200"
        className="drop-shadow-2xl"
      >
        <defs>
          <linearGradient id="leafGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#d4a373" className="transition-all duration-500" id="stop1" />
            <stop offset="100%" stopColor="#a0a0a0" id="stop2" />
          </linearGradient>
        </defs>
        
        {/* Hình dáng lá - Bắt đầu là héo (cong xuống, màu xám) */}
        <path
          id="leaf-shape"
          d="M50,170 C30,170 10,130 20,110 C30,90 60,120 50,170"
          fill="#A0A0A0"
          className="transition-colors duration-1000"
        />
        
        {/* Gân lá (tùy chọn để chi tiết hơn) */}
        <path
          d="M50,170 L50,60"
          stroke="white"
          strokeWidth="0.5"
          strokeOpacity="0.3"
          fill="none"
        />
      </svg>
      
      <div className="mt-4 flex flex-col items-center">
        <span className="text-[10px] uppercase tracking-[0.2em] text-ink-light/50 font-bold">Health Status</span>
        <p className="font-serif text-sm text-orchid-deep italic">Vitality Recovery</p>
      </div>
    </div>
  );
}