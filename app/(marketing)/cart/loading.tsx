import { ShoppingBag } from "lucide-react";

export default function LoadingCart() {
  return <main className="min-h-svh bg-customer-page px-5 pt-8 text-customer-ink sm:px-8 sm:pt-12">
    <section className="mx-auto w-full max-w-6xl" role="status">
      <ShoppingBag className="mb-4 size-6 text-ring-primary/60" aria-hidden />
      <p className="font-serif text-4xl leading-tight sm:text-6xl">Preparing your selection…</p>
      <div aria-hidden className="mt-10 grid gap-6 border-t border-ring-primary/10 pt-6 lg:grid-cols-[1fr_21rem]">
        <div className="h-40 rounded-2xl bg-ring-primary/7 motion-safe:animate-pulse" />
        <div className="h-28 rounded-2xl bg-ring-primary/9 motion-safe:animate-pulse" />
      </div>
    </section>
  </main>;
}
