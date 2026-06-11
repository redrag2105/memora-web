"use client";

import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

interface RowCardProps extends React.HTMLAttributes<HTMLDivElement> {
  isSelected?: boolean;
  dataFlipId?: string;
}

export const RowCard = forwardRef<HTMLDivElement, RowCardProps>(function RowCard(
  { children, className, isSelected, dataFlipId, ...rest },
  ref
) {
  const base = "group relative flex items-center gap-4 px-4 py-3 cursor-pointer rounded-xl bg-white/60 backdrop-blur-sm border-[0.5px] border-slate-200/40 transition-[background-color,box-shadow] duration-150 ease-out hover:bg-white/95 hover:shadow-[0_2px_8px_-2px_rgba(20,40,29,0.1)]";
  const selected = "bg-orchid-main/7 ring-1 ring-orchid-main/25 shadow-[0_6px_18px_-12px_rgba(88,44,77,0.26)]";

  return (
    <div
      ref={ref}
      data-flip-id={dataFlipId}
      className={cn(base, isSelected && selected, className)}
      {...rest}
    >
      {children}
    </div>
  );
});

export default RowCard;
