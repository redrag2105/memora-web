"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ShopError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container mx-auto px-4 py-16 flex flex-col items-center justify-center text-center mt-12 mb-12">
      <h2 className="text-3xl font-bold mb-4">Something went wrong!</h2>
      <p className="text-muted-foreground mb-8 text-lg max-w-md">
        We couldn't load the products. The server might be unreachable or experiencing issues.
      </p>
      <Button onClick={() => reset()} size="lg">
        Try Again
      </Button>
    </div>
  );
}
