import type { Metadata } from "next";
import { MyDesigns } from "@/components/account/my-designs";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import commerce from "@/components/ui/luminous-commerce.module.css";

export const metadata: Metadata = { title: "My Designs | Memora", robots: { index: false, follow: false } };

export default function MyDesignsPage() {
  return <main id="top" className={commerce.page}>
    <div className={commerce.container}>
      <header className="flex flex-wrap items-center justify-between gap-4 py-8">
        <h1 className={commerce.title}>My <em>designs</em></h1>
        <Button asChild variant="customer-primary" size="customer" className="rounded-full">
          <StorefrontLink href="/design">Start a design</StorefrontLink>
        </Button>
      </header>
      <MyDesigns />
    </div>
  </main>;
}
