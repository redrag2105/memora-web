"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type CheckoutStep = "shipping" | "payment" | "review";

interface StepIndicatorProps {
  currentStep: CheckoutStep;
  onStepClick?: (step: CheckoutStep) => void;
}

const steps: { id: CheckoutStep; label: string; number: number }[] = [
  { id: "shipping", label: "Shipping", number: 1 },
  { id: "payment", label: "Payment", number: 2 },
  { id: "review", label: "Review", number: 3 },
];

export function StepIndicator({
  currentStep,
  onStepClick,
}: StepIndicatorProps) {
  const currentIndex = steps.findIndex((s) => s.id === currentStep);

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = step.id === currentStep;
          const isClickable = isCompleted && onStepClick;

          return (
            <div key={step.id} className="flex flex-1 items-center">
              {/* Step Circle */}
              <button
                onClick={() => isClickable && onStepClick(step.id)}
                disabled={!isClickable}
                className={cn(
                  "relative flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300",
                  isCompleted && "bg-ring-accent text-white hover:bg-green-600",
                  isCurrent && "bg-black text-white ring-4 ring-black/10",
                  !isCompleted && !isCurrent && "bg-ring-primary/5 text-ring-primary/40",
                  isClickable && "cursor-pointer",
                )}
              >
                {isCompleted ? <Check className="h-5 w-5" /> : step.number}
              </button>

              {/* Step Label (below circle on mobile, beside on desktop) */}
              <span
                className={cn(
                  "ml-3 hidden text-sm font-medium md:block",
                  isCurrent && "text-ring-primary",
                  isCompleted && "text-ring-accent",
                  !isCurrent && !isCompleted && "text-ring-primary/40",
                )}
              >
                {step.label}
              </span>

              {/* Connector Line */}
              {index < steps.length - 1 && (
                <div className="mx-4 h-[2px] flex-1">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      index < currentIndex ? "bg-ring-accent" : "bg-gray-200",
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile Labels */}
      <div className="mt-3 flex justify-between md:hidden">
        {steps.map((step) => {
          const isCompleted =
            steps.findIndex((s) => s.id === step.id) < currentIndex;
          const isCurrent = step.id === currentStep;

          return (
            <span
              key={step.id}
              className={cn(
                "text-xs font-medium",
                isCurrent && "text-ring-primary",
                isCompleted && "text-ring-accent",
                !isCurrent && !isCompleted && "text-ring-primary/40",
              )}
            >
              {step.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
