"use client";

import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

import Image from "next/image";
import {
  useTeamGridAnimation,
  useSectionHeadingAnimation,
} from "./use-about-animations";

const luxuryFrame =
  "rounded-[20px] border border-ring-accent/28 shadow-[0_28px_72px_color-mix(in_srgb,var(--color-ring-secondary)_42%,transparent)]";

const teamMembers = [
  {
    name: "Mei Lin Chen",
    role: "Founder & creative director",
    image:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=1976&auto=format&fit=crop",
    bio: "Goldsmith and product designer. Founded Memora to merge biometric data with hand engraving.",
  },
  {
    name: "David Park",
    role: "Head of atelier technology",
    image:
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=2070&auto=format&fit=crop",
    bio: "Built the supported capture journey for in-store fingerprints and customer-provided soundwaves.",
  },
  {
    name: "Sarah Williams",
    role: "Master goldsmith",
    image:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=1961&auto=format&fit=crop",
    bio: "Fifteen years engraving precious metals with micron-level precision.",
  },
  {
    name: "James Tanaka",
    role: "Memory experience lead",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=1974&auto=format&fit=crop",
    bio: "Designs private memory pages — voice, dates, and biometrics behind a Secret.",
  },
];

const processSteps = [
  {
    title: "Design",
    image: "/image/ring-engraving.jpg",
    description:
      "Ring Studio online — metal, stone, width, and engraving layout.",
  },
  {
    title: "Capture",
    image: "/image/ring-fingerprint-gold.jpeg",
    description:
      "Supported source collection mapped to the Customer-approved design.",
  },
  {
    title: "Deliver",
    image: "/image/ring-silver-lavender.png",
    description: "Hand-finished ring with memory card, QR, and Secret.",
  },
];

export function AboutTeam() {
  const { gridRef } = useTeamGridAnimation();
  const { headingRef } = useSectionHeadingAnimation();

  return (
    <section className="bg-ring-background py-32">
      <div className={tw.container}>
        <div className="mb-20 max-w-2xl">
          <span className={cn(tw.label, "text-ring-primary/45")}>The team</span>
          <h2
            ref={headingRef}
            className="mt-4 font-serif text-4xl leading-tight font-medium text-ring-primary lg:text-5xl"
          >
            Craftsmen, engineers, and storytellers.
          </h2>
        </div>

        <div
          ref={gridRef}
          className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4"
        >
          {teamMembers.map((member, index) => (
            <div key={index} className="team-item group">
              <div
                className={cn(
                  luxuryFrame,
                  "relative aspect-[3/4] overflow-hidden bg-ring-primary/5",
                )}
              >
                <Image
                  src={member.image}
                  alt={member.name}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ring-secondary/70 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                <div className="absolute right-0 bottom-0 left-0 translate-y-4 p-6 opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                  <p className={cn(tw.bodySm, "text-txt-inverse/90")}>
                    {member.bio}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="team-name text-lg font-medium text-ring-primary">
                  {member.name}
                </h3>
                <p
                  className={cn(
                    tw.bodySm,
                    "team-name mt-1 text-ring-primary/50",
                  )}
                >
                  {member.role}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AboutProcess() {
  const { gridRef } = useTeamGridAnimation();
  const { headingRef } = useSectionHeadingAnimation();

  return (
    <section className={cn(tw.surfaceLight, "py-32")}>
      <div className={tw.container}>
        <div className="mb-20 max-w-2xl">
          <span className={cn(tw.label, "text-ring-primary/45")}>
            Our process
          </span>
          <h2
            ref={headingRef}
            className="mt-4 font-serif text-4xl leading-tight font-medium text-ring-primary lg:text-5xl"
          >
            From screen to atelier to memory.
          </h2>
        </div>

        <div ref={gridRef} className="grid grid-cols-1 gap-12 md:grid-cols-3">
          {processSteps.map((step, index) => (
            <div key={index} className="team-item">
              <div className="mb-6 flex items-center gap-4">
                <span className="font-serif text-6xl font-light text-ring-accent/25">
                  0{index + 1}
                </span>
                <div className="h-px flex-1 bg-ring-primary/10" />
              </div>

              <div
                className={cn(
                  luxuryFrame,
                  "relative aspect-[4/3] overflow-hidden",
                )}
              >
                <Image
                  src={step.image}
                  alt={step.title}
                  fill
                  className="object-cover"
                />
              </div>

              <div className="mt-6">
                <h3 className="team-name font-serif text-2xl font-medium text-ring-primary">
                  {step.title}
                </h3>
                <p
                  className={cn(
                    tw.bodyLg,
                    "team-name mt-3 text-ring-primary/65",
                  )}
                >
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
