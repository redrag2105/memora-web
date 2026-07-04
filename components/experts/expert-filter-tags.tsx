"use client";

import { cn } from "@/lib/utils";
import { EXPERT_TAGS, ExpertTag } from "@/constants/expert-constants";

interface ExpertFilterTagsProps {
  selectedTags: string[];
  onTagToggle: (tag: string) => void;
  onClearAll: () => void;
}

export function ExpertFilterTags({
  selectedTags,
  onTagToggle,
  onClearAll,
}: ExpertFilterTagsProps) {
  return (
    <div className="space-y-3">
      {/* Label & Clear */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-ink">
          Filter by specialty
        </span>
        {selectedTags.length > 0 && (
          <button
            onClick={onClearAll}
            className="text-xs text-ring-accent transition-colors hover:text-ring-primary"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-2">
        {EXPERT_TAGS.map((tag) => {
          const isSelected = selectedTags.includes(tag);
          return (
            <button
              key={tag}
              onClick={() => onTagToggle(tag)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-all duration-200",
                isSelected
                  ? "border-ring-accent bg-ring-accent text-white"
                  : "border-slate-200 bg-white text-ink-light hover:border-ring-accent hover:text-ring-accent",
              )}
            >
              {tag}
            </button>
          );
        })}
      </div>
    </div>
  );
}
