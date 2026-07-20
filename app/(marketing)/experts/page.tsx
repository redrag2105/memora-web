"use client";

import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

import { useState, useMemo } from "react";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import { ExpertSortOption } from "@/types/expert-types";
import { MOCK_EXPERTS } from "@/constants/expert-constants";
import {
  ExpertGrid,
  ExpertSearch,
  ExpertSort,
  ExpertFilterTags,
  ExpertHeader,
} from "@/components/experts";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const luxuryFrame =
  "rounded-[20px] border border-ring-accent/28 shadow-[0_28px_72px_color-mix(in_srgb,var(--color-ring-secondary)_42%,transparent)]";

export default function ExpertsPage() {
  // State
  const [search, setSearch] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<ExpertSortOption>("rating");

  // Filter and sort experts
  const filteredExperts = useMemo(() => {
    let result = [...MOCK_EXPERTS];

    // Apply search filter
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      result = result.filter(
        (expert) =>
          expert.name.toLowerCase().includes(searchLower) ||
          expert.specialty.toLowerCase().includes(searchLower) ||
          expert.tags.some((tag) => tag.toLowerCase().includes(searchLower)),
      );
    }

    // Apply tag filters
    if (selectedTags.length > 0) {
      result = result.filter((expert) =>
        selectedTags.some((tag) => expert.tags.includes(tag)),
      );
    }

    // Apply sorting
    result.sort((a, b) => {
      switch (sortBy) {
        case "rating":
          return b.rating - a.rating;
        case "experience":
          return b.experience - a.experience;
        case "name":
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });

    return result;
  }, [search, selectedTags, sortBy]);

  // Handlers
  const handleTagToggle = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  return (
    <main className="min-h-screen bg-ring-background">
      <Navbar />
      <div className={cn(tw.container, "px-4 pt-8")}>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Consultants</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Page Content */}
      <section className={cn(tw.container, "px-4 py-12 md:py-16")}>
        {/* Header */}
        <ExpertHeader expertCount={filteredExperts.length} />

        {/* Controls Section */}
        <div className={cn(luxuryFrame, "mb-8 space-y-6 bg-white p-6")}>
          {/* Search & Sort Row */}
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <ExpertSearch value={search} onChange={setSearch} />
            <ExpertSort value={sortBy} onChange={setSortBy} />
          </div>

          {/* Filter Tags */}
          <ExpertFilterTags
            selectedTags={selectedTags}
            onTagToggle={handleTagToggle}
            onClearAll={() => setSelectedTags([])}
          />
        </div>

        {/* Expert Grid */}
        <ExpertGrid experts={filteredExperts} />
      </section>
      <SiteFooter className={tw.surfaceLight} />
    </main>
  );
}
