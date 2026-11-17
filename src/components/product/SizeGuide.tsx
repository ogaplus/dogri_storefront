import { eyebrow } from "@/components/commerce/ui";
import { StoreImage } from "@/components/ui/StoreImage";
import { SIZE_GUIDE } from "@/lib/set-options";
import { cn } from "@/lib/utils";
import type { PublicImage } from "@/types";

/**
 * Body of the "Size guide" dialog. The product's own chart from Storefront Studio when it has one,
 * otherwise the standard chart (a table of garment measurements, how to measure, a tip).
 */
export function SizeGuideContent({
  chart,
  title,
  sizes,
  highlight,
}: {
  /** Studio's size-chart image for this product, if any. */
  chart: PublicImage | null;
  title: string;
  /** Sizes this product is sold in (plus the planned ones in preview); the table lists only these. */
  sizes: readonly string[];
  /** The shopper's chosen size, marked in the table. */
  highlight?: string | null;
}) {
  if (chart) {
    return (
      <div className="relative aspect-[4/5] w-full bg-sand">
        <StoreImage
          src={chart.url}
          alt={chart.alt || `${title} size chart`}
          fill
          className="object-contain"
          sizes="600px"
        />
      </div>
    );
  }

  const rows = SIZE_GUIDE.rows.filter(([code]) => sizes.includes(code));
  // No sizes known (a product without options): fall back to the sizes the store sells today, S to 2XL.
  const shown = rows.length > 0 ? rows : SIZE_GUIDE.rows.slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>{SIZE_GUIDE.title}</p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-charcoal/80">{SIZE_GUIDE.note}</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center text-[13px] tabular-nums">
          <caption className="sr-only">Size chart, garment measurements in inches</caption>
          <thead>
            <tr className="border-y border-border bg-sand/60 text-[10.5px] uppercase tracking-[0.18em] text-muted">
              {SIZE_GUIDE.columns.map((column, i) => (
                <th key={column} scope="col" className={cn("px-2 py-2.5 font-normal", i === 0 && "text-left")}>
                  {column}
                  {i > 0 && <span className="ml-1 normal-case tracking-normal opacity-70">(in)</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map(([code, bust, waist, hip]) => {
              const on = highlight === code;
              return (
                <tr
                  key={code}
                  aria-current={on ? "true" : undefined}
                  className={cn("border-b border-border", on && "bg-terracotta/[0.08]")}
                >
                  <th scope="row" className={cn("px-2 py-2.5 text-left text-[12.5px]", on ? "font-bold text-terracotta" : "font-bold")}>
                    {code}
                  </th>
                  <td className="px-2 py-2.5">{bust}</td>
                  <td className="px-2 py-2.5">{waist}</td>
                  <td className="px-2 py-2.5">{hip}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <h4 className={eyebrow}>How to measure</h4>
        <dl className="mt-3 space-y-2.5 text-[12.5px] leading-relaxed">
          {SIZE_GUIDE.howToMeasure.map((step) => (
            <div key={step.name} className="grid grid-cols-[3.25rem_1fr] gap-x-3">
              <dt className="font-bold">{step.name}</dt>
              <dd className="text-charcoal/80">{step.text}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="border border-border bg-sand/50 p-3.5 text-[12.5px] leading-relaxed text-charcoal/85">
        {SIZE_GUIDE.tip}
      </p>
    </div>
  );
}
