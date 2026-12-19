"use client";

import { useId } from "react";
import { Check } from "lucide-react";

export function AtelierChoices({ label, choices, value, onChange, disabled }: {
  label: string; choices: readonly { value: string; label: string }[]; value: string;
  onChange: (value: string) => void; disabled?: boolean;
}) {
  const id = useId();
  return <fieldset disabled={disabled} className="min-w-0">
    <legend className="mb-2 text-sm font-semibold">{label}</legend>
    <div className="flex flex-wrap gap-1.5">{choices.map((choice) => <label key={choice.value}
      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-ring-primary/15 bg-white/65 px-2.5 text-sm transition-colors duration-150 has-checked:border-ring-primary has-checked:bg-(--luminous-glacier)/60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:cursor-default motion-reduce:transition-none">
      <input type="radio" name={id} className="sr-only" checked={value === choice.value} onChange={() => onChange(choice.value)} />
      <span className="grid size-4 shrink-0 place-items-center rounded-full border border-ring-primary/30" aria-hidden>
        {value === choice.value && <Check size={12} strokeWidth={2.5} />}
      </span>{choice.label}
    </label>)}</div>
  </fieldset>;
}
