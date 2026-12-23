"use client";

import { Button } from "@/components/ui/button";
import { CustomerRecovery } from "@/components/ui/customer-page";
import { StorefrontLink } from "@/components/ui/storefront-link";

export default function RouteError({ reset }: { reset: () => void }) {
  return <CustomerRecovery error title="We couldn’t open this page" description="Try opening the page again, or return to the collection.">
    <Button type="button" variant="customer-primary" size="customer" onClick={reset}>Try again</Button>
    <Button asChild variant="customer-secondary" size="customer"><StorefrontLink href="/collection">Browse collections</StorefrontLink></Button>
  </CustomerRecovery>;
}
