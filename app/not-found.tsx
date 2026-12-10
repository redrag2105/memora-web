import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { CustomerState } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return <main className={cn(customerUi.page, "grid place-items-center px-4 py-10 text-center")}>
    <div className="w-full max-w-md [&_div]:justify-center">
      <CustomerState title="Page not found" description="The page you requested is unavailable.">
        <Button asChild variant="customer-secondary" size="customer"><Link href="/collection">Explore collection</Link></Button>
      </CustomerState>
    </div>
  </main>;
}
