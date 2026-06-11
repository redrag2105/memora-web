import { CloudRain, Sun, Thermometer } from "lucide-react";
import { FeatureCard } from "../feature-card";
import { InteractiveViewer } from "@/components/3d/interactive-viewer";

export function SpecsSection() {
  return (
    <section className="relative flex min-h-screen items-center justify-center px-6 py-20 md:px-20">
      <div className="container mx-auto grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-2">
        {/* Interactive 3D Frame */}
        <div className="fade-in-up order-2 lg:order-1">
          <InteractiveViewer
            modelPath="/models/ESP32Wroom.obj"
            scale={55}
            initialRotation={[Math.PI / 2, Math.PI / 2, 0]}
          />
        </div>

        {/* Text Content */}
        <div className="order-1 lg:order-2">
          <div className="mb-8 text-left lg:text-right">
            <h2 className="reveal-text mb-4 text-5xl font-bold text-[#4a795f] md:text-7xl">
              Precision <br /> Engineering
            </h2>
            <div className="fade-in-up">
              <p className="text-xl font-medium text-ink-light">
                Built on the ESP32 S3 Core. Millimeter-accurate.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="fade-in-up">
              <FeatureCard
                icon={<CloudRain className="text-orchid-main" />}
                title="Moisture Matrix"
                desc="Capacitive sensing that distinguishes between wet moss and actual root hydration."
              />
            </div>
            <div className="fade-in-up">
              <FeatureCard
                icon={<Sun className="text-clay" />}
                title="True PAR Light"
                desc="Measures photosynthetically active radiation, not just brightness."
              />
            </div>
            <div className="fade-in-up">
              <FeatureCard
                icon={<Thermometer className="text-ink" />}
                title="Micro-Climate"
                desc="Detects stagnant air pockets before rot sets in."
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
