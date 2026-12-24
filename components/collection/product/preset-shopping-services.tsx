"use client";

import { ChevronRight, Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConciergeEntry } from "@/components/account/concierge-entry";
import styles from "./preset-product.module.css";

export function PresetConsultation({ disabled }: { disabled: boolean }) {
  const concierge = useConciergeEntry();
  return <Button type="button" variant="customer-tertiary" size="customer" className={styles.supportTrigger}
    disabled={disabled || !concierge} aria-haspopup="dialog" aria-expanded={concierge?.open}
    aria-controls={concierge?.open ? concierge.id : undefined}
    onClick={(event) => concierge?.show(event.currentTarget)}>
    <Headphones size={19} strokeWidth={1.6} aria-hidden />
    <span><strong>Get advice</strong><small>Help with your ring</small></span>
    <ChevronRight className={styles.benefitChevron} size={16} aria-hidden />
  </Button>;
}
