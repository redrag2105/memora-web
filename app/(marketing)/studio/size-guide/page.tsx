"use client";

import Link from "next/link";
import { ChevronLeft, Ruler } from "lucide-react";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    title: "Find a ring that fits",
    body: "Use a ring you already wear on the intended finger. It should slide on comfortably and rest without spinning loosely.",
  },
  {
    title: "Trace the inner circle",
    body: "Place the ring on paper and trace the inside edge. Measure the diameter across the center in millimeters.",
  },
  {
    title: "Or measure your finger",
    body: "Wrap a thin strip of paper around the base of your finger. Mark where it overlaps, then measure that length for circumference.",
  },
  {
    title: "Match to a size",
    body: "Compare your measurement to the chart below. If you fall between sizes, choose the larger one for comfort.",
  },
];

const CHART = [
  { size: "5", cir: "44.2 mm", dia: "14.1 mm" },
  { size: "6", cir: "46.0 mm", dia: "14.7 mm" },
  { size: "7", cir: "47.8 mm", dia: "15.2 mm" },
  { size: "8", cir: "49.6 mm", dia: "15.8 mm" },
  { size: "9", cir: "51.5 mm", dia: "16.4 mm" },
  { size: "10", cir: "53.3 mm", dia: "17.0 mm" },
  { size: "11", cir: "55.1 mm", dia: "17.5 mm" },
  { size: "12", cir: "56.9 mm", dia: "18.1 mm" },
];

export default function SizeGuidePage() {
  return (
    <main className="min-h-screen bg-ring-background text-ring-primary">
      <Navbar />

      <section className={cn(tw.sectionPadding, "px-6 pt-24")}>
        <div className={tw.container}>
          <Link
            href="/studio"
            className={cn(
              tw.label,
              "mb-10 inline-flex items-center gap-2 text-shop-muted transition-colors hover:text-ring-accent",
            )}
          >
            <ChevronLeft size={16} />
            Back to Ring Studio
          </Link>

          <header className="mb-14 max-w-2xl md:mb-20">
            <p className={cn(tw.label, "mb-4 text-shop-muted")}>Sizing</p>
            <h1 className={cn(tw.sectionTitle, "mb-4 text-ring-primary")}>
              Measure your <span className={tw.titleAccent}>ring size</span>
            </h1>
            <p className={cn("text-shop-body", tw.bodyLg)}>
              A few minutes at home is enough to find a comfortable fit before
              you generate your design code.
            </p>
            <div className={cn(tw.headLine, "mt-6")} />
          </header>

          <ol className="mb-16 grid gap-8 md:grid-cols-2">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ring-secondary font-sans text-sm text-txt-inverse">
                  {i + 1}
                </span>
                <div>
                  <h2 className="font-serif text-xl text-ring-primary">
                    {step.title}
                  </h2>
                  <p className={cn("mt-2 text-shop-body", tw.bodySm)}>
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="overflow-hidden rounded-[1.25rem] border border-ring-accent/16 bg-white">
            <div className="flex items-center gap-3 border-b border-ring-accent/12 px-6 py-4">
              <Ruler size={18} className="text-ring-accent" />
              <h2 className="font-sans text-sm font-medium tracking-wide text-ring-primary uppercase">
                Size chart
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] text-left">
                <thead>
                  <tr className="border-b border-neutral-100 font-sans text-[10px] tracking-[0.2em] text-shop-muted uppercase">
                    <th className="px-6 py-3 font-medium">Size</th>
                    <th className="px-6 py-3 font-medium">Circumference</th>
                    <th className="px-6 py-3 font-medium">Diameter</th>
                  </tr>
                </thead>
                <tbody>
                  {CHART.map((row) => (
                    <tr
                      key={row.size}
                      className="border-b border-neutral-50 last:border-0"
                    >
                      <td className="px-6 py-3.5 font-serif text-lg text-ring-primary">
                        {row.size}
                      </td>
                      <td className="px-6 py-3.5 font-sans text-sm text-shop-body">
                        {row.cir}
                      </td>
                      <td className="px-6 py-3.5 font-sans text-sm text-shop-body">
                        {row.dia}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className={cn("mt-8 max-w-xl text-shop-muted", tw.bodySm)}>
            Fingers can swell during the day. Measure in the evening for the
            most reliable result. Still unsure? Choose a nearby size in Studio
            and refine fit with the atelier after you open the design in the
            app.
          </p>
        </div>
      </section>

      <SiteFooter className={tw.surfaceLight} />
    </main>
  );
}
