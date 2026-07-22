"use client";

import { RefObject, useEffect } from "react";

type SparkleParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  drift: number;
  phase: number;
};

const GOLD_PALETTE = ["#fff4cf", "#f7e7ad", "#e2c16a", "#c9ad7a"];
const MAX_PARTICLES = 90;

export function useSparkleTrail(canvasRef: RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    let animationFrame = 0;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let lastX = -999;
    let lastY = -999;
    let lastSpawnAt = 0;
    let isRunning = false;
    const particles: SparkleParticle[] = [];

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const resize = () => {
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * pixelRatio);
      canvas.height = Math.floor(height * pixelRatio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const spawnSparkles = (x: number, y: number) => {
      const count = 1;

      for (let index = 0; index < count; index += 1) {
        if (particles.length >= MAX_PARTICLES) {
          particles.shift();
        }

        const angle = Math.random() * Math.PI * 2;
        const spread = Math.random() * 0.42;

        particles.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * spread,
          vy: Math.sin(angle) * spread * 0.28 - Math.random() * 0.14,
          size: Math.random() * 0.85 + 0.35,
          life: 0,
          maxLife: Math.random() * 62 + 58,
          color: GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)],
          drift: Math.random() * 0.2 + 0.05,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      const now = performance.now();
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      const distance = Math.hypot(dx, dy);

      if (distance < 14 && now - lastSpawnAt < 46) return;

      lastX = event.clientX;
      lastY = event.clientY;
      lastSpawnAt = now;
      spawnSparkles(event.clientX, event.clientY);
      if (!isRunning) {
        isRunning = true;
        animationFrame = window.requestAnimationFrame(render);
      }
    };

    const render = () => {
      context.clearRect(0, 0, width, height);

      for (let index = particles.length - 1; index >= 0; index -= 1) {
        const particle = particles[index];
        particle.life += 1;
        particle.vy += 0.0018;
        particle.vx *= 0.994;
        particle.x += particle.vx + Math.sin(particle.life * 0.055 + particle.phase) * particle.drift;
        particle.y += particle.vy + Math.cos(particle.life * 0.045 + particle.phase) * 0.035;

        const progress = particle.life / particle.maxLife;
        const alpha = Math.max(0, Math.pow(1 - progress, 0.72)) * 0.78;
        const radius = Math.max(0.08, particle.size * (1 - progress * 0.38));

        context.save();
        context.globalAlpha = alpha;
        context.shadowColor = particle.color;
        context.shadowBlur = 6;
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = alpha * 0.35;
        context.fillRect(particle.x - radius * 1.9, particle.y - 0.25, radius * 3.8, 0.5);
        context.fillRect(particle.x - 0.25, particle.y - radius * 1.9, 0.5, radius * 3.8);
        context.restore();

        if (particle.life >= particle.maxLife || particle.y > height + 24) {
          particles.splice(index, 1);
        }
      }

      if (particles.length > 0) {
        animationFrame = window.requestAnimationFrame(render);
      } else {
        isRunning = false;
      }
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      particles.length = 0;
    };
  }, [canvasRef]);
}
