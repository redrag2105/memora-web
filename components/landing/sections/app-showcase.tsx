import { Badge } from "@/components/ui/badge"; // ShadCN
import { Button } from "@/components/ui/button"; // ShadCN
import { Wifi, Zap } from "lucide-react";
import Image from "next/image";

export function AppShowcaseSection() {
  return (
    // 'horizontal-wrapper' is the trigger for the pinned scroll
    <section className="horizontal-wrapper relative h-screen overflow-hidden bg-paper-dark">
      <div className="flex h-full w-[300%]">
        {" "}
        {/* 300% width for 3 panels */}
        {/* PANEL 1: DASHBOARD */}
        <div className="horizontal-panel flex h-full w-screen items-center justify-center gap-12 px-20">
          <div className="w-1/2 space-y-6">
            <Badge
              variant="outline"
              className="border-orchid-main text-orchid-deep"
            >
              Mobile Control
            </Badge>
            <h2 className="text-6xl font-bold text-ink">
              Your Garden, <br /> Pocket-Sized.
            </h2>
            <p className="text-xl text-ink-light">
              Check humidity, light levels, and soil moisture from anywhere in
              the world.
            </p>
          </div>
          <div className="relative aspect-[9/19.5] h-[650px] overflow-hidden rounded-[3rem] border-8 border-ink bg-white shadow-2xl">
            <Image
              src="/image/IMG_6083.png"
              alt="Dashboard UI Preview"
              fill
              className="object-cover"
            />
          </div>
        </div>
        {/* PANEL 2: AUTOMATION */}
        <div className="horizontal-panel flex h-full w-screen items-center justify-center gap-12 bg-orchid-main/10 px-20">
          <div className="relative aspect-[9/19.5] h-[650px] overflow-hidden rounded-[3rem] border-8 border-ink bg-white shadow-2xl">
            <Image
              src="/image/IMG_6088.png"
              alt="Automation Rules UI"
              fill
              className="object-cover"
            />
          </div>
          <div className="w-1/2 space-y-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-clay text-white">
              <Zap size={24} />
            </div>
            <h2 className="text-6xl font-bold text-ink">If This, Then That.</h2>
            <p className="text-xl text-ink-light">
              &quot;If temp &gt; 30°C, turn on mist.&quot; <br /> No coding
              required. Just drag and drop.
            </p>
          </div>
        </div>
        {/* PANEL 3: COMMUNITY */}
        <div className="horizontal-panel flex h-full w-screen items-center justify-center gap-12 bg-ink px-20 text-paper">
          <div className="w-1/2 space-y-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orchid-main text-white">
              <Wifi size={24} />
            </div>
            <h2 className="text-6xl font-bold text-white">Hive Mind.</h2>
            <p className="text-xl text-white/70">
              Download care templates from 10,000+ experts. Applied instantly to
              your device.
            </p>
            <Button
              size="lg"
              className="bg-orchid-main text-white hover:bg-orchid-deep"
            >
              Download App
            </Button>
          </div>
          <div className="relative aspect-[9/19.5] h-[650px] overflow-hidden rounded-[3rem] border-8 border-white/20 bg-gray-900 shadow-2xl">
            <Image
              src="/image/IMG_6089.png"
              alt="Community UI"
              fill
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
