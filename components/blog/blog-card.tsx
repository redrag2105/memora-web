"use client";

import Image from "next/image";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Blog } from "@/types/blog-types";
import { Badge } from "@/components/ui/badge";

interface BlogCardProps {
  blog: Blog;
}

export function BlogCard({ blog }: BlogCardProps) {
  const formattedDate = new Date(blog.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <article
      data-blog-card
      className="group flex flex-col overflow-hidden rounded-sm border border-ring-primary/10 bg-white transition-shadow duration-300 hover:shadow-lg hover:shadow-ring-accent/5"
    >
      {/* Image Container */}
      <div className="relative aspect-16/10 overflow-hidden">
        <Image
          src={blog.image}
          alt={blog.title}
          fill
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        {/* Status Badge */}
        <div className="absolute top-4 left-4">
          <Badge
            variant={blog.status ? "default" : "secondary"}
            className="backdrop-blur-sm"
          >
            {blog.status ? "Published" : "Archived"}
          </Badge>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-6">
        {/* Meta */}
        <time className="mb-3 text-sm text-muted-foreground">
          {formattedDate}
        </time>

        {/* Title */}
        <h2 className="mb-3 font-serif text-xl leading-tight font-medium text-ring-primary transition-colors duration-200 group-hover:text-ring-accent">
          <Link href={`/blog/${blog.id}`} className="block">
            {blog.title}
          </Link>
        </h2>

        {/* Read More Link */}
        <div className="mt-auto pt-4">
          <Link
            href={`/blog/${blog.id}`}
            className="inline-flex items-center text-sm font-medium text-ring-primary/55 transition-colors duration-200 hover:text-ring-accent"
          >
            Read Article
            <svg
              className="ml-1.5 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17 8l4 4m0 0l-4 4m4-4H3"
              />
            </svg>
          </Link>
        </div>
      </div>
    </article>
  );
}
