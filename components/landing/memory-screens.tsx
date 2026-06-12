"use client";

import { motion } from "framer-motion";
import {
  CalendarHeart,
  Heart,
  Image as ImageIcon,
  Lock,
  Play,
  QrCode,
  Sparkles,
} from "lucide-react";

function WaveformBars({ active = true }: { active?: boolean }) {
  const bars = [10, 22, 16, 30, 26, 18, 34, 20, 28, 14, 24, 32, 16, 26, 20];

  return (
    <div className="flex h-12 items-end justify-center gap-[3px] px-1">
      {bars.map((height, i) => (
        <motion.div
          key={i}
          className="w-[3px] rounded-full bg-gradient-to-t from-bioring-gold-deep to-bioring-gold"
          initial={{ height: 4 }}
          animate={active ? { height: [4, height, 4] } : { height: 4 }}
          transition={{
            duration: 1.4,
            repeat: active ? Infinity : 0,
            delay: i * 0.07,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

export type MemoryScreenVariant = "memory" | "voice" | "gallery" | "hidden";

export function MemoryScreenContent({ variant }: { variant: MemoryScreenVariant }) {
  switch (variant) {
    case "voice":
      return (
        <div className="flex min-h-0 flex-1 flex-col px-5 pt-2 pb-10">
          <p className="text-[10px] font-semibold tracking-wider text-bioring-gold-deep uppercase">
            Voice Playback
          </p>
          <p className="mt-1 font-serif text-[17px] leading-tight text-bioring-ink">
            &ldquo;I do.&rdquo;
          </p>
          <p className="mt-0.5 text-[10px] text-bioring-muted">Recorded · June 14, 2024</p>

          <div className="mt-6 rounded-2xl bg-gradient-to-br from-bioring-champagne/70 to-bioring-gold/15 p-5 ring-1 ring-bioring-gold/20">
            <WaveformBars />
            <div className="mt-5 flex items-center gap-3">
              <button className="flex size-12 items-center justify-center rounded-full bg-bioring-ink shadow-lg">
                <Play className="size-5 fill-bioring-ivory text-bioring-ivory" />
              </button>
              <div className="flex-1">
                <div className="h-1.5 overflow-hidden rounded-full bg-bioring-ink/10">
                  <div className="h-full w-[62%] rounded-full bg-bioring-gold" />
                </div>
                <div className="mt-2 flex justify-between text-[9px] tabular-nums text-bioring-muted">
                  <span>0:26</span>
                  <span>0:42</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-auto rounded-2xl border border-bioring-gold/20 bg-white/80 px-4 py-3">
            <p className="text-[10px] font-medium text-bioring-ink">Now playing</p>
            <p className="mt-1 text-[9px] text-bioring-muted">
              Re-listen anytime from your memory page.
            </p>
          </div>
        </div>
      );

    case "gallery":
      return (
        <div className="flex min-h-0 flex-1 flex-col px-5 pt-2 pb-10">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-serif text-[17px] text-bioring-ink">Our Moments</p>
              <p className="mt-0.5 text-[10px] text-bioring-muted">12 photos · 2 videos</p>
            </div>
            <Sparkles className="size-4 text-bioring-gold" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              "from-bioring-rose/35 to-bioring-champagne/55",
              "from-bioring-gold/30 to-bioring-ivory-dark",
              "from-bioring-champagne/45 to-bioring-rose/25",
              "from-bioring-gold/20 to-bioring-champagne/40",
            ].map((gradient, i) => (
              <div
                key={i}
                className={`flex aspect-[4/5] items-end rounded-2xl bg-gradient-to-br ${gradient} p-2 ring-1 ring-bioring-ink/5`}
              >
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[8px] text-bioring-muted">
                  {i === 0 ? "Anniversary" : `Memory ${i + 1}`}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-bioring-gold/20 bg-white/70 px-3.5 py-3">
            <CalendarHeart className="size-4 text-bioring-gold-deep" />
            <div>
              <p className="text-[11px] font-medium text-bioring-ink">Anniversary timeline</p>
              <p className="text-[9px] text-bioring-muted">Photos & notes that grow over years</p>
            </div>
          </div>
        </div>
      );

    case "hidden":
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center px-5 pt-4 pb-10 text-center">
          <div className="mt-4 flex size-20 items-center justify-center rounded-3xl bg-bioring-gold/15 ring-1 ring-bioring-gold/25">
            <QrCode className="size-10 text-bioring-gold-deep" strokeWidth={1.5} />
          </div>
          <p className="mt-5 font-serif text-[17px] text-bioring-ink">Scan Your Ring</p>
          <p className="mt-1 max-w-[200px] text-[10px] leading-relaxed text-bioring-muted">
            Point your camera at the QR on your band to unlock private memories.
          </p>

          <div className="mt-6 w-full rounded-2xl border border-dashed border-bioring-gold/30 bg-bioring-ivory-dark/80 p-4">
            <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-bioring-charcoal/10">
              <Lock className="size-4 text-bioring-charcoal" />
            </div>
            <p className="mt-3 text-[10px] font-semibold text-bioring-ink uppercase tracking-wider">
              Hidden Message
            </p>
            <p className="mt-2 font-serif text-sm italic text-bioring-gold-deep">
              &ldquo;Forever starts today.&rdquo;
            </p>
          </div>

          <div className="mt-auto flex items-center gap-2 text-[9px] text-bioring-muted">
            <Heart className="size-3 text-bioring-rose" />
            Private · Encrypted · Yours only
          </div>
        </div>
      );

    case "memory":
    default:
      return (
        <div className="flex min-h-0 flex-1 flex-col px-5 pt-2 pb-10">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-serif text-[17px] leading-tight text-bioring-ink">
                Our Anniversary
              </p>
              <p className="mt-0.5 text-[10px] text-bioring-muted">June 14, 2024 · Private</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-2xl bg-bioring-gold/15">
              <QrCode className="size-4 text-bioring-gold-deep" strokeWidth={2} />
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl bg-gradient-to-br from-bioring-champagne/60 to-bioring-gold/10 p-4 ring-1 ring-bioring-gold/15">
            <p className="text-[10px] font-semibold tracking-wider text-bioring-gold-deep uppercase">
              Voice Memory
            </p>
            <div className="mt-3">
              <WaveformBars />
            </div>
            <div className="mt-4 flex items-center gap-3">
              <button className="flex size-10 items-center justify-center rounded-full bg-bioring-ink shadow-lg shadow-bioring-ink/20">
                <Play className="size-4 fill-bioring-ivory text-bioring-ivory" />
              </button>
              <div className="flex-1">
                <div className="h-1 overflow-hidden rounded-full bg-bioring-ink/10">
                  <motion.div
                    className="h-full rounded-full bg-bioring-gold"
                    initial={{ width: "0%" }}
                    animate={{ width: "62%" }}
                    transition={{ duration: 2, delay: 0.5 }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[9px] tabular-nums text-bioring-muted">
                  <span>0:26</span>
                  <span>0:42</span>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-5 text-[10px] font-semibold tracking-wider text-bioring-muted uppercase">
            Moments
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {[
              "from-bioring-rose/30 to-bioring-champagne/50",
              "from-bioring-gold/25 to-bioring-ivory-dark",
              "from-bioring-champagne/40 to-bioring-rose/20",
            ].map((gradient, i) => (
              <div
                key={i}
                className={`flex aspect-square items-center justify-center rounded-xl bg-gradient-to-br ${gradient} ring-1 ring-bioring-ink/5`}
              >
                <ImageIcon className="size-4 text-bioring-muted/40" />
              </div>
            ))}
          </div>
        </div>
      );
  }
}
