import type { CollectionProduct } from "@/components/collection/collection-data";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function ProductDetailNotes({ specs, product, accent }: {
  specs: { label: string; value: string }[]; product: CollectionProduct; accent: string;
}) {
  return <>
    <div className="mt-16">
      <p className={cn(tw.label, "mb-6 text-ring-primary/40")}>
        Specifications
      </p>
      <ul className="border-t border-ring-primary/12">
        {specs.map((spec) => (
          <li
            key={spec.label}
            data-pdp-spec
            className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 border-b border-ring-primary/10 py-4 sm:grid-cols-[10rem_1fr]"
          >
            <span className={cn(tw.label, "pt-1 text-ring-primary/36")}>
              {spec.label}
            </span>
            <span className="font-serif text-[clamp(1.12rem,1.4vw,1.28rem)] leading-snug text-ring-primary/88">
              {spec.value}
            </span>
          </li>
        ))}
      </ul>
    </div>

    {(product.story[0] || product.story[1]) && <div className="mt-16 space-y-6">
      <p className={cn(tw.label, accent)}>Atelier note</p>
      <p className="font-serif text-[clamp(1.18rem,1.6vw,1.4rem)] leading-[1.75] text-ring-primary/70 italic">
        {product.story[0]}
      </p>
      <p className="font-serif text-[clamp(1.18rem,1.6vw,1.4rem)] leading-[1.75] text-ring-primary/70 italic">
        {product.story[1]}
      </p>
    </div>}

    {product.craftBeats.length > 0 && <div className="mt-20">
      <p className={cn(tw.label, "mb-10 text-ring-primary/40")}>
        How it is made
      </p>
      <ol className="space-y-12">
        {product.craftBeats.map((beat) => (
          <li
            key={beat.label}
            data-pdp-craft
            className="grid grid-cols-[auto_1fr] gap-6"
          >
            <span
              className={cn(
                tw.label,
                "pt-1.5 text-ring-primary/32 tabular-nums",
              )}
            >
              {beat.label.split("—")[0]?.trim() ?? beat.label}
            </span>
            <div>
              <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.15rem)] leading-[1.05] font-medium">
                {beat.title}
              </h2>
              <p className="mt-4 font-serif text-[clamp(1.1rem,1.4vw,1.25rem)] leading-[1.7] text-ring-primary/62 italic">
                {beat.body}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>}

    {product.memoryNote && <aside className="mt-20 border border-ring-primary/12 bg-white/25 px-7 py-8 backdrop-blur-[2px] md:px-8 md:py-9">
      <p className={cn(tw.label, accent, "mb-5")}>Memory card</p>
      <p className="font-serif text-[clamp(1.15rem,1.5vw,1.32rem)] leading-[1.7] text-ring-primary/70 italic">
        {product.memoryNote}
      </p>
    </aside>}
  </>;
}
