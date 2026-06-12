"use client";

import { motion } from "framer-motion";
import { Bot, Eye, Gem, Sparkles } from "lucide-react";
import { FadeIn, SectionHeading } from "../motion-wrapper";

const capabilities = [
  {
    icon: Sparkles,
    title: "Style recommendations",
    description: "Discover ring designs that match your occasion and aesthetic.",
  },
  {
    icon: Gem,
    title: "Material guidance",
    description: "Choose the perfect metal and finish with expert AI suggestions.",
  },
  {
    icon: Eye,
    title: "Live design preview",
    description: "See your engraving and ring details before you commit.",
  },
  {
    icon: Bot,
    title: "Memory personalization",
    description: "Curate the story behind your ring with guided prompts.",
  },
];

export function AIAssistantSection() {
  return (
    <section className="relative overflow-hidden bg-bioring-charcoal py-24 text-bioring-ivory md:py-32">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-1/2 left-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-bioring-gold/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="AI Ring Consultant"
              title="Design With Confidence"
              description="Your personal AI assistant guides every decision — from selecting the perfect style to crafting a memory worth wearing forever."
              align="left"
              className="mx-0 max-w-none [&_h2]:text-bioring-ivory [&_p]:text-bioring-champagne/80"
            />

            <FadeIn className="mt-10 space-y-4" delay={0.15}>
              {capabilities.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm"
                >
                  <div className="rounded-xl bg-bioring-gold/20 p-2.5">
                    <item.icon className="size-5 text-bioring-gold" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h3 className="font-medium text-bioring-ivory">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-bioring-champagne/70">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </FadeIn>
          </div>

          <FadeIn delay={0.2}>
            <div className="relative mx-auto max-w-sm">
              <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-full bg-bioring-gold/20">
                    <Bot className="size-5 text-bioring-gold" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">BioRing AI</p>
                    <p className="text-xs text-bioring-champagne/60">Ring Consultant</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.3 }}
                    className="rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3 text-sm leading-relaxed text-bioring-champagne/90"
                  >
                    For an anniversary gift, I&apos;d recommend our rose gold band
                    with a voice waveform engraving. Would you like to preview it?
                  </motion.div>
                  <motion.div
                    initial={{ opacity: 0, x: 10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.5 }}
                    className="ml-auto w-[85%] rounded-2xl rounded-tr-sm bg-bioring-gold/20 px-4 py-3 text-sm text-bioring-ivory"
                  >
                    Yes — we&apos;d like something warm and minimal.
                  </motion.div>
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.7 }}
                    className="rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3 text-sm leading-relaxed text-bioring-champagne/90"
                  >
                    Perfect. Generating a 3D preview with your voice waveform now...
                  </motion.div>
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
