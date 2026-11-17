import Link from "next/link";

interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5">
      <ol className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] uppercase tracking-[0.18em] text-muted">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-2.5">
              {index > 0 && (
                <span aria-hidden className="h-px w-3 bg-charcoal/30" />
              )}
              {item.href && !last ? (
                <Link href={item.href} className="transition-colors hover:text-terracotta">
                  {item.label}
                </Link>
              ) : (
                <span className="text-charcoal" aria-current={last ? "page" : undefined}>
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
