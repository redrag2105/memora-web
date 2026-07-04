import { CloudRain, Sun, Thermometer } from "lucide-react";
import { FeatureCard } from "../feature-card";

export function SpecsSection() {
  return (
    <section className="relative flex min-h-screen items-center bg-cipher-5 px-cipher-5 py-cipher-12 md:px-cipher-11">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-cipher-9 md:grid-cols-2">
        <div>
          <h2 className="cipher-reveal mb-cipher-5 text-[clamp(2rem,6vw,4.3125rem)] leading-cipher-display text-cipher-1">
            <span className="cipher-line-mask">
              <span className="cipher-line-inner block">Precision</span>
            </span>
            <span className="cipher-line-mask">
              <span className="cipher-line-inner block">engineering.</span>
            </span>
          </h2>
          <p className="cipher-fade text-cipher-base leading-cipher-relaxed text-cipher-2">
            Built on industrial-grade compute. Millimeter-accurate sensing with enterprise reliability.
          </p>
        </div>

        <div className="space-y-cipher-4">
          <div className="cipher-fade">
            <FeatureCard
              icon={<CloudRain className="text-cipher-2" />}
              title="Moisture matrix"
              desc="Capacitive sensing that distinguishes substrate moisture from ambient humidity."
            />
          </div>
          <div className="cipher-fade">
            <FeatureCard
              icon={<Sun className="text-cipher-2" />}
              title="True PAR light"
              desc="Measures photosynthetically active radiation, not ambient brightness alone."
            />
          </div>
          <div className="cipher-fade">
            <FeatureCard
              icon={<Thermometer className="text-cipher-1" />}
              title="Micro-climate"
              desc="Detects stagnant air pockets and thermal drift before systems degrade."
            />
          </div>
        </div>
      </div>
    </section>
  );
}
