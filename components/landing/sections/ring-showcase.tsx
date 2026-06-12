import Link from "next/link";
import { ArrowRight, Gem, Sparkles, Waves } from "lucide-react";
import { RingShowcaseViewer } from "@/components/3d/ring-showcase-viewer";
import { FeatureCard } from "../feature-card";

const highlights = [
  {
    icon: Gem,
    title: "Premium gold craftsmanship",
    description:
      "Polished band with refined bevels — designed to feel luxurious on the hand and timeless in photos.",
    iconClass: "text-bioring-gold",
  },
  {
    icon: Waves,
    title: "Biometric waveform engraving",
    description:
      "Your voice, fingerprint, or heartbeat translated into a delicate pattern etched around the band.",
    iconClass: "text-bioring-rose",
  },
  {
    icon: Sparkles,
    title: "Designed before you order",
    description:
      "Rotate, inspect, and preview every detail in 3D before your ring enters production.",
    iconClass: "text-bioring-ink",
  },
];

export function RingShowcaseSection() {
  return (
    <section className="relative z-10 flex min-h-screen items-center justify-center bg-[var(--color-paper)] px-6 py-20 md:px-20">
      <div className="container mx-auto grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-2">
        <div className="fade-in-up order-2 lg:order-1">
          <RingShowcaseViewer />
        </div>

        <div className="order-1 lg:order-2">
          <div className="mb-8 text-left lg:text-right">
            <p className="fade-in-up mb-3 text-xs font-semibold tracking-[0.2em] text-bioring-gold uppercase">
              The BioRing
            </p>
            <h2 className="reveal-text mb-4 text-5xl font-bold text-bioring-ink md:text-7xl">
              A ring you can explore{" "}
              <span className="font-serif text-bioring-gold italic">
                before it exists.
              </span>
            </h2>
            <div className="fade-in-up">
              <p className="text-xl font-medium text-bioring-muted">
                Every BioRing is a fusion of jewelry craft and personal memory.
                Inspect the band and see how your story takes physical form.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {highlights.map((item) => (
              <div key={item.title} className="fade-in-up">
                <FeatureCard
                  icon={<item.icon className={item.iconClass} />}
                  title={item.title}
                  desc={item.description}
                />
              </div>
            ))}
          </div>

          <div className="fade-in-up mt-10 flex flex-col gap-4 sm:flex-row lg:justify-end">
            <Link
              href="/shop"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-bioring-ink px-8 py-4 text-sm font-semibold text-bioring-ivory transition-all hover:bg-bioring-charcoal hover:shadow-lg"
            >
              Start Designing
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              href="/shop/immersive"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-bioring-ink/10 bg-white px-8 py-4 text-sm font-semibold text-bioring-ink transition-all hover:border-bioring-gold/30"
            >
              Full 3D Experience
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
