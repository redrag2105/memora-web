"use client";

import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

import type { Expert, ExpertSortOption } from "@/types/expert-types";
import { ExpertFilterTags } from "./expert-filter-tags";
import { ExpertHeader } from "./expert-header";
import { ExpertSearch } from "./expert-search";

export { ExpertFilterTags, ExpertHeader, ExpertSearch };

export function ExpertSort({
  value,
  onChange,
}: {
  value: ExpertSortOption;
  onChange: (value: ExpertSortOption) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-sm text-ring-primary/60">
      <span>Sort by</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as ExpertSortOption)}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-ring-primary focus:border-ring-accent focus:outline-none"
      >
        <option value="rating">Top rated</option>
        <option value="experience">Experience</option>
        <option value="name">Name</option>
      </select>
    </label>
  );
}

export function ExpertGrid({ experts }: { experts: Expert[] }) {
  if (experts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ring-primary/15 bg-white px-6 py-16 text-center">
        <h2 className="font-serif text-2xl font-medium text-ring-primary">
          No consultants match that filter
        </h2>
        <p className="mt-3 text-ring-primary/55">
          Try a broader search or remove one of the specialty tags.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {experts.map((expert) => (
        <article
          key={expert.id}
          className="rounded-2xl border border-ring-primary/10 bg-white p-6 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between">
            <span className={cn(tw.label, "text-ring-accent/75")}>
              {expert.location}
            </span>
            <span className="text-sm text-ring-primary/45">
              {expert.experience} yrs
            </span>
          </div>
          <h3 className="font-serif text-2xl font-medium text-ring-primary">
            {expert.name}
          </h3>
          <p className="mt-1 text-ring-accent">{expert.specialty}</p>
          <p className="mt-4 text-sm leading-6 text-ring-primary/60">
            {expert.bio}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {expert.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-ring-primary/10 px-3 py-1 text-xs text-ring-primary/55"
              >
                {tag}
              </span>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between text-sm">
            <span className="text-ring-primary/45">Rating</span>
            <span className="font-medium text-ring-primary">
              {expert.rating.toFixed(1)} / 5
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}
