/**
 * Customer reviews for the homepage ("From the people").
 *
 * Add REAL reviews to CUSTOMER_REVIEWS (with the customer's permission). The SAMPLE_REVIEWS below
 * are placeholders for designing the section: they only render in development, never in a
 * production build, so the live site never shows made-up reviews.
 * TODO(dogri): move reviews into Storefront Studio when it supports them.
 */
export interface CustomerReview {
  name: string;
  city: string;
  text: string;
  rating: 1 | 2 | 3 | 4 | 5;
}

export const CUSTOMER_REVIEWS: CustomerReview[] = [];

const SAMPLE_REVIEWS: CustomerReview[] = [
  {
    name: "Sample review",
    city: "Jaipur",
    text: "Placeholder text to preview this section. The fabric felt soft, the print was even lovelier in person, and the fit was just right.",
    rating: 5,
  },
  {
    name: "Sample review",
    city: "Delhi",
    text: "Placeholder text to preview this section. Ordered for a family function — the colours were exactly as shown and it arrived quickly.",
    rating: 5,
  },
  {
    name: "Sample review",
    city: "Mumbai",
    text: "Placeholder text to preview this section. Comfortable all day, and I got so many compliments on the print.",
    rating: 4,
  },
];

/** Real reviews when there are any; sample text only while developing. */
export function homepageReviews(): { reviews: CustomerReview[]; sample: boolean } {
  if (CUSTOMER_REVIEWS.length > 0) return { reviews: CUSTOMER_REVIEWS, sample: false };
  if (process.env.NODE_ENV !== "production") return { reviews: SAMPLE_REVIEWS, sample: true };
  return { reviews: [], sample: false };
}

/* ------------------------------------------------------------------ product page reviews */

/**
 * A review on a product page. Add REAL reviews to PRODUCT_REVIEWS (with the customer's
 * permission); `photos` are image URLs the customer shared, `verified` only for real orders.
 * TODO(dogri): move into Storefront Studio when it supports reviews.
 */
export interface ProductReview {
  id: string;
  handle: string;
  name: string;
  city: string;
  rating: 1 | 2 | 3 | 4 | 5;
  title: string;
  text: string;
  /** ISO date, e.g. "2026-11-02". */
  date: string;
  size?: string;
  photos?: string[];
  verified: boolean;
}

export const PRODUCT_REVIEWS: ProductReview[] = [];

/**
 * Showcase reviews are only ever served in development or while the site is a private,
 * password-gated preview (SITE_PASSWORD). Removing the password at launch hides them
 * automatically, so the public site never shows them. Replace with real reviews before launch.
 */
function samplesAllowed(): boolean {
  // Sample reviews are never shown: the client doesn't want made-up reviews on any site.
  return false;
}

/** Showcase reviews for the private preview. They borrow the product's own photos for the photo layout. */
function sampleReviews(handle: string, photos: string[]): ProductReview[] {
  const pic = (i: number) => (photos.length ? [photos[i % photos.length]] : undefined);
  return [
    { id: "s1", handle, name: "Priya S.", city: "Jaipur", rating: 5, title: "Fabric is so soft", text: "The cotton feels light and breathable, the print is crisp, and the dupatta drapes beautifully. I wore it all day at a family function and was comfortable throughout.", date: "2026-11-08", size: "M", photos: pic(0), verified: false },
    { id: "s2", handle, name: "Ananya R.", city: "Pune", rating: 5, title: "Exactly like the photos", text: "Colour is true to the pictures and the stitching is neat. The fit at the shoulders is perfect and it looks even better in person.", date: "2026-10-29", size: "L", photos: pic(1), verified: false },
    { id: "s3", handle, name: "Meera K.", city: "Bengaluru", rating: 4, title: "Lovely, size up a little", text: "Beautiful set and quick delivery. The kurta runs slightly snug, so I'd suggest one size up if you're between sizes.", date: "2026-10-17", size: "XL", verified: false },
    { id: "s4", handle, name: "Ritika M.", city: "Delhi", rating: 5, title: "Gifted to my mother", text: "Packed with care and she loved the colour. Already planning to order another one for Diwali.", date: "2026-10-05", size: "2XL", photos: pic(2), verified: false },
  ];
}

/** Reviews for one product: real ones when there are any, else samples while previewing. */
export function productReviews(handle: string, photos: string[]): { reviews: ProductReview[]; sample: boolean } {
  const real = PRODUCT_REVIEWS.filter((r) => r.handle === handle);
  if (real.length > 0) return { reviews: real, sample: false };
  if (samplesAllowed()) return { reviews: sampleReviews(handle, photos), sample: true };
  return { reviews: [], sample: false };
}

export function ratingSummary(reviews: ProductReview[]): { average: number; count: number; counts: number[] } {
  const counts = [0, 0, 0, 0, 0];
  for (const r of reviews) counts[r.rating - 1] += 1;
  const count = reviews.length;
  const average = count ? reviews.reduce((sum, r) => sum + r.rating, 0) / count : 0;
  return { average: Math.round(average * 10) / 10, count, counts };
}
