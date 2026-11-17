import Link from "next/link";
import type { Cta } from "@/lib/dogri/links";

/** The small solid "View all" button under a product row (label comes from Studio when set). */
export function ViewAllLink({ cta }: { cta: Cta | null }) {
  if (!cta) return null;
  return (
    <div className="mt-9 flex justify-center md:mt-11">
      <Link
        href={cta.href}
        className="inline-flex h-10 items-center bg-terracotta px-9 text-[11px] uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-terracotta-dark"
      >
        {cta.label}
      </Link>
    </div>
  );
}
