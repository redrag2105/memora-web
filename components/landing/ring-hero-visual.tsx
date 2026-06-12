"use client";

import { motion } from "framer-motion";
import { Fingerprint, Heart, QrCode, AudioLines } from "lucide-react";

const floatVariants = {
  animate: (i: number) => ({
    y: [0, -12, 0],
    transition: {
      duration: 4 + i * 0.5,
      repeat: Infinity,
      ease: "easeInOut",
    },
  }),
};

const badges = [
  { icon: Fingerprint, label: "Fingerprint", position: "top-8 -left-4 md:-left-12" },
  { icon: AudioLines, label: "Voice", position: "top-1/4 -right-2 md:-right-10" },
  { icon: Heart, label: "Heartbeat", position: "bottom-1/3 -left-2 md:-left-8" },
  { icon: QrCode, label: "QR Memory", position: "bottom-8 -right-4 md:-right-12" },
];

export function RingHeroVisual() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-md md:max-w-lg">
      <div className="absolute inset-0 rounded-full bg-gradient-to-br from-bioring-gold/20 via-transparent to-bioring-rose/15 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, scale: 0.9, rotate: -8 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex h-full w-full items-center justify-center"
      >
        <svg
          viewBox="0 0 320 320"
          className="h-full w-full drop-shadow-2xl"
          aria-hidden
        >
          <defs>
            <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E8D5A8" />
              <stop offset="35%" stopColor="#C9A962" />
              <stop offset="70%" stopColor="#B8956A" />
              <stop offset="100%" stopColor="#8B7355" />
            </linearGradient>
            <linearGradient id="ringInner" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5EDE0" />
              <stop offset="100%" stopColor="#D4C4A8" />
            </linearGradient>
            <filter id="ringGlow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <ellipse
            cx="160"
            cy="200"
            rx="120"
            ry="28"
            fill="rgba(26,22,20,0.08)"
            className="blur-sm"
          />

          <circle
            cx="160"
            cy="150"
            r="95"
            fill="none"
            stroke="url(#ringGradient)"
            strokeWidth="22"
            filter="url(#ringGlow)"
          />
          <circle
            cx="160"
            cy="150"
            r="95"
            fill="none"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="2"
            strokeDasharray="4 8"
            opacity="0.6"
          />

          <path
            d="M 95 150 Q 120 130, 160 128 Q 200 130, 225 150"
            fill="none"
            stroke="url(#ringInner)"
            strokeWidth="3"
            opacity="0.7"
          />

          <motion.path
            d="M 110 148 L 115 142 L 120 152 L 128 135 L 136 155 L 144 138 L 152 158 L 160 132 L 168 156 L 176 140 L 184 152 L 192 145 L 200 150 L 208 143 L 210 148"
            fill="none"
            stroke="#1A1614"
            strokeWidth="1.5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 0.85 }}
            transition={{ duration: 2, delay: 0.8, ease: "easeInOut" }}
          />

          <circle cx="160" cy="55" r="18" fill="url(#ringGradient)" />
          <circle cx="160" cy="55" r="12" fill="url(#ringInner)" opacity="0.5" />
        </svg>
      </motion.div>

      {badges.map(({ icon: Icon, label, position }, i) => (
        <motion.div
          key={label}
          custom={i}
          variants={floatVariants}
          animate="animate"
          className={`absolute ${position} flex items-center gap-2 rounded-full border border-bioring-gold/25 bg-bioring-ivory/90 px-3 py-2 shadow-lg backdrop-blur-md`}
        >
          <Icon className="size-4 text-bioring-gold" strokeWidth={1.5} />
          <span className="text-xs font-medium tracking-wide text-bioring-ink">
            {label}
          </span>
        </motion.div>
      ))}
    </div>
  );
}
