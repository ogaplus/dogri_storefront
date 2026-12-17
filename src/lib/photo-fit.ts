/**
 * How a product photo sits in the product page's main photo box. Photos come in many shapes
 * (3:4, 4:5, 2:3, 9:16…) while the box is about 3:4, so the photo's own shape decides:
 * - fill:     about the box's shape (wider): fills it, trimming a sliver off the sides.
 * - fill-top: about the box's shape (taller): fills it, trimming a sliver off the bottom, never the head.
 * - whole:    clearly taller or wider: the whole photo shows, with plain bands beside it.
 */
export type PhotoFit = "fill" | "fill-top" | "whole";

/** Largest share of a photo trimmed to fill the box; past it the whole photo shows instead. */
export const MAX_CROP = 0.08;

/** Ratios are width / height. */
export function photoFit(photoRatio: number, boxRatio: number): PhotoFit {
  if (photoRatio < boxRatio) return 1 - photoRatio / boxRatio <= MAX_CROP ? "fill-top" : "whole";
  return 1 - boxRatio / photoRatio <= MAX_CROP ? "fill" : "whole";
}

export const PHOTO_FIT_CLASS: Record<PhotoFit, string> = {
  fill: "object-cover object-center",
  "fill-top": "object-cover object-top",
  whole: "object-contain object-center",
};
