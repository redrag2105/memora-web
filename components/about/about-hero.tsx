import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function AboutHero() {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ring-background pt-20">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        aria-hidden
      />

      <div className="relative z-10 mx-auto max-w-6xl px-6 py-32 lg:px-8">
        <div className="mb-8 overflow-hidden">
          <p
            className={cn(tw.label, "text-ring-primary/50")}
          >
            Our mission
          </p>
        </div>

        <div className="relative">
          <h1
            className="font-serif text-[clamp(2.5rem,7vw,5.5rem)] leading-[1.08] font-medium tracking-[-0.03em] text-ring-primary"
          >
            We believe memory belongs in gold — crafted once, shared only with
            those you choose.
          </h1>
        </div>

        <div className="absolute bottom-12 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3">
          <span className={cn(tw.label, "text-ring-primary/40")}>Scroll</span>
          <div className="h-12 w-px bg-ring-accent" />
        </div>
      </div>

      <div className="absolute right-0 bottom-0 left-0 h-px bg-ring-primary/10" />

    </section>
  );
}
