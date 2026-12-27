"use client";

import { useEffect, useRef } from "react";

// Each strand is a different projection of one standing wave, like a line
// cut into a record. A damped impulse travels through it on an order change.
export function OrderTide({ orderId, className }: { orderId: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const impulse = useRef(0);
  useEffect(() => { impulse.current = 1; }, [orderId]);

  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0, height = 0, frame = 0, last = 0, time = 0, visible = false;
    let x = .68, y = .48, targetX = x, targetY = y;
    const pointer = (e: PointerEvent) => {
      targetX = e.clientX / window.innerWidth;
      targetY = e.clientY / window.innerHeight;
    };
    const dust = Array.from({ length: 455 }, (_, i) => ({
      u: (i * .61803399) % 1, v: (i * .31384) % 1, r: .24 + (i % 29) * .027, phase: i * .81,
    }));
    const wake = () => { if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw); };
    function draw(stamp: number) {
      frame = 0;
      if (!visible || document.hidden || !ctx || !width || !height) return;
      if (!motion.matches && stamp - last < 33) { wake(); return; }
      const dt = Math.min(.065, (stamp - last) * .001);
      last = stamp;
      const k = motion.matches ? 0 : 1 - Math.exp(-dt * 3.5);
      time += dt * .34;
      x += (targetX - x) * k;
      y += (targetY - y) * k;
      impulse.current = motion.matches ? 0 : impulse.current * Math.exp(-dt * 3.1);
      const peak = impulse.current;
      const compact = width < 760;
      const focus = compact ? .5 : .683;
      const center = compact ? .358 : .464;
      const t = motion.matches ? 0 : time;
      const span = Math.min(height, width * 1.16);
      ctx.clearRect(0, 0, width, height);
      const silk = ctx.createLinearGradient(0,0,width,0);
      silk.addColorStop(0,"#9abacd");
      silk.addColorStop(.32,"#5c92af");
      silk.addColorStop(.58,"#9ed7ee");
      silk.addColorStop(.74,"#d0eeff");
      silk.addColorStop(1,"#5c94bb");
      ctx.strokeStyle = silk;
      ctx.lineWidth = .68;
      ctx.globalCompositeOperation = "lighter";
      for (let i=0; i<60; i++) {
        const a = i/59;
        const phase = .24*Math.sin(t*1.4) + (x-.55)*.42 + peak*.62;
        const level = center + (y-.5)*.08 + .023*Math.cos(t+a*3);
        const depth = (.085 + a*.134) * span;
        ctx.beginPath();
        for (let j=0; j<=108; j++) {
          const u = j/108;
          const d = u-focus;
          const wave = Math.sin(d*7.6 + a*2.71 + phase) + .19*Math.cos(d*12 - a + t);
          const valley = Math.sin(d*4.6 -a*2 - .7 + phase)*.097;
          const v = level*height + (wave*depth + span*(valley + .082 - .35*d - .19*a)) * (compact ? .68 : 1);
          ctx.lineTo(width*u, v);
        }
        ctx.globalAlpha = (.11+.23*a)*(i%13 === 0 ? 1.48 : 1);
        ctx.stroke();
      }
      ctx.fillStyle = "#c4e8ff";
      for (const {u,v,r,phase} of dust) {
        const py = height*v + Math.cos(t+phase)*11;
        const px = width*u + (x-.5)*20*r + Math.sin(t*.71+phase)*10;
        ctx.globalAlpha = r*(.37+.28*Math.sin(t*2.2+phase));
        ctx.beginPath(); ctx.arc(px,py,r,0,Math.PI*2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!motion.matches) wake();
    }
    const resize = () => {
      const scale = Math.min(1.5, devicePixelRatio);
      width = node.clientWidth; height = node.clientHeight;
      node.width = Math.round(width*scale); node.height = Math.round(height*scale);
      ctx.setTransform(scale,0,0,scale,0,0);
      wake();
    };
    const ro = new ResizeObserver(resize);
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });
    ro.observe(node); io.observe(node);
    window.addEventListener("pointermove",pointer,{passive:true});
    document.addEventListener("visibilitychange",wake);
    motion.addEventListener("change",wake);
    return () => {
      ro.disconnect(); io.disconnect(); cancelAnimationFrame(frame);
      window.removeEventListener("pointermove",pointer);
      motion.removeEventListener("change",wake);
      document.removeEventListener("visibilitychange",wake);
    };
  }, []);
  return <canvas ref={canvas} aria-hidden className={className} />;
}
