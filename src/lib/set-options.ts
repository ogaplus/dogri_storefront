/**
 * Suit "set options" (with / without pant, with / without dupatta), extra sizes and the size guide.
 *
 * WEBSITE-ONLY FOR NOW. The Store API sells one thing per size: the complete suit, in S–2XL. The
 * server prices every order line from handle + size, so the website must never put another
 * combination in the bag (the shopper would be charged the complete-suit price). Until Storefront
 * Studio stores what a product consists of and the add-on prices, this file:
 *   - works out a product's pieces from its category code;
 *   - shows the other combinations and the sizes 3XL–5XL on every product page (selectable, with
 *     a live price), but they can't be added to the bag yet ("Coming soon");
 *   - keeps preview add-on prices as a SAMPLE share of the complete-suit price.
 * When the API gains these fields, swap the data source here; the PDP UI stays as it is.
 *
 * This file is identical in both storefront templates.
 */

import type { ProductOption, SizeCode } from "@/lib/dogri/types";

/**
 * Sample set-options preview (demo combinations + "Soon" sizes). OFF: real sizes and set
 * combinations now come from Studio → Settings → Sizes & sets. To show the old demo again, set
 * NEXT_PUBLIC_SET_OPTIONS_PREVIEW=1 and rebuild.
 */
export const SET_OPTIONS_PREVIEW = process.env.NEXT_PUBLIC_SET_OPTIONS_PREVIEW === "1";

/**
 * Preview for this page view: the env switch, or (development builds only) `?preview=sets` in the
 * URL, so a demo or a test doesn't need a restart. Production builds ignore the URL.
 */
export function isSetPreview(previewParam: string | null | undefined): boolean {
  return SET_OPTIONS_PREVIEW || (process.env.NODE_ENV !== "production" && previewParam === "sets");
}

export type Piece = "bottom" | "dupatta";

export interface CategoryInfo {
  /** Shopper-facing category name, matching the header menu. */
  label: string;
  /** Label of the main piece's size group, e.g. "Kurta (1 Pc.)". */
  mainPiece: string;
  /** Optional pieces the shopper may leave out, in display order. */
  pieces: { piece: Piece; name: string }[];
}

const PANT = { piece: "bottom", name: "Pant" } as const;
const SHARARA = { piece: "bottom", name: "Sharara" } as const;
const DUPATTA = { piece: "dupatta", name: "Dupatta" } as const;

/** DOGRI category codes (Store API `attributes.category`). Unknown codes: no set options. */
const CATEGORIES: Record<string, CategoryInfo> = {
  skd: { label: "Straight Kurta Sets", mainPiece: "Kurta (1 Pc.)", pieces: [PANT, DUPATTA] },
  a_line_skd: { label: "A-Line Kurta Sets", mainPiece: "Kurta (1 Pc.)", pieces: [PANT, DUPATTA] },
  farsi_set_skd: { label: "Farsi Kurta Sets", mainPiece: "Kurta (1 Pc.)", pieces: [PANT, DUPATTA] },
  farsi_set_kp: { label: "Farsi Kurta Pant Sets", mainPiece: "Kurta (1 Pc.)", pieces: [PANT] },
  kp: { label: "Kurta Pant Sets", mainPiece: "Kurta (1 Pc.)", pieces: [PANT] },
  sharara_divider_set: { label: "Sharara Sets", mainPiece: "Kurta (1 Pc.)", pieces: [SHARARA, DUPATTA] },
  anarkali: { label: "Anarkali Sets", mainPiece: "Anarkali (1 Pc.)", pieces: [PANT, DUPATTA] },
  cord_set: { label: "Co-ord Sets", mainPiece: "Top (1 Pc.)", pieces: [PANT] },
  unstitched: { label: "Unstitched Suits", mainPiece: "Size", pieces: [] },
};

export function categoryInfo(code: string | null | undefined): CategoryInfo | null {
  if (!code) return null;
  return CATEGORIES[code.trim().toLowerCase()] ?? null;
}

/**
 * SAMPLE add-on prices for preview: each optional piece's share of the complete-suit price.
 * Recommended final model (to come from Studio): a kurta price per size plus a fixed pant price
 * and a fixed dupatta price, the same in every size. Replace these when the client gives them.
 */
const SAMPLE_PIECE_SHARE: Record<Piece, number> = { bottom: 0.2, dupatta: 0.25 };

/** Which optional pieces are included. Every piece starts included (the complete suit). */
export type SetChoice = Partial<Record<Piece, boolean>>;

export function isCompleteSet(info: CategoryInfo | null, choice: SetChoice): boolean {
  return !info || info.pieces.every(({ piece }) => choice[piece] !== false);
}

/** Price of a combination: the complete-suit price minus the sample share of each piece left out. */
export function setPrice(completePrice: number, info: CategoryInfo | null, choice: SetChoice): number {
  if (!info) return completePrice;
  let price = completePrice;
  for (const { piece } of info.pieces) {
    if (choice[piece] === false) price -= roundTo10(completePrice * SAMPLE_PIECE_SHARE[piece]);
  }
  return Math.max(price, 0);
}

/** Preview label for a piece's add-on price, e.g. "+₹260". */
export function pieceAddOn(completePrice: number, piece: Piece): number {
  return roundTo10(completePrice * SAMPLE_PIECE_SHARE[piece]);
}

const roundTo10 = (n: number) => Math.round(n / 10) * 10;

/**
 * Stable key of a non-complete combination, e.g. "no-dupatta" or "no-bottom-no-dupatta"; null for
 * the complete suit. Used in bag line ids, so one size can sit in the bag in several combinations.
 */
export function setKey(info: CategoryInfo | null, choice: SetChoice): string | null {
  if (!info) return null;
  const left = info.pieces.filter(({ piece }) => choice[piece] === false).map(({ piece }) => `no-${piece}`);
  return left.length ? left.join("-") : null;
}

/** Shopper-facing name of a non-complete combination, e.g. "Without Dupatta"; "" for the complete suit. */
export function setLabel(info: CategoryInfo | null, choice: SetChoice): string {
  if (!info) return "";
  return info.pieces
    .filter(({ piece }) => choice[piece] === false)
    .map(({ name }) => `Without ${name}`)
    .join(" · ");
}

/** What the chosen combination contains, e.g. ["Kurta", "Pant"] (main piece first). */
export function includedPieces(info: CategoryInfo | null, choice: SetChoice): string[] {
  if (!info || info.pieces.length === 0) return [];
  const main = info.mainPiece.replace(/\s*\(.*\)\s*$/, "");
  return [main, ...info.pieces.filter(({ piece }) => choice[piece] !== false).map(({ name }) => name)];
}

/** Sizes the client wants (up to 5XL). The API sells S–2XL today; the rest preview as "Coming soon". */
export const PLANNED_SIZES = ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"] as const;
export type PlannedSize = (typeof PLANNED_SIZES)[number];

/** A size button: a real API option, or a planned size that can't be ordered yet. */
export type SizeSlot =
  | { kind: "option"; code: SizeCode; option: ProductOption }
  | { kind: "coming-soon"; code: PlannedSize };

/** The API's sizes, plus (preview only) the planned sizes it doesn't sell yet. */
export function sizeSlots(options: ProductOption[], preview = SET_OPTIONS_PREVIEW): SizeSlot[] {
  const slots: SizeSlot[] = options.map((option) => ({ kind: "option", code: option.code, option }));
  if (!preview || options.length === 0) return slots;
  const have = new Set<string>(options.map((o) => o.code));
  for (const code of PLANNED_SIZES) if (!have.has(code)) slots.push({ kind: "coming-soon", code });
  return slots;
}

/* ------------------------------------------------------------------ size guide */

/**
 * DOGRI's measurement chart (garment measurements), shown when Studio has no size-chart image for
 * the product. Both units come from DOGRI's own chart; Settings → Sizes & sets picks which one the
 * website shows (chartUnit).
 */
export type ChartUnit = "in" | "cm";

interface ChartTable {
  name: string;
  columns: readonly string[];
  /** Per size code: measurements in the column order, in inches and in centimetres. */
  rows: { code: string; bust: number; in: number[]; cm: number[] }[];
}

export const SIZE_GUIDE = {
  title: "Measurement chart",
  note: {
    in: "All measurements are of the garment, in inches. Fit can vary slightly by style.",
    cm: "All measurements are of the garment, in centimetres. Fit can vary slightly by style.",
  },
  tables: [
    {
      name: "Kurta",
      columns: ["Length", "Chest", "Waist", "Hip", "Shoulder"],
      rows: [
        { code: "M", bust: 38, in: [46, 38, 35, 40.5, 14.5], cm: [116.84, 96.52, 88.9, 102.87, 36.83] },
        { code: "L", bust: 40, in: [46, 40, 38, 43, 15], cm: [116.84, 101.6, 96.52, 109.22, 38.1] },
        { code: "XL", bust: 42, in: [46, 42, 40, 45, 15.5], cm: [116.84, 106.68, 101.6, 114.3, 39.37] },
        { code: "2XL", bust: 44, in: [46, 44.5, 42.5, 47, 16], cm: [116.84, 113.03, 107.95, 119.38, 40.64] },
        { code: "3XL", bust: 46, in: [46, 46.5, 44.5, 49, 16.5], cm: [116.84, 118.11, 113.03, 124.46, 41.91] },
      ],
    },
    {
      name: "Bottom",
      columns: ["Length", "Waist", "Round bottom", "Hip", "Crotch"],
      rows: [
        { code: "M", bust: 38, in: [38, 28, 16, 42, 28], cm: [96.52, 71.12, 40.64, 106.68, 71.12] },
        { code: "L", bust: 40, in: [38, 30, 16, 44, 29], cm: [96.52, 76.2, 40.64, 111.76, 73.66] },
        { code: "XL", bust: 42, in: [38, 32, 17, 46, 30], cm: [96.52, 81.28, 43.18, 116.84, 76.2] },
        { code: "2XL", bust: 44, in: [38, 34, 17, 48, 31], cm: [96.52, 86.36, 43.18, 121.92, 78.74] },
        { code: "3XL", bust: 46, in: [38, 36, 18, 50, 32], cm: [96.52, 91.44, 45.72, 127, 81.28] },
      ],
    },
  ] as ChartTable[],
  howToMeasure: [
    { name: "Chest", text: "Under the arms, around the fullest part of the chest. Keep the tape flat, not tight." },
    { name: "Waist", text: "Around your natural waist, the narrowest point just above the navel." },
    { name: "Hip", text: "Feet together, around the fullest part of the hips." },
    { name: "Shoulder", text: "Across the back, from one shoulder edge to the other." },
  ],
  tip: "Between two sizes? Take the larger one. Better still, measure a kurta you love and compare it with the chart.",
} as const;

/* ------------------------------------------------------------------ PDP copy */

/** From the shipping policy (dispatch 2–3 working days, delivery 4–7 days). Keep in step with it. */
export const DELIVERY_PROMISE = "Ships in 2–3 days · Delivered in 4–7 days";
