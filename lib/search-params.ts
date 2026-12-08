import type { BlogStatusFilter } from "@/types/blog-types";

type SearchParamsInput = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export const blogParamsCache = {
  parse(searchParams: SearchParamsInput): { status: BlogStatusFilter } {
    const raw = firstValue(searchParams.status);
    if (raw === "published" || raw === "archived") {
      return { status: raw };
    }
    return { status: "all" };
  },
};
