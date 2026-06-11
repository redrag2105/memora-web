"use client";

import React, { memo } from "react";
import { cn } from "@/lib/utils";
import { OrchidSpecies } from "./mock-data";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Leaf } from "lucide-react";

interface PlantLibraryProps {
  plants: OrchidSpecies[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export const PlantLibrary = memo(({ plants, selectedId, onSelect }: PlantLibraryProps) => {
  return (
    <div className="flex flex-col h-full bg-paper/50 rounded-xl border border-ink/4 backdrop-blur-md overflow-hidden shadow-sm">
      <div className="p-4 border-b border-ink/4">
        <h2 className="text-sm font-semibold tracking-tight text-ink">Plant Ontology</h2>
        <p className="text-[11px] text-ink-light/60 mt-1">Select a species profile to inspect lifecycle knowledge</p>
      </div>
      <ScrollArea className="flex-1 p-3">
        <div className="flex flex-col gap-2 pb-4">
          {plants.map((plant) => (
            <button
              key={plant.id}
              onClick={() => onSelect(plant.id)}
              className={cn(
                "group relative flex flex-col items-start gap-1 p-3 text-left transition-all duration-300 rounded-lg outline-none",
                "bg-white/40 border border-white/20 shadow-sm hover:shadow-md hover:bg-white/60",
                selectedId === plant.id
                  ? "ring-1 ring-orchid-main shadow-md bg-orchid-main/5"
                  : ""
              )}
            >
              {selectedId === plant.id && (
                <div className="absolute inset-y-0 left-0 w-1 bg-orchid-main rounded-l-lg" />
              )}
              <div className="flex w-full items-center justify-between">
                <span className="text-[13px] font-medium text-ink truncate pr-2">
                  {plant.name}
                </span>
                <Leaf className={cn("h-3.5 w-3.5 shrink-0 transition-colors", selectedId === plant.id ? "text-orchid-main" : "text-ink-light/40")} />
              </div>
              <div className="flex items-center gap-2 text-[10px] text-ink-light/50">
                <span className="px-1.5 py-0.5 rounded-sm bg-ink/3 uppercase tracking-wider">{plant.type}</span>
                <span>•</span>
                <span className="truncate">{plant.origin}</span>
              </div>
            </button>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
});
PlantLibrary.displayName = "PlantLibrary";
