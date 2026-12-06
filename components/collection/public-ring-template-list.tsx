import Link from "next/link";
import type { PublicCatalogMaterial, PublicRingTemplate } from "@/lib/catalog/public-catalog";

export function PublicRingTemplateList({ templates, materialCode, currentTemplateId, heading: Heading = "h2" }: {
  templates: readonly PublicRingTemplate[];
  materialCode?: PublicCatalogMaterial["materialCode"];
  currentTemplateId?: string;
  heading?: "h2" | "h3";
}) {
  return (
    <ul aria-label="Ring templates" className="mt-10 divide-y divide-ring-primary/15 border-y border-ring-primary/15">
      {templates.map(({ id, name, description }) => {
        const query = new URLSearchParams({ ring: id });
        if (materialCode) query.set("material", materialCode);

        return (
          <li key={id} className="grid gap-3 py-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6">
            <div className="min-w-0 wrap-anywhere">
              <Heading className="font-serif text-2xl leading-tight">{name}</Heading>
              {description && (
                <p lang="vi" className="mt-2 max-w-2xl text-sm leading-relaxed text-ring-primary/80">{description}</p>
              )}
            </div>
            <Link
              href={`/collection/catalog?${query}#specifications`}
              prefetch={false}
              aria-current={currentTemplateId === id ? "page" : undefined}
              aria-label={`View specifications for ${name}`}
              className="justify-self-start text-sm font-semibold underline decoration-ring-primary/35 underline-offset-4 hover:decoration-current"
            >
              View specifications
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
