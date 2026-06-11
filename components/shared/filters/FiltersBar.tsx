"use client";

import React, { useRef } from "react";
import { cn } from "@/lib/utils";
import useFiltersAnimations from "./useFiltersAnimations";

export interface FiltersBarProps {
  left?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}

export const FiltersBar: React.FC<FiltersBarProps> = ({ left, right, className }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useFiltersAnimations(rootRef);

  return (
    <div ref={rootRef} className={cn("flex flex-col gap-4 md:flex-row md:items-center md:justify-between", className)}>
      <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">{left}</div>
      <div className="flex items-center gap-2">{right}</div>
    </div>
  );
};

export default FiltersBar;
