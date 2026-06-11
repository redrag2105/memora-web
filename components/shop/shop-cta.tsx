"use client";

import { useRouter } from "next/navigation";
import { MagneticButton } from "./magnetic-button";
import { ArrowRight } from "lucide-react";

export function ShopCTA() {
  const router = useRouter();

  const scrollToProducts = () => {
    const productsSection = document.querySelector(".product-card");
    if (productsSection) {
      productsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <section className="shop-cta relative overflow-hidden bg-paper px-6 py-32">
      {/* Background Elements */}
      <div className="absolute inset-0 -z-10">
        <div className="cta-bg-element bg-gradient-radial absolute top-1/2 left-1/2 h-200 w-200 -translate-x-1/2 -translate-y-1/2 rounded-full from-orchid-main/10 to-transparent" />
        <div className="absolute top-1/4 left-1/4 h-4 w-4 animate-pulse rounded-full bg-orchid-main/40" />
        <div
          className="absolute right-1/3 bottom-1/3 h-3 w-3 animate-pulse rounded-full bg-clay/60"
          style={{ animationDelay: "0.5s" }}
        />
        <div
          className="absolute top-1/3 right-1/4 h-5 w-5 animate-pulse rounded-full bg-orchid-deep/30"
          style={{ animationDelay: "1s" }}
        />
      </div>

      <div className="relative z-10 container mx-auto max-w-4xl text-center">
        {/* Badge */}
        <div className="shop-fade-up mb-8 inline-flex items-center gap-2 rounded-full border border-orchid-main/20 bg-orchid-main/5 px-5 py-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-orchid-main" />
          <span className="text-sm font-semibold text-orchid-deep">
            Join 10,000+ Happy Growers
          </span>
        </div>

        {/* Heading */}
        <h2 className="section-heading-split mb-8 font-serif text-5xl font-bold text-[#4a795f] md:text-7xl">
          Ready to Grow
          <br />
          <span className="text-orchid-main italic">Something Beautiful?</span>
        </h2>

        {/* Subtitle */}
        <p className="shop-fade-up mx-auto mb-12 max-w-2xl text-xl text-ink-light">
          Start your premium orchid cultivation journey today. Your plants will
          thank you.
        </p>

        {/* CTA Buttons */}
        <div className="shop-fade-up flex flex-col items-center justify-center gap-4 sm:flex-row">
          <MagneticButton
            variant="primary"
            size="lg"
            onClick={scrollToProducts}
          >
            Shop All Kits
          </MagneticButton>
          <MagneticButton
            variant="ghost"
            size="lg"
            showIcon={false}
            onClick={() => router.push("/experts")}
          >
            <span className="flex items-center gap-2">
              Contact an Expert
              <ArrowRight size={18} />
            </span>
          </MagneticButton>
        </div>

        {/* Trust Statement */}
        <p className="shop-fade-up mt-12 text-sm text-ink-light/60">
          Free shipping worldwide • 30-day money-back guarantee • Lifetime
          support
        </p>
      </div>
    </section>
  );
}
