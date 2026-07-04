import { User } from "lucide-react";

const testimonials = [
  {
    name: "Sarah Lin",
    role: "Head of operations, 20 years",
    quote: "Finally, a platform that respects operational cadence. It is not just monitoring — it is decision infrastructure.",
  },
  {
    name: "Marcus Chen",
    role: "Infrastructure director",
    quote: "Deployment time dropped by 40%. The diagnostics layer catches issues our legacy stack missed entirely.",
  },
  {
    name: "Elena Vasquez",
    role: "VP engineering",
    quote: "Clean integration, predictable scaling, and a team that understands enterprise constraints from day one.",
  },
];

export function ExpertsSection() {
  return (
    <section className="relative overflow-hidden bg-cipher-1 py-cipher-12 text-cipher-4">
      <div className="container mx-auto px-cipher-5 md:px-cipher-9">
        <h2 className="cipher-reveal mb-cipher-11 text-center text-[clamp(2rem,6vw,4.3125rem)] leading-cipher-display text-cipher-5">
          <span className="cipher-line-mask">
            <span className="cipher-line-inner block">Trusted by operators</span>
          </span>
        </h2>

        <div className="grid grid-cols-1 gap-cipher-5 md:grid-cols-3">
          {testimonials.map((item) => (
            <article
              key={item.name}
              className="cipher-fade cipher-shadow-md rounded-cipher bg-cipher-2/20 p-cipher-9 transition-[background-color] duration-[550ms] hover:bg-cipher-2/30"
            >
              <div className="mb-cipher-7 flex items-center gap-cipher-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-cipher bg-cipher-3 text-cipher-1">
                  <User size={22} />
                </div>
                <div className="text-left">
                  <h4 className="text-cipher-sm leading-cipher-base text-cipher-5">{item.name}</h4>
                  <p className="text-cipher-xs text-cipher-3">{item.role}</p>
                </div>
              </div>
              <p className="text-left text-cipher-base leading-cipher-relaxed text-cipher-4">
                &ldquo;{item.quote}&rdquo;
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
