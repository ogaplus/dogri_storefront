"use client";

import { useState } from "react";
import { SIZE_GUIDE, type ChartUnit } from "@/lib/set-options";
import { cn } from "@/lib/utils";

const UNITS: { value: ChartUnit; label: string }[] = [
  { value: "in", label: "Inches" },
  { value: "cm", label: "CM" },
];

/** Size names as printed on DOGRI's chart. */
const CHART_SIZE: Record<string, string> = { "2XL": "XXL", "3XL": "XXXL" };

/** Section headings as printed on DOGRI's chart. */
const SECTION: Record<string, string> = { Kurta: "Garment measurement (kurta)", Bottom: "Bottom measurement" };

/** Centimetres as on the chart (88.90, 127.00); inches as they are (14.5, 46). */
const show = (value: number, unit: ChartUnit) => (unit === "cm" ? value.toFixed(2) : String(value));

// The chart's look: bold serif on plain white, dark rules, no tinted rows.
const LINE = "#3a3433";
// Lining figures (Georgia's old-style digits drop below the line, unlike the chart).
const SERIF = 'Charter, "Bitstream Charter", Cambria, "Times New Roman", serif';

/**
 * Body of the "Size guide" dialog: DOGRI's measurement chart, drawn like the printed one (kurta and
 * bottom, every size), the same on every product, with an Inches / CM switch.
 */
export function SizeGuideContent({ unit: initialUnit = "in" }: { /** Unit shown first; inches when not set. */ unit?: ChartUnit }) {
  const [unit, setUnit] = useState<ChartUnit>(initialUnit);
  const sizes = SIZE_GUIDE.tables[0].rows.map((r) => `${CHART_SIZE[r.code] ?? r.code} (${r.bust})`);

  return (
    <div>
      <div className="overflow-x-auto">
        <div
          className="min-w-[640px] overflow-hidden rounded-xl border-2 bg-white pb-3 font-bold [font-variant-numeric:lining-nums_tabular-nums] text-[#1d1d1b]"
          style={{ borderColor: LINE, fontFamily: SERIF }}
        >
          <div className="relative border-b border-[#d9d4cf] bg-white px-4 py-2">
            <h4 className="text-center text-[24px] font-bold uppercase leading-tight sm:text-[28px]" style={{ fontFamily: SERIF }}>
              Measurement chart ({unit === "cm" ? "CM" : "Inches"})
            </h4>
            <div className="mt-1.5 flex justify-center font-normal lg:absolute lg:right-3 lg:top-1/2 lg:mt-0 lg:-translate-y-1/2" style={{ fontFamily: "var(--font-body)" }}>
              <div role="group" aria-label="Measurement unit" className="inline-flex rounded-full border border-border bg-white/80 p-0.5">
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
          </div>

          {SIZE_GUIDE.tables.map((table) => (
            <section key={table.name} className="px-3 sm:px-4">
              <h5
                className="mx-auto mb-2 mt-3 w-fit px-8 py-1 text-center text-[17px] font-bold uppercase sm:text-[18px]"
                style={{ fontFamily: SERIF }}
              >
                {SECTION[table.name] ?? table.name}
              </h5>
              <div className="overflow-hidden rounded-lg border-[1.5px]" style={{ borderColor: LINE }}>
                <table className="w-full border-collapse text-[15px] tabular-nums sm:text-[16px]">
                  <caption className="sr-only">
                    {table.name} measurements in {unit === "cm" ? "centimetres" : "inches"}
                  </caption>
                  <colgroup>
                    <col className="w-[7%]" />
                    <col className="w-[28%]" />
                    {sizes.map((s) => (
                      <col key={s} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr className="border-b-[1.5px] text-[14px] uppercase sm:text-[15px] [&>th]:py-1.5" style={{ borderColor: LINE }}>
                      <th scope="col" className="border-r px-2 py-2 text-center" style={{ borderColor: LINE }}>
                        No.
                      </th>
                      <th scope="col" className="border-r px-3 py-2 text-left" style={{ borderColor: LINE }}>
                        Garment measurement
                      </th>
                      {sizes.map((s, i) => (
                        <th
                          key={s}
                          scope="col"
                          className={cn("whitespace-nowrap px-2 py-2 text-center", i < sizes.length - 1 && "border-r")}
                          style={{ borderColor: LINE }}
                        >
                          {s}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.columns.map((measure, m) => (
                      <tr key={measure} className={cn(m > 0 && "border-t border-[#d9d4cf]")}>
                        <td className="border-r px-2 py-1 text-center" style={{ borderColor: LINE }}>
                          {m + 1}
                        </td>
                        <th scope="row" className="border-r px-3 py-1 text-left font-bold uppercase" style={{ borderColor: LINE }}>
                          {measure}
                        </th>
                        {table.rows.map((row, i) => (
                          <td
                            key={row.code}
                            className={cn("px-2 py-1 text-center", i < table.rows.length - 1 && "border-r")}
                            style={{ borderColor: LINE }}
                          >
                            {show(row[unit][m], unit)}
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
