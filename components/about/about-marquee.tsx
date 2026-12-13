import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const brandValues = [
  "Craft",
  "Memory",
  "Biometrics",
  "Elegance",
  "Privacy",
  "Gold",
  "Atelier",
  "Forever",
];

export function AboutMarquee() {
  return (
    <section
      className={cn(tw.surfaceDark, "relative overflow-hidden py-16")}
    >
      <div className="absolute top-0 right-0 left-0 h-px bg-gradient-to-r from-transparent via-ring-accent/50 to-transparent" />

      <ul className="mx-auto flex max-w-5xl flex-wrap justify-center gap-x-8 gap-y-4 px-6 text-center">
        {brandValues.map((value) => (
          <li key={value} className="flex items-center">
            <span className="font-serif text-2xl font-light tracking-wide text-txt-inverse/90 lg:text-4xl">
              {value}
            </span>
          </li>
        ))}
      </ul>

      <div className="absolute right-0 bottom-0 left-0 h-px bg-gradient-to-r from-transparent via-ring-accent/50 to-transparent" />
    </section>
  );
}
