"use client";

import { useState } from "react";
import { chartValue, DEFAULT_SIZE_CHART, type ChartUnit, type SizeChart } from "@/lib/set-options";
import { cn } from "@/lib/utils";

const UNITS: { value: ChartUnit; label: string }[] = [
  { value: "in", label: "Inches" },
  { value: "cm", label: "CM" },
];

const rule = "border-charcoal/20";

/**
 * Body of the "Size guide" dialog: the store's measurement chart (Studio → Settings → Sizes & sets,
 * else DOGRI's printed chart), the same on every product, with an Inches / CM switch. Laid out like
 * the printed chart: measurements down the side, sizes across. On phones the No. column hides and
 * size notes drop under the size so the table fits the screen.
 */
export function SizeGuideContent({
  chart,
  unit: initialUnit = "in",
}: {
  /** Chart saved in Studio; null/undefined = the default chart. */
  chart?: SizeChart | null;
  /** Unit shown first; inches when not set. */
  unit?: ChartUnit;
}) {
  const [unit, setUnit] = useState<ChartUnit>(initialUnit);
  const data = chart && chart.sizes.length > 0 && chart.tables.length > 0 ? chart : DEFAULT_SIZE_CHART;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12.5px] leading-snug text-charcoal/75">Garment measurements. Fit can vary slightly by style.</p>
        <div role="group" aria-label="Measurement unit" className="flex items-center gap-2.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-charcoal/70">Show in</span>
          <div className="inline-flex rounded-full border-2 border-terracotta p-[3px]">
            {UNITS.map((u) => {
              const on = unit === u.value;
              return (
                <button
                  key={u.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setUnit(u.value)}
                  className={cn(
                    "h-9 min-w-[4.75rem] rounded-full px-4 text-[12px] font-bold uppercase tracking-[0.14em] transition-colors",
                    on ? "bg-terracotta text-white shadow-sm" : "text-terracotta hover:bg-terracotta/[0.08]"
                  )}
                >
                  {u.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-charcoal/60 bg-white">
        <h4 className={cn("border-b px-3 py-2.5 text-center text-[14px] font-bold uppercase tracking-[0.14em] sm:text-[16px]", rule)}>
          Measurement chart ({unit === "cm" ? "CM" : "Inches"})
        </h4>

        <div className="space-y-3 px-2 pb-3 sm:px-4 sm:pb-4">
          {data.tables.map((table, t) => (
            <section key={`${table.title}-${t}`}>
              <h5 className="mb-2 mt-3 text-center text-[11.5px] font-bold uppercase tracking-[0.16em] text-charcoal/85 sm:text-[12.5px]">
                {table.title}
              </h5>
              <div className="overflow-x-auto rounded-md border border-charcoal/50">
                <table className="w-full border-collapse text-[12.5px] tabular-nums text-charcoal sm:text-[14px]">
                  <caption className="sr-only">
                    {table.title} in {unit === "cm" ? "centimetres" : "inches"}
                  </caption>
                  <thead>
                    <tr className="border-b border-charcoal/50 text-[10.5px] font-bold uppercase tracking-[0.06em] sm:text-[11.5px]">
                      <th scope="col" className={cn("hidden w-12 border-r px-2 py-2 text-center sm:table-cell", rule)}>
                        No.
                      </th>
                      <th scope="col" className={cn("border-r px-2 py-2 text-left sm:px-3", rule)}>
                        <span className="sm:hidden">Size</span>
                        <span className="hidden sm:inline">Garment measurement</span>
                      </th>
                      {data.sizes.map((size, i) => (
                        <th
                          key={`${size.label}-${i}`}
                          scope="col"
                          className={cn("px-1 py-2 text-center sm:px-2", i < data.sizes.length - 1 && cn("border-r", rule))}
                        >
                          {size.label}
                          {size.note ? (
                            <span className="block font-semibold normal-case tracking-normal text-charcoal/60 sm:ml-1 sm:inline sm:text-charcoal">
                              ({size.note})
                            </span>
                          ) : null}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, r) => (
                      <tr key={`${row.name}-${r}`} className={cn(r > 0 && cn("border-t", rule))}>
                        <td className={cn("hidden border-r px-2 py-[5px] text-center text-charcoal/70 sm:table-cell", rule)}>{r + 1}</td>
                        <th
                          scope="row"
                          className={cn(
                            "border-r px-2 py-[5px] text-left text-[10.5px] font-bold uppercase tracking-[0.06em] sm:px-3 sm:text-[12.5px]",
                            rule
                          )}
                        >
                          {row.name}
                        </th>
                        {data.sizes.map((size, i) => (
                          <td
                            key={`${size.label}-${i}`}
                            className={cn("px-1 py-[5px] text-center sm:px-2", i < data.sizes.length - 1 && cn("border-r", rule))}
                          >
                            {chartValue(row.values[i] ?? null, unit)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
