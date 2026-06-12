"use client";

import { Battery, Wifi } from "lucide-react";
import { IPHONE_MOCKUP } from "./iphone-mockup-config";
import {
  MemoryScreenContent,
  type MemoryScreenVariant,
} from "./memory-screens";

interface IPhoneMockupProps {
  className?: string;
  variant?: MemoryScreenVariant;
  /** Dùng trong horizontal scroll — một kích cỡ, không glow quá lớn */
  compact?: boolean;
}

export function IPhoneMockup({
  className,
  variant = "memory",
  compact = false,
}: IPhoneMockupProps) {
  const { widthSm, aspectRatio, bezelPadding, dynamicIsland } = IPHONE_MOCKUP;
  const frameWidth = compact ? 280 : widthSm;

  return (
    <div className={`relative ${className ?? ""}`}>
      {!compact && (
        <>
          <div className="pointer-events-none absolute -inset-8 rounded-[4rem] bg-gradient-to-br from-bioring-gold/25 via-bioring-rose/10 to-transparent blur-3xl" />
          <div className="pointer-events-none absolute -inset-4 rounded-[3.5rem] bg-bioring-gold/10 blur-2xl" />
        </>
      )}

      <div className="relative mx-auto max-w-full" style={{ width: frameWidth }}>
        <PhoneFrame
          aspectRatio={aspectRatio}
          bezelPadding={bezelPadding}
          dynamicIsland={dynamicIsland}
          variant={variant}
        />
      </div>
    </div>
  );
}

function PhoneFrame({
  aspectRatio,
  bezelPadding,
  dynamicIsland,
  variant,
}: {
  aspectRatio: string;
  bezelPadding: number;
  dynamicIsland: { width: number; height: number };
  variant: MemoryScreenVariant;
}) {
  return (
    <div className="relative">
      <div className="absolute top-[14%] -left-[2px] h-[4%] min-h-[28px] w-[3px] rounded-l-sm bg-[#3a3a3c]" />
      <div className="absolute top-[20%] -left-[2px] h-[7%] min-h-[48px] w-[3px] rounded-l-sm bg-[#3a3a3c]" />
      <div className="absolute top-[28%] -left-[2px] h-[7%] min-h-[48px] w-[3px] rounded-l-sm bg-[#3a3a3c]" />
      <div className="absolute top-[18%] -right-[2px] h-[10%] min-h-[64px] w-[3px] rounded-r-sm bg-[#3a3a3c]" />

      <div
        className="relative rounded-[3rem] bg-gradient-to-b from-[#4a4a4c] via-[#2c2c2e] to-[#1c1c1e] p-[3px] shadow-[0_25px_80px_-12px_rgba(26,22,20,0.45),0_0_0_1px_rgba(255,255,255,0.08)_inset]"
        style={{ aspectRatio }}
      >
        <div
          className="flex h-full flex-col rounded-[2.85rem] bg-[#1c1c1e]"
          style={{ padding: bezelPadding }}
        >
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[2.35rem] bg-bioring-ivory">
            <div className="relative z-20 flex shrink-0 items-center justify-between px-7 pt-3 pb-1">
              <span className="text-[11px] font-semibold tabular-nums text-bioring-ink">
                9:41
              </span>

              <div
                className="absolute top-2.5 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#1c1c1e] shadow-[0_0_0_1px_rgba(255,255,255,0.06)_inset]"
                style={{
                  width: dynamicIsland.width,
                  height: dynamicIsland.height,
                }}
              />

              <div className="flex items-center gap-1.5">
                <div className="flex items-end gap-[2px]">
                  {[3, 5, 7, 9].map((h, i) => (
                    <div
                      key={i}
                      className="w-[3px] rounded-sm bg-bioring-ink"
                      style={{ height: h }}
                    />
                  ))}
                </div>
                <Wifi className="size-3.5 text-bioring-ink" strokeWidth={2.5} />
                <Battery className="size-4 text-bioring-ink" strokeWidth={2.5} />
              </div>
            </div>

            <MemoryScreenContent variant={variant} />

            <div className="absolute bottom-2 left-1/2 h-[4px] w-[120px] -translate-x-1/2 rounded-full bg-bioring-ink/20" />
          </div>
        </div>
      </div>
    </div>
  );
}
