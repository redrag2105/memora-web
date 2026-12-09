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
      {studio && <header aria-hidden className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-ring-primary/15 px-5 py-4">
        <span className={cn(line, "h-3 w-12 sm:w-20")} />
        <span className="font-serif text-2xl">Memora</span>
        <span className={cn(line, "h-3 w-12 justify-self-end sm:w-24")} />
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
      </section> : studio ? <div aria-hidden className="grid min-h-[calc(100svh-4rem)] min-[768px]:grid-cols-[minmax(0,1fr)_minmax(21rem,42%)] min-[1120px]:grid-cols-[clamp(11rem,16vw,16rem)_minmax(0,1fr)_clamp(22rem,32vw,29rem)]">
        <div className="col-span-full flex gap-5 overflow-hidden border-b border-ring-primary/15 p-5 min-[1120px]:col-span-1 min-[1120px]:flex-col min-[1120px]:gap-10 min-[1120px]:border-r min-[1120px]:border-b-0 min-[1120px]:py-10">
          {[1, 2, 3, 4, 5].map((step) => <span key={step} className={cn(line, "h-3 w-16 shrink-0 motion-safe:animate-pulse")} />)}
        </div>
        <div className="grid h-[clamp(15rem,41dvh,28rem)] place-items-center bg-ring-background-warm min-[768px]:h-auto">
          <span className="size-[clamp(5rem,15vw,11rem)] rounded-full border-[clamp(.55rem,2vw,1.25rem)] border-ring-primary/8 motion-safe:animate-pulse" />
        </div>
        <div className="flex flex-col gap-5 border-t border-ring-primary/15 px-6 py-7 min-[768px]:border-t-0 min-[768px]:border-l">
          <span className={cn(line, "h-3 w-16")} />
          <span className={cn(line, "h-8 w-36")} />
          <div className="mt-2 space-y-4 motion-safe:animate-pulse">
            {[1, 2, 3].map((row) => <span key={row} className={cn(line, "h-10 w-full")} />)}
          </div>
          <span className={cn(line, "mt-auto h-11 w-full")} />
        </div>
      </div> : <section aria-hidden className="mx-auto grid w-full max-w-[100rem] grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(26rem,0.92fr)]">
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
