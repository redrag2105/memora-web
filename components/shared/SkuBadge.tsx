import React from "react";
import UnifiedBadge from "@/components/shared/UnifiedBadge";

export function SkuBadge({ sku, className }: { sku?: string; className?: string }) {
  if (!sku) return null;
  return <UnifiedBadge kind="sku" value={sku} className={className} />;
}

export default SkuBadge;
