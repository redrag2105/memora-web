import { Check } from "lucide-react";
import styles from "./checkout.module.css";

const steps = ["Details", "Deposit", "Confirmation"] as const;

export function CheckoutProgress({ stage }: { stage: "details" | "deposit" | "confirmation" }) {
  const current = steps.findIndex((step) => step.toLowerCase() === stage);
  return <ol aria-label="Checkout progress" className={styles.progress}>
    {steps.map((step, index) => <li key={step} aria-current={index === current ? "step" : undefined} data-complete={index < current || undefined}>
      {index < current && <><Check size={14} aria-hidden /><span className="sr-only">Completed </span></>}
      {step}
    </li>)}
  </ol>;
}
