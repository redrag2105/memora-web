"use client";

import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import styles from "./preset-product.module.css";

export function EngravingSelect<Value extends string>({ label, value, options, onChange, invalid, describedBy }: {
  label: string;
  value: Value;
  options: readonly { value: Value; name: string }[];
  onChange: (value: Value) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const id = useId();
  return <div className={styles.engravingSelect}>
    <label htmlFor={id}>{label}</label>
    <Select value={value} onValueChange={(next) => {
      const choice = options.find((option) => option.value === next);
      if (choice) onChange(choice.value);
    }}>
      <SelectTrigger id={id} className={styles.engravingTrigger} aria-invalid={invalid} aria-describedby={describedBy}
        indicator={<ChevronDown className={styles.engravingChevron} strokeWidth={1.7} aria-hidden />}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className={styles.engravingMenu} collisionPadding={12} sideOffset={5} data-lenis-prevent>
        {options.map(({ value: code, name }) => <SelectItem key={code} value={code} className={styles.engravingOption}>{name}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>;
}
