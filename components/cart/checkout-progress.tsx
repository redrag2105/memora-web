import { Check } from "lucide-react";
import styles from "./checkout.module.css";

const steps = [
  ["details", "Details"],
  ["review", "Review & Pay"],
  ["complete", "Complete"],
] as const;
export type CheckoutStage = typeof steps[number][0];

export function CheckoutProgress({ stage }: { stage: CheckoutStage }) {
  const current = steps.findIndex(([id]) => id === stage);
  return <ol aria-label="Checkout progress" className={styles.progress}>
    {steps.map(([id, label], index) => {
      const done = index < current || stage === "complete";
      return <li key={id} aria-current={index === current ? "step" : undefined} data-complete={done || undefined}>
        <span className={styles.stepDot} aria-hidden="true">{done ? <Check size={15} strokeWidth={1.6} /> : `0${index + 1}`}</span>
        <span>{done && <span className="sr-only">Completed </span>}{label}</span>
      </li>;
    })}
  </ol>;
}
