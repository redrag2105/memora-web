"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

export function FinalCTASection() {
  return (
    <section className="relative overflow-hidden bg-bioring-ink py-24 md:py-32">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-0 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-bioring-gold/15 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-3xl px-6 text-center lg:px-10">
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-xs font-semibold tracking-[0.25em] text-bioring-gold uppercase"
        >
          Begin Your Story
        </motion.p>

        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="mt-6 font-serif text-3xl leading-tight font-medium text-bioring-ivory md:text-5xl"
        >
          Craft a Memory That Lasts Forever.
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-bioring-champagne/70"
        >
          Design a ring as unique as the moments that matter most. AI-guided,
          biometric-crafted, and made to be treasured for generations.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="mt-10"
        >
          <Link
            href="/shop"
            className="group inline-flex items-center gap-2 rounded-full bg-bioring-gold px-10 py-4 text-sm font-semibold tracking-wide text-bioring-ink transition-all hover:bg-bioring-champagne hover:shadow-xl"
          >
            Start Your BioRing Journey
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
