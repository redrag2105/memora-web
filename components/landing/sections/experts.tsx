import { User } from "lucide-react";

export function ExpertsSection() {
  return (
    <section className="relative overflow-hidden bg-ink py-32 text-paper">
      <div className="container mx-auto px-6">
        <h2 className="reveal-text mb-20 text-center font-serif text-5xl font-bold md:text-7xl">
          Cultivated by Experts
        </h2>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="fade-in-up rounded-3xl border border-white/10 bg-white/5 p-10 transition-colors hover:bg-white/10"
            >
              <div className="mb-8 flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-clay text-xl font-bold text-ink">
                  <User size={24} />
                </div>
                <div>
                  <h4 className="text-xl font-bold text-white">
                    Dr. Sarah Lin
                  </h4>
                  <p className="text-sm font-medium text-white/60">
                    Botanist, 20 Years Exp
                  </p>
                </div>
              </div>
              <p className="font-serif text-xl leading-relaxed text-white/80 italic">
                &quot;Finally, a system that respects the dormancy cycle. It’s
                not just a sensor; it’s a companion.&quot;
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
