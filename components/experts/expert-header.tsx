"use client";

interface ExpertHeaderProps {
  expertCount: number;
}

export function ExpertHeader({ expertCount }: ExpertHeaderProps) {
  return (
    <header className="mx-auto mb-12 max-w-2xl text-center">
      <span className="bioring-label mb-4 inline-block text-ring-accent/70">
        Atelier consultants
      </span>

      <h1 className="mb-4 font-serif text-4xl leading-[1.1] font-medium text-ring-primary md:text-5xl">
        Design & care specialists
      </h1>

      <p className="mb-2 bioring-body-lg text-ring-primary/60">
        Book a session for ring design guidance, sizing, engraving options, and
        memory card setup.
      </p>

      <p className="bioring-body-sm text-ring-primary/45">
        {expertCount} consultant{expertCount !== 1 ? "s" : ""} available
      </p>
    </header>
  );
}
