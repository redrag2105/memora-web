import { cn } from "@/lib/utils";

export function CatalogRouteLoading({ page }: { page: "collection" | "piece" | "studio" }) {
  const studio = page === "studio";
  const collection = page === "collection";
  const line = "block rounded-sm bg-ring-primary/10";
  return (
    <main
      role="status"
      className="relative min-h-svh bg-ring-background text-ring-primary"
      data-catalog-loading={page}
    >
      <span className="sr-only">
        {studio ? "Loading Ring Studio…" : collection ? "Loading collection…" : "Loading ring details…"}
      </span>
      {studio && <header aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-between px-[clamp(1.25rem,4vw,3.5rem)] py-5 md:py-7">
        <span className="font-serif text-lg font-semibold tracking-wider text-ring-primary/65">Memora</span>
        <span className={cn(line, "mt-2 h-3 w-24")} />
      </header>}
      {collection ? <section aria-hidden className="bg-linear-to-br from-ring-background-warm via-ring-background to-ring-background-warm">
        <div className="relative mx-auto grid min-h-svh w-full max-w-[94rem] grid-cols-1 items-end gap-10 px-[clamp(1.25rem,5vw,4.5rem)] pt-28 pb-16 motion-safe:animate-pulse md:grid-cols-[minmax(0,1.05fr)_minmax(16rem,0.7fr)] md:items-center md:gap-16 md:pb-20">
          <div className="w-full max-w-[36rem]">
            <span className={cn(line, "mb-5 h-3 w-40")} />
            <span className={cn(line, "h-[clamp(3rem,8vw,6.4rem)] w-[min(78%,26rem)]")} />
            <span className={cn(line, "mt-6 h-5 w-[min(85%,22rem)]")} />
            <span className={cn(line, "mt-9 h-10 w-32 rounded-full")} />
          </div>
          <div className="relative mx-auto aspect-[0.72] w-full max-w-[18rem] rounded-t-full bg-ring-primary/9 md:max-w-[20rem]">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-t-full border border-ring-primary/15" />
          </div>
        </div>
      </section> : studio ? <>
        <div aria-hidden className="h-[65svh] bg-linear-to-b from-ring-background to-ring-background-warm" />
        <div aria-hidden className="flex h-[35svh] flex-col items-center gap-5 border-t border-ring-accent/25 bg-white/50 pt-7 motion-safe:animate-pulse">
          <div className={cn(line, "h-4 w-28")} />
          <div className={cn(line, "h-10 w-[min(82%,30rem)] rounded-full")} />
          <div className={cn(line, "h-10 w-[min(82%,30rem)] rounded-full")} />
        </div>
      </> : <section aria-hidden className="mx-auto grid w-full max-w-[100rem] grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(26rem,0.92fr)]">
        <div className="relative grid h-[65svh] min-h-[23rem] place-items-center bg-linear-to-br from-ring-background via-ring-background-warm to-ring-accent/25 lg:h-[calc(100svh-4rem)] lg:min-h-[28rem]">
          <div className="aspect-square w-[min(45%,16rem)] rounded-full border-[clamp(1rem,3vw,2.5rem)] border-ring-primary/8 motion-safe:animate-pulse" />
          <div className="absolute inset-x-4 bottom-5 flex flex-wrap justify-center gap-2 sm:bottom-8">
            {[1, 2, 3, 4, 5].map((slot) => <span key={slot} className={cn(line, "h-9 w-24 rounded-full")} />)}
          </div>
        </div>
        <div className="border-t border-ring-primary/10 px-[clamp(1.5rem,5vw,3.75rem)] pt-10 pb-20 motion-safe:animate-pulse lg:border-t-0 lg:border-l lg:pt-16">
          <span className={cn(line, "mb-7 h-3 w-36")} />
          <span className={cn(line, "h-[clamp(2.6rem,5.4vw,4.5rem)] w-11/12")} />
          <span className={cn(line, "mt-3 h-[clamp(2.6rem,5.4vw,4.5rem)] w-3/4")} />
          <div className="mt-10 border-y border-ring-primary/12 py-6"><span className={cn(line, "h-3 w-32")} /></div>
          <span className={cn(line, "mt-10 h-4 w-full")} />
          <span className={cn(line, "mt-3 h-4 w-4/5")} />
          <div className="mt-11 flex flex-wrap gap-3">
            <span className={cn(line, "h-12 w-36 rounded-full")} />
            <span className={cn(line, "h-12 w-36 rounded-full")} />
          </div>
        </div>
      </section>}
    </main>
  );
}
