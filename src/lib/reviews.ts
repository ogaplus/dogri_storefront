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
