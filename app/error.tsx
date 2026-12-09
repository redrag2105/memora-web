"use client";

import { Button } from "@/components/ui/button";
import { CustomerState } from "@/components/ui/customer-feedback";
import { customerUi } from "@/lib/ui/memora-tw";

export default function RouteError({ reset }: { reset: () => void }) {
  return <main className={customerUi.page}>
    <div className="mx-auto max-w-lg px-5 py-16">
      <CustomerState error title="We couldn’t open this page." description="Try loading this page again.">
        <Button type="button" variant="customer-secondary" size="customer" onClick={reset}>Try again</Button>
      </CustomerState>
    </div>
  </main>;
}
