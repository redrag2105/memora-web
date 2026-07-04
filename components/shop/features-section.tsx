"use client";

import { Fingerprint, Heart, Gem, Shield, Sparkles, MapPin } from "lucide-react";

const features = [
  {
    icon: Fingerprint,
    title: "Biometric capture",
    description: "Fingerprint, heartbeat, and voice recorded at the atelier with precision IoT sensors.",
  },
  {
    icon: Heart,
    title: "Hand engraving",
    description: "Master goldsmiths translate biometrics into fine lines on 14K and 18K bands.",
  },
  {
    icon: Gem,
    title: "Ring Studio",
    description: "Customize metal, stone, and width online — save your design code for the atelier.",
  },
  {
    icon: Sparkles,
    title: "Memory card",
    description: "Every ring includes a physical card with QR and Secret for a private memory page.",
  },
  {
    icon: MapPin,
    title: "O2O journey",
    description: "Design online, pay deposit, visit the atelier, and receive your finished piece.",
  },
  {
    icon: Shield,
    title: "Lifetime care",
    description: "One complimentary resize, polishing guidance, and encrypted memory support.",
  },
];

export function FeaturesSection() {
  return (
    <section className="features-section bioring-surface-dark relative overflow-hidden bioring-section-padding px-6">
      <div className="bioring-luxury-grain" aria-hidden />
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/2 -left-40 h-[500px] w-[500px] -translate-y-1/2 rounded-full bg-ring-accent/8 blur-3xl" />
      </div>

      <div className="bioring-container">
        <header className="mb-20 text-center md:mb-28">
          <p className="shop-fade-up bioring-label shop-section-label mb-5">Why BioRing</p>
          <h2 className="section-heading-split bioring-section-title mb-6 text-txt-inverse">
            Craft meets memory
          </h2>
          <p className="shop-fade-up mx-auto max-w-2xl bioring-body-lg text-shop-on-dark-body">
            Technology captures what matters. Gold preserves it. The memory card
            shares it — only with who you choose.
          </p>
          <div className="promo-head-line mx-auto mt-7" />
        </header>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="feature-item group cursor-default rounded-sm border p-8 transition-all duration-500"
                style={{ willChange: "transform, opacity" }}
              >
                <div className="mb-6 inline-flex h-14 w-14 items-center justify-center rounded-sm border border-ring-accent/20 bg-ring-accent/10 transition-all duration-500 group-hover:border-ring-accent/40 group-hover:bg-ring-accent/20">
                  <Icon size={24} className="text-ring-accent" />
                </div>

                <h3 className="mb-3 font-serif text-xl font-medium text-txt-inverse transition-colors group-hover:text-ring-accent">
                  {feature.title}
                </h3>
                <p className="bioring-body text-shop-on-dark-muted">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
