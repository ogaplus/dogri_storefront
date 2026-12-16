import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl } from "@/lib/site";

interface Crumb {
  label: string;
  href?: string;
}

/** Visible trail plus schema.org BreadcrumbList, so search results show the path. Server-only. */
export function Breadcrumb({ items, hidden = false }: { items: Crumb[]; hidden?: boolean }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: absoluteUrl(item.href) } : {}),
    })),
  };
  if (hidden) return <JsonLd data={jsonLd} />;
  return (
    <nav aria-label="Breadcrumb" className="mb-5">
      <JsonLd data={jsonLd} />
      <ol className="flex min-w-0 items-center gap-x-2.5 text-[10.5px] uppercase tracking-[0.18em] text-muted">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className={last ? "flex min-w-0 items-center gap-2.5" : "flex shrink-0 items-center gap-2.5"}>
              {index > 0 && (
                <span aria-hidden className="h-px w-3 shrink-0 bg-charcoal/30" />
              )}
              {item.href && !last ? (
                <Link href={item.href} className="-my-2 inline-block py-2 transition-colors hover:text-terracotta">
                  {item.label}
                </Link>
              ) : (
                <span className="truncate text-charcoal" title={item.label} aria-current={last ? "page" : undefined}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
