import { eyebrow } from "@/components/commerce/ui";
import { StoreImage } from "@/components/ui/StoreImage";
import { SIZE_GUIDE, type ChartUnit } from "@/lib/set-options";
import { cn } from "@/lib/utils";
import type { PublicImage } from "@/types";

/**
 * Body of the "Size guide" dialog. The product's own chart from Storefront Studio when it has one,
 * otherwise DOGRI's measurement chart (kurta and bottom tables in the unit Studio picked).
 */
export function SizeGuideContent({
  chart,
  title,
  sizes,
  highlight,
  unit = "in",
}: {
  /** Studio's size-chart image for this product, if any. */
  chart: PublicImage | null;
  title: string;
  /** Sizes this product is sold in (plus the planned ones in preview); the table lists only these. */
  sizes: readonly string[];
  /** The shopper's chosen size, marked in the table. */
  highlight?: string | null;
  /** Unit picked in Settings → Sizes & sets; inches when not set. */
  unit?: ChartUnit;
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

  const unitLabel = unit === "cm" ? "cm" : "in";

  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>{SIZE_GUIDE.title}</p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-charcoal/80">{SIZE_GUIDE.note[unit]}</p>
      </div>

      {SIZE_GUIDE.tables.map((table) => {
        const rows = table.rows.filter((row) => sizes.includes(row.code));
        // A product without known sizes (or none in the chart) shows the whole chart.
        const shown = rows.length > 0 ? rows : table.rows;
        return (
          <div key={table.name}>
            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-charcoal">{table.name}</h4>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] border-collapse text-center text-[13px] tabular-nums">
                <caption className="sr-only">
                  {table.name} measurements in {unit === "cm" ? "centimetres" : "inches"}
                </caption>
                <thead>
                  <tr className="border-y border-border bg-sand/60 text-[10px] uppercase tracking-[0.14em] text-muted">
                    <th scope="col" className="px-2 py-2.5 text-left font-normal">
                      Size
                    </th>
                    {table.columns.map((column) => (
                      <th key={column} scope="col" className="px-2 py-2.5 font-normal">
                        {column}
                        <span className="ml-1 normal-case tracking-normal opacity-70">({unitLabel})</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((row) => {
                    const on = highlight === row.code;
                    return (
                      <tr
                        key={row.code}
                        aria-current={on ? "true" : undefined}
                        className={cn("border-b border-border", on && "bg-terracotta/[0.08]")}
                      >
                        <th
                          scope="row"
                          className={cn("whitespace-nowrap px-2 py-2.5 text-left text-[12.5px] font-bold", on && "text-terracotta")}
                        >
                          {row.code} <span className="font-normal text-muted">({row.bust})</span>
                        </th>
                        {row[unit].map((value, i) => (
                          <td key={table.columns[i]} className="px-2 py-2.5">
                            {value}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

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
