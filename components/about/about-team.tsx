"use client";

import Image from "next/image";
import {
  useTeamGridAnimation,
  useSectionHeadingAnimation,
} from "./use-about-animations";

const teamMembers = [
  {
    name: "Mei Lin Chen",
    role: "Founder & CEO",
    image:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=1976&auto=format&fit=crop",
    bio: "Botanist turned entrepreneur with 15 years in orchid cultivation.",
  },
  {
    name: "David Park",
    role: "Head of Engineering",
    image:
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=2070&auto=format&fit=crop",
    bio: "Former Google engineer passionate about IoT and sustainable tech.",
  },
  {
    name: "Sarah Williams",
    role: "Lead Horticulturist",
    image:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=1961&auto=format&fit=crop",
    bio: "PhD in Plant Biology, specializing in Phalaenopsis genetics.",
  },
  {
    name: "James Tanaka",
    role: "Head of Design",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=1974&auto=format&fit=crop",
    bio: "Award-winning product designer with a love for organic forms.",
  },
];

const processSteps = [
  {
    title: "Research",
    image:
      "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?q=80&w=2070&auto=format&fit=crop",
    description: "Deep study of orchid biology and growth patterns.",
  },
  {
    title: "Design",
    image:
      "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?q=80&w=2070&auto=format&fit=crop",
    description: "Crafting elegant solutions that blend with your space.",
  },
  {
    title: "Cultivate",
    image:
      "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?q=80&w=2070&auto=format&fit=crop",
    description: "Testing in real greenhouse conditions for months.",
  },
];

export function AboutTeam() {
  const { gridRef } = useTeamGridAnimation();
  const { headingRef } = useSectionHeadingAnimation();

  return (
    <section className="bg-stone-50 py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-20 max-w-2xl">
          <span className="text-sm font-medium tracking-[0.3em] text-stone-400 uppercase">
            The Team
          </span>
          <h2
            ref={headingRef}
            className="mt-4 text-4xl leading-tight font-light text-stone-900 lg:text-5xl"
          >
            Passionate experts dedicated to your success.
          </h2>
        </div>

        {/* Team Grid */}
        <div
          ref={gridRef}
          className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4"
        >
          {teamMembers.map((member, index) => (
            <div key={index} className="team-item group">
              {/* Image container with reveal effect */}
              <div className="relative aspect-3/4 overflow-hidden bg-stone-200">
                <Image
                  src={member.image}
                  alt={member.name}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                {/* Hover overlay */}
                <div className="absolute inset-0 bg-linear-to-t from-stone-900/60 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                {/* Bio on hover */}
                <div className="absolute right-0 bottom-0 left-0 translate-y-4 p-6 opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                  <p className="text-sm leading-relaxed text-white/90">
                    {member.bio}
                  </p>
                </div>
              </div>

              {/* Name and role */}
              <div className="mt-4">
                <h3 className="team-name text-lg font-medium text-stone-900">
                  {member.name}
                </h3>
                <p className="team-name mt-1 text-sm text-stone-500">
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
    <section className="bg-white py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-20 max-w-2xl">
          <span className="text-sm font-medium tracking-[0.3em] text-stone-400 uppercase">
            Our Process
          </span>
          <h2
            ref={headingRef}
            className="mt-4 text-4xl leading-tight font-light text-stone-900 lg:text-5xl"
          >
            From lab to living room.
          </h2>
        </div>

        {/* Process Grid */}
        <div ref={gridRef} className="grid grid-cols-1 gap-12 md:grid-cols-3">
          {processSteps.map((step, index) => (
            <div key={index} className="team-item">
              {/* Step number */}
              <div className="mb-6 flex items-center gap-4">
                <span className="text-6xl font-light text-emerald-500/30">
                  0{index + 1}
                </span>
                <div className="h-px flex-1 bg-stone-200" />
              </div>

              {/* Image with reveal */}
              <div className="relative aspect-4/3 overflow-hidden bg-stone-100">
                <Image
                  src={step.image}
                  alt={step.title}
                  fill
                  className="object-cover"
                />
              </div>

              {/* Content */}
              <div className="mt-6">
                <h3 className="team-name text-2xl font-medium text-stone-900">
                  {step.title}
                </h3>
                <p className="team-name mt-3 leading-relaxed text-stone-600">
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
