"use client";

import { memo } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface SortOrderSelectProps {
  value: "newest" | "oldest";
  onChange: (v: "newest" | "oldest") => void;
  className?: string;
}

export const SortOrderSelect = memo(function SortOrderSelect({
  value,
  onChange,
  className,
}: SortOrderSelectProps) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as "newest" | "oldest") }>
      <SelectTrigger className={cn("h-9 w-40 rounded-xl text-sm bg-white/60 backdrop-blur-sm border-slate-200/50", className)}>
        <SelectValue placeholder="Sort" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="newest">Newest</SelectItem>
        <SelectItem value="oldest">Oldest</SelectItem>
      </SelectContent>
    </Select>
  );
});

export default SortOrderSelect;
