"use client";

import { useState } from "react";
import { eyebrow } from "@/components/commerce/ui";
import { SIZE_GUIDE, type ChartUnit } from "@/lib/set-options";
import { cn } from "@/lib/utils";

const UNITS: { value: ChartUnit; label: string }[] = [
  { value: "in", label: "Inches" },
  { value: "cm", label: "CM" },
];

/** Centimetres as on DOGRI's printed chart (88.90, 127.00); inches as they are (14.5, 46). */
const show = (value: number, unit: ChartUnit) => (unit === "cm" ? value.toFixed(2) : String(value));

/**
 * Body of the "Size guide" dialog: DOGRI's one measurement chart (kurta and bottom, every size),
 * the same on every product, with an Inches / CM switch.
 */
export function SizeGuideContent({
  highlight,
  unit: initialUnit = "in",
}: {
  /** The shopper's chosen size, marked in the table. */
  highlight?: string | null;
  /** Unit shown first (Settings → Sizes & sets); inches when not set. */
  unit?: ChartUnit;
}) {
  const [unit, setUnit] = useState<ChartUnit>(initialUnit);
  const unitLabel = unit === "cm" ? "cm" : "in";

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={eyebrow}>{SIZE_GUIDE.title}</p>
          <div role="group" aria-label="Measurement unit" className="inline-flex rounded-full border border-border bg-sand/60 p-0.5">
            {UNITS.map((u) => (
              <button
                key={u.value}
                type="button"
                aria-pressed={unit === u.value}
                onClick={() => setUnit(u.value)}
                className={cn(
                  "h-8 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.14em] transition-colors",
                  unit === u.value ? "bg-terracotta text-white" : "text-charcoal/70 hover:text-charcoal"
                )}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-[12.5px] leading-relaxed text-charcoal/80">{SIZE_GUIDE.note[unit]}</p>
      </div>

      {SIZE_GUIDE.tables.map((table) => {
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
                  {table.rows.map((row) => {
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
                            {show(value, unit)}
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
