import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function AccountUnavailable({ title }: { title: string }) {
  return <main className={customerUi.page}>
    <div className={cn(customerUi.container, "flex max-w-4xl flex-col gap-5 pt-8 pb-20 sm:pt-12")}>
      <CustomerPageHeading>{title}</CustomerPageHeading>
      <p role="status" className="text-shop-body">This service is temporarily unavailable. Please try again later.</p>
      <Link href="/collection" className={buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit" })}>Browse collections</Link>
    </div>
  </main>;
}
