import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";
import { blogParamsCache } from "@/lib/search-params";
import { getBlogs } from "@/server/services/blog-services";
import { Navbar } from "@/components/ui/navbar";
import { BlogHeader, BlogFilterTabs, BlogGrid } from "@/components/blog";
import { SiteFooter } from "@/components/ui/site-footer";

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function BlogsPage({ searchParams }: PageProps) {
  // 1. Parse URL Params (Server Side)
  const { status } = blogParamsCache.parse(await searchParams);

  // 2. Fetch Data (Service Layer)
  const blogs = await getBlogs(status);

  // 3. Render - Minimalist Editorial Layout
  return (
    <main className="min-h-screen bg-ring-background">
      <Navbar />

      <section className={cn(tw.container, "px-4 py-24 md:py-32")}>
        {/* Editorial Header */}
        <BlogHeader />

        {/* Filter Tabs */}
        <BlogFilterTabs />

        {/* Blog Grid with GSAP Animations */}
        <BlogGrid blogs={blogs} />
      </section>
      <SiteFooter className={tw.surfaceLight} />
    </main>
  );
}
