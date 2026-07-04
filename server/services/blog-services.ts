import type { Blog, BlogStatusFilter } from "@/types/blog-types";

const BLOGS: Blog[] = [
  {
    id: "atelier-memory-wave",
    title: "The memory wave behind every BioRing",
    image: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
    createdAt: "2026-06-21T00:00:00.000Z",
    status: true,
    category: "Craft",
    excerpt: "How voice, pulse, and touch become a tactile signature in precious metal.",
  },
  {
    id: "fingerprint-engraving-notes",
    title: "Fingerprint engraving, finished by hand",
    image: "/image/khac.jpg",
    createdAt: "2026-06-14T00:00:00.000Z",
    status: true,
    category: "Atelier",
    excerpt: "A closer look at biometric capture, polishing, and line fidelity.",
  },
  {
    id: "private-memory-cards",
    title: "Private memory cards for modern heirlooms",
    image: "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
    createdAt: "2026-05-30T00:00:00.000Z",
    status: false,
    category: "Memory",
    excerpt: "Why a physical card still matters in a digital-first memory journey.",
  },
];

export async function getBlogs(status: BlogStatusFilter = "all") {
  if (status === "published") return BLOGS.filter((blog) => blog.status);
  if (status === "archived") return BLOGS.filter((blog) => !blog.status);
  return BLOGS;
}
