"use client";

import { useMemo, useState } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import {
  SIZE_METRICS,
  SIZE_OPTIONS,
} from "@/components/shop-3d/ring-studio-config";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { SiteFooter } from "@/components/ui/site-footer";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { memoraSizeMeasurements } from "@/lib/catalog/memora-size-measurements";

type MeasureMode = "diameter" | "circumference";

const SIZE_ROWS = SIZE_OPTIONS.map((size) => {
  const metrics = SIZE_METRICS[size];
  return {
    size,
    cir: metrics.cir,
    dia: metrics.dia,
    cirMm: Number.parseFloat(metrics.cir),
    diaMm: Number.parseFloat(metrics.dia),
  };
});

const MEMORA_ROWS = Object.entries(memoraSizeMeasurements).flatMap(([size, metrics]) => metrics ? [{
  size, cir: `${metrics[0]} mm`, dia: `${metrics[1]} mm`, cirMm: metrics[0], diaMm: Number(metrics[1]),
}] : []);

function nearestSize(valueMm: number, mode: MeasureMode, rows: typeof MEMORA_ROWS) {
  if (!Number.isFinite(valueMm) || valueMm <= 0) return null;
  let best = rows[0]?.size;
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const row of rows) {
    const target = mode === "diameter" ? row.diaMm : row.cirMm;
    const delta = Math.abs(target - valueMm);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = row.size;
    }
  }
  return best;
}

export function SizeGuidePage({ memoraScale = false }: { memoraScale?: boolean }) {
  const [mode, setMode] = useState<MeasureMode>("diameter");
  const [input, setInput] = useState("");

  const valueMm = Number.parseFloat(input.replace(",", "."));
  const rows = memoraScale ? MEMORA_ROWS : SIZE_ROWS;
  const match = useMemo(() => nearestSize(valueMm, mode, rows), [valueMm, mode, rows]);
  const matchRow = match ? rows.find((row) => row.size === match) : null;

  return (
    <main className="relative min-h-dvh overflow-x-clip bg-ring-background pt-16 text-ring-primary">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_12%_0%,rgba(255,252,246,0.9),transparent_58%),radial-gradient(ellipse_55%_40%_at_88%_8%,rgba(201,173,122,0.12),transparent_62%),linear-gradient(180deg,#fbf8f2_0%,#f4efe6_42%,#efe8dc_100%)]"
        aria-hidden
      />

      <header className="relative z-20 flex items-center justify-between px-[clamp(1.25rem,4vw,3.5rem)] py-5 md:py-6">
        <Link href="/" className="group">
          <MemoraLogo size="md" />
        </Link>
        <Link
          href="/collection"
          className={cn(
            tw.label,
            "text-[11px] tracking-[0.34em] text-ring-primary/55 transition-colors hover:text-ring-primary md:text-xs",
          )}
        >
          Collection
        </Link>
      </header>

      <section className="relative z-10 px-[clamp(1.25rem,5vw,4.5rem)] pt-10 pb-16 md:pt-16 md:pb-24">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/collection"
            className={cn(
              tw.label,
              "mb-8 inline-flex items-center gap-2 text-[11px] tracking-[0.34em] text-ring-primary/45 transition-colors hover:text-ring-primary md:text-xs",
            )}
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.6} aria-hidden />
            Back
          </Link>

          <p className={cn(tw.label, "mb-5 text-ring-accent")}>Size guide</p>
          <h1 className="max-w-3xl font-serif text-[clamp(2.6rem,6vw,4.4rem)] leading-[0.96] font-medium tracking-[-0.03em]">
            Measure once.{" "}
            <em className="font-normal text-ring-primary/50 italic">
              Wear forever.
            </em>
          </h1>
          <p className="mt-6 max-w-xl font-serif text-[clamp(1.15rem,2vw,1.35rem)] leading-relaxed text-ring-primary/55 italic">
            Two quiet methods — a ring you already own, or a strip of paper —
            then match to Memora’s atelier chart.
          </p>
        </div>
      </section>

      {/* Methods */}
      <section
        id="how-to-measure"
        className="relative z-10 border-t border-ring-primary/10 px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(3.5rem,8vw,5.5rem)]"
        aria-label="How to measure"
      >
        <div className="mx-auto grid max-w-5xl gap-14 lg:grid-cols-2 lg:gap-16">
          <article>
            <p className={cn(tw.label, "mb-4 text-ring-accent/70")}>
              Method 01
            </p>
            <h2 className="font-serif text-[clamp(1.65rem,2.8vw,2.1rem)] leading-[1.05] font-medium">
              Use a ring that fits
            </h2>
            <ol className="mt-6 space-y-4 font-sans text-base leading-relaxed font-light text-shop-body md:text-lg">
              <li className="flex gap-3">
                <span className="font-serif text-ring-accent/70">1</span>
                <span>
                  Place the ring on a ruler. Measure the{" "}
                  <strong className="font-medium text-ring-primary">
                    inside diameter
                  </strong>{" "}
                  in millimetres — edge to edge, through the centre.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-serif text-ring-accent/70">2</span>
                <span>
                  Enter that number below. We’ll suggest the closest Memora
                  size.
                </span>
              </li>
            </ol>
          </article>

          <article>
            <p className={cn(tw.label, "mb-4 text-ring-accent/70")}>
              Method 02
            </p>
            <h2 className="font-serif text-[clamp(1.65rem,2.8vw,2.1rem)] leading-[1.05] font-medium">
              Paper strip on your finger
            </h2>
            <ol className="mt-6 space-y-4 font-sans text-base leading-relaxed font-light text-shop-body md:text-lg">
              <li className="flex gap-3">
                <span className="font-serif text-ring-accent/70">1</span>
                <span>
                  Wrap a thin strip of paper snugly around the base of your
                  finger — firm, not tight.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-serif text-ring-accent/70">2</span>
                <span>
                  Mark the overlap, lay the strip flat, and measure the length
                  in millimetres. That is your{" "}
                  <strong className="font-medium text-ring-primary">
                    circumference
                  </strong>
                  .
                </span>
              </li>
            </ol>
          </article>
        </div>
      </section>

      {/* Finder */}
      <section
        className="relative z-10 border-t border-ring-primary/10 px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(3.5rem,8vw,5.5rem)]"
        aria-label="Size finder"
      >
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className={cn(tw.label, "mb-4 text-ring-accent")}>Finder</p>
              <h2 className="font-serif text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.05] font-medium">
                Convert your measurement
              </h2>
            </div>
            <div className="flex rounded-full border border-ring-primary/12 bg-white/45 p-1 backdrop-blur-sm">
              {(
                [
                  { id: "diameter", label: "Diameter" },
                  { id: "circumference", label: "Circumference" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={cn(
                    "rounded-full px-5 py-2.5 font-sans text-[11px] tracking-[0.28em] uppercase transition-colors md:text-xs",
                    mode === opt.id
                      ? "bg-ring-primary text-txt-inverse"
                      : "text-ring-primary/55 hover:text-ring-primary",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.7fr)] lg:items-end">
            <label className="block">
              <span className={cn(tw.label, "mb-3 block text-ring-primary/40")}>
                {mode === "diameter"
                  ? "Inside diameter (mm)"
                  : "Finger circumference (mm)"}
              </span>
              <input
                type="text"
                inputMode="decimal"
                placeholder={mode === "diameter" ? "e.g. 16.4" : "e.g. 51.5"}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="w-full border-b border-ring-primary/20 bg-transparent py-3 font-serif text-[clamp(2rem,4vw,2.75rem)] tracking-[-0.02em] text-ring-primary outline-none placeholder:text-ring-primary/20 focus:border-ring-accent/55"
              />
            </label>

            <div className="border-t border-ring-primary/10 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
              <p className={cn(tw.label, "mb-2 text-ring-primary/35")}>
                Suggested size
              </p>
              {matchRow ? (
                <>
                  <p className="font-serif text-[clamp(2.4rem,4vw,3.25rem)] leading-none font-medium text-ring-primary">
                    {matchRow.size}
                  </p>
                  <p className="mt-3 font-serif text-lg text-ring-primary/50 italic">
                    {matchRow.dia} dia · {matchRow.cir} cir
                  </p>
                </>
              ) : (
                <p className="font-serif text-2xl text-ring-primary/30 italic">
                  Enter a measurement
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Chart */}
      <section
        className="relative z-10 border-t border-ring-primary/10 px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(3.5rem,8vw,5.5rem)]"
        aria-label="Size chart"
      >
        <div className="mx-auto max-w-5xl">
          <p className={cn(tw.label, "mb-4 text-ring-accent")}>Chart</p>
          <h2 className="mb-10 font-serif text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.05] font-medium">
            Memora size reference
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full min-w-md border-collapse text-left">
              <thead>
                <tr className="border-b border-ring-primary/15">
                  <th
                    className={cn(
                      tw.label,
                      "pb-4 text-[10px] text-ring-primary/40 md:text-[11px]",
                    )}
                  >
                    Size
                  </th>
                  <th
                    className={cn(
                      tw.label,
                      "pb-4 text-[10px] text-ring-primary/40 md:text-[11px]",
                    )}
                  >
                    Inside diameter
                  </th>
                  <th
                    className={cn(
                      tw.label,
                      "pb-4 text-[10px] text-ring-primary/40 md:text-[11px]",
                    )}
                  >
                    Circumference
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const active = match === row.size;
                  return (
                    <tr
                      key={row.size}
                      className={cn(
                        "border-b border-ring-primary/8 transition-colors",
                        active && "bg-white/50",
                      )}
                    >
                      <td className="py-4 pr-6 font-serif text-xl font-medium md:text-2xl">
                        {row.size}
                      </td>
                      <td className="py-4 pr-6 font-sans text-base font-light text-shop-body md:text-lg">
                        {row.dia}
                      </td>
                      <td className="py-4 font-sans text-base font-light text-shop-body md:text-lg">
                        {row.cir}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="mt-12 max-w-2xl space-y-3 font-sans text-base leading-relaxed font-light text-shop-body md:text-lg">
            <li>
              Measure at the end of the day — fingers are typically a touch
              larger then.
            </li>
            <li>
              If you sit between sizes, choose the larger for comfort,
              especially with wider bands.
            </li>
            <li>
              Prefer certainty? Visit an atelier — our staff will size you with
              precision rings before engraving begins.
            </li>
          </ul>
        </div>
      </section>

      <section className="relative z-10 border-t border-ring-primary/10 px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(3.5rem,9vw,6rem)]">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 sm:flex-row sm:items-end">
          <div className="max-w-lg">
            <h2 className="font-serif text-[clamp(1.75rem,3vw,2.35rem)] leading-[1.05] font-medium">
              Ready to continue?
            </h2>
            <p className="mt-4 font-serif text-lg text-ring-primary/50 italic">
              Return to Ring Studio with your size, or browse the collection
              again.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/collection"
              className={buttonVariants({ variant: "customer-primary", size: "customer-lg" })}
            >
              Collection
              <ArrowUpRight className="size-4" strokeWidth={1.7} aria-hidden />
            </Link>
            <Link
              href="/#atelier"
              className={buttonVariants({ variant: "customer-secondary", size: "customer-lg" })}
            >
              Find an atelier
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter curveSilk />
    </main>
  );
}
