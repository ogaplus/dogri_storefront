/**
 * Background tones for the homepage colour wash (see "SCROLL ANIMATIONS" in globals.css).
 * A section declares one with `data-tone`; while it sits near the middle of the screen the
 * page background eases to that tone.
 */
export type WashTone = "ivory" | "sand" | "beige" | "blush";

/** Product rows take turns, so two rows in a row never share a background. */
export const ROW_TONES: WashTone[] = ["blush", "ivory"];
