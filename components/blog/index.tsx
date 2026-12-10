"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useSearchParams } from "next/navigation";
import type { Blog } from "@/types/blog-types";
import { BlogCard } from "./blog-card";
import { BlogHeader } from "./blog-header";

export { BlogCard, BlogHeader };

const FILTERS = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Archived", value: "archived" },
] as const;

export function BlogFilterTabs() {
  const params = useSearchParams();
  const active = params.get("status") ?? "all";

  return (
    <div className="mb-10 flex flex-wrap items-center justify-center gap-3">
      {FILTERS.map((filter) => {
        const href = filter.value === "all" ? "/blog" : `/blog?status=${filter.value}`;
        const isActive = active === filter.value;

        return (
          <Link
            key={filter.value}
            href={href}
            className={`rounded-full border px-4 py-2 text-sm transition-colors ${
              isActive
                ? "border-ring-accent bg-ring-accent text-white"
                : "border-ring-primary/10 bg-white text-ring-primary/60 hover:border-ring-accent hover:text-ring-accent"
            }`}
          >
            {filter.label}
          </Link>
        );
      })}
    </div>
  );
}

export function BlogGrid({ blogs }: { blogs: Blog[] }) {
  if (blogs.length === 0) {
    return (
      <div className="rounded-sm border border-dashed border-ring-primary/15 bg-white/70 px-6 py-16 text-center">
        <h2 className="font-serif text-2xl font-medium text-ring-primary">
          No articles in this view
        </h2>
        <p className="mt-3 text-ring-primary/55">
          Try another filter to explore craft, biometrics, and memory stories.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
      {blogs.map((blog) => (
        <BlogCard key={blog.id} blog={blog} />
      ))}
    </div>
  );
}
