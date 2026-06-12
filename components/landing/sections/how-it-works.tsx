"use client";

import { motion } from "framer-motion";
import { Palette, Sparkles, Package, QrCode } from "lucide-react";
import { SectionHeading, StaggerGroup, StaggerItem } from "../motion-wrapper";

const steps = [
  {
    number: "01",
    icon: Palette,
    title: "Choose a ring design",
    description:
      "Browse elegant styles crafted for couples, families, and personal milestones.",
  },
  {
    number: "02",
    icon: Sparkles,
    title: "Add your biometric story",
    description:
      "Engrave a fingerprint, voice waveform, heartbeat pattern, or hidden message.",
  },
  {
    number: "03",
    icon: Package,
    title: "AI prepares your engraving",
    description:
      "Our AI assistant refines your design, recommends materials, and previews the result.",
  },
  {
    number: "04",
    icon: QrCode,
    title: "Receive & unlock memories",
    description:
      "Get a one-of-a-kind ring and access your digital memory page through a unique QR.",
  },
];

export function HowItWorksSection() {
  return (
    <section className="relative z-10 overflow-hidden bg-white py-24 md:py-32">
      <div className="pointer-events-none absolute top-0 left-1/2 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-bioring-gold/20 to-transparent" />

      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <SectionHeading
          eyebrow="The Journey"
          title="How BioRing Works"
          description="From first inspiration to a ring that carries your most meaningful moments — every step is designed to feel personal."
        />

        <StaggerGroup className="relative mt-20 hidden lg:block">
          <div className="absolute top-[52px] right-[12.5%] left-[12.5%] h-px">
            <div className="h-full bg-gradient-to-r from-bioring-gold/10 via-bioring-gold/40 to-bioring-gold/10" />
            <motion.div
              className="absolute top-0 left-0 h-full w-full origin-left bg-gradient-to-r from-bioring-gold/60 to-bioring-gold"
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
            />
          </div>

          <div className="grid grid-cols-4 gap-6">
            {steps.map((step) => (
              <StaggerItem key={step.number}>
                <div className="group relative flex flex-col items-center text-center">
                  <div className="relative z-10 mb-8">
                    <div className="absolute -inset-3 rounded-full bg-bioring-gold/0 transition-all duration-500 group-hover:bg-bioring-gold/10" />
                    <div className="relative flex size-[104px] flex-col items-center justify-center rounded-full border border-bioring-gold/25 bg-gradient-to-b from-white to-bioring-ivory shadow-[0_8px_30px_-8px_rgba(201,169,98,0.35)] transition-all duration-500 group-hover:border-bioring-gold/50 group-hover:shadow-[0_12px_40px_-8px_rgba(201,169,98,0.45)]">
                      <span className="text-[10px] font-bold tracking-[0.2em] text-bioring-gold">
                        {step.number}
                      </span>
                      <step.icon
                        className="mt-1 size-7 text-bioring-gold-deep transition-transform duration-500 group-hover:scale-110"
                        strokeWidth={1.5}
                      />
                    </div>
                  </div>

                  <div className="w-full rounded-3xl border border-bioring-ink/5 bg-bioring-ivory/40 p-6 transition-all duration-500 group-hover:-translate-y-1 group-hover:border-bioring-gold/20 group-hover:bg-white group-hover:shadow-xl">
                    <h3 className="font-serif text-lg font-medium leading-snug text-bioring-ink">
                      {step.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-bioring-muted">
                      {step.description}
                    </p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </div>
        </StaggerGroup>

        <StaggerGroup className="relative mt-16 space-y-0 lg:hidden">
          {steps.map((step, index) => (
            <StaggerItem key={step.number}>
              <div className="group relative flex gap-5 pb-10 last:pb-0">
                {index < steps.length - 1 && (
                  <div className="absolute top-[72px] left-[35px] h-[calc(100%-48px)] w-px bg-gradient-to-b from-bioring-gold/50 to-bioring-gold/10" />
                )}

                <div className="relative z-10 shrink-0">
                  <div className="flex size-[70px] flex-col items-center justify-center rounded-full border border-bioring-gold/30 bg-gradient-to-b from-white to-bioring-ivory shadow-[0_6px_24px_-6px_rgba(201,169,98,0.4)]">
                    <span className="text-[9px] font-bold tracking-[0.15em] text-bioring-gold">
                      {step.number}
                    </span>
                    <step.icon className="mt-0.5 size-5 text-bioring-gold-deep" strokeWidth={1.5} />
                  </div>
                </div>

                <div className="flex-1 rounded-2xl border border-bioring-ink/5 bg-bioring-ivory/50 p-5 transition-all group-hover:border-bioring-gold/25 group-hover:bg-white group-hover:shadow-lg">
                  <h3 className="font-serif text-lg font-medium text-bioring-ink">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-bioring-muted">
                    {step.description}
                  </p>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </section>
  );
}
