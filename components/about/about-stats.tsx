import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const stats = [
  { value: 12, suffix: "K+", label: "Designs created" },
  { value: 8, suffix: "", label: "Ateliers" },
  { value: 40, suffix: "K+", label: "Memories secured" },
  { value: 14, suffix: "", label: "Master goldsmiths" },
];

export function AboutStats() {
  return (
    <section className={cn(tw.surfaceDark, "relative py-24")}>
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        aria-hidden
      />
      <div className={tw.container}>
        <div className="grid grid-cols-2 gap-12 lg:grid-cols-4 lg:gap-8">
          {stats.map((stat, index) => (
            <div key={index} className="stat-item text-center lg:text-left">
              <div className="flex items-baseline justify-center gap-1 lg:justify-start">
                <span
                  className="font-serif text-5xl font-light text-txt-inverse lg:text-6xl"
                >
                  {stat.value}
                </span>
                <span className="font-serif text-3xl font-light text-ring-accent lg:text-4xl">
                  {stat.suffix}
                </span>
              </div>
              <p className={cn(tw.label, "mt-3 text-txt-muted")}>
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
