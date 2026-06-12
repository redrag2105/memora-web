"use client";

import { RingMemoryVisual } from "../ring-memory-visual";

export function StorySection() {
  return (
    <section className="how-bioring-works-section relative flex min-h-screen items-center px-6 md:px-20">
      <div className="w-full space-y-12 md:w-1/2">
        <div className="space-y-6">
          <p className="fade-in-up text-xs font-semibold tracking-[0.2em] text-bioring-gold uppercase">
            The Journey
          </p>
          <h2 className="reveal-text text-5xl font-bold text-bioring-ink md:text-7xl">
            How BioRing <br />
            <span className="font-serif text-bioring-gold italic">Works.</span>
          </h2>
        </div>

        <div className="fade-in-up botanic-card relative max-w-2xl overflow-hidden rounded-[30px] border border-bioring-ink/5 bg-gradient-to-br from-white via-bioring-ivory to-bioring-ivory-dark p-8 shadow-[0_32px_85px_-34px_rgba(26,22,20,0.2),0_16px_30px_-22px_rgba(201,169,98,0.15)] backdrop-blur-sm md:p-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-white/80 to-transparent" />
          <div className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-bioring-gold/10 blur-3xl" />

          <div className="relative fade-in-up border-b border-bioring-gold/15 pb-6 md:pb-7">
            <span className="inline-flex rounded-full border border-bioring-gold/25 bg-white/75 px-3 py-1 text-[0.68rem] font-bold tracking-[0.16em] text-bioring-gold-deep uppercase">
              Personal Signal
            </span>
            <p className="mt-4 max-w-lg text-lg leading-[1.75] font-bold text-bioring-charcoal md:text-[1.33rem]">
              Choose a design, add your biometric story, and let AI refine every
              detail — from fingerprint engraving to the QR memory page that
              unlocks when you scan the ring.
            </p>
          </div>

          <div className="relative fade-in-up mt-6 flex items-center gap-6 rounded-2xl border border-bioring-ink/5 bg-white/95 p-5 ring-1 ring-bioring-gold/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_28px_-22px_rgba(26,22,20,0.12)] md:mt-7 md:gap-8 md:p-6">
            <div className="shrink-0 border-l-2 border-bioring-gold pl-4 md:pl-5">
              <RingMemoryVisual />
            </div>
            <div className="max-w-xs text-sm leading-relaxed font-semibold text-bioring-charcoal md:text-[0.98rem]">
              <strong className="tracking-[0.015em] text-bioring-ink uppercase">
                Digital Memory Preview
              </strong>
              <p className="mt-1.5 font-medium text-bioring-muted">
                See voice playback, waveform animation, and anniversary memories
                on your private memory page.
              </p>
            </div>
          </div>
        </div>

        <p className="fade-in-up text-center text-sm font-medium text-bioring-muted md:text-left">
          From first inspiration to a ring that carries your most meaningful
          moments.
        </p>
      </div>
    </section>
  );
}
