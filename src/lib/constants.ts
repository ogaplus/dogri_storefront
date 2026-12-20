/**
 * Brand details. The Store API has no store-info endpoint yet, so these live in code until
 * DOGRI adds contact details and social links to Storefront Studio.
 */
/** Name of the flat fee added to cash on delivery orders (amount set in Studio). */
export const COD_FEE_LABEL = "COD handling fee";

const ADDRESS_LINES = [
  "F-50/51, Nandpuri, F-Colony",
  "Near Mangal Manch, Bais Godam",
  "Jaipur – 302006, Rajasthan, India",
] as const;

export const BRAND = {
  name: "DOGRI",
  tagline: "Ethnic wear from Jaipur",
  description:
    "DOGRI brings you kurta sets, anarkalis and co-ords from Jaipur — comfortable fabrics, easy silhouettes and prints for every day and every celebration.",
  logo: { src: "/brand/dogri-logo.png", white: "/brand/dogri-logo-white.png", width: 415, height: 240 },
  email: "info@dogrijaipur.com",
  phone: "+91 74809 55555",
  /**
   * DOGRI's WhatsApp Business number (the one the catalogue app sends from through MSG91), used by
   * every click-to-chat button. wa.me links are free: no API call, the chat opens in WhatsApp.
   */
  whatsapp: "+91 74809 55555",
  address: ADDRESS_LINES.join(", "),
  addressLines: ADDRESS_LINES,
  /** Add { href, label: "Instagram" | "Facebook" | "YouTube" } entries when DOGRI shares them. */
  socials: [{ href: "https://www.instagram.com/dogrijaipur/", label: "Instagram", name: "@dogrijaipur" }] as {
    href: string;
    label: string;
    name: string;
  }[],
  footerSocials: [{ href: "https://www.facebook.com/dogrijaipur/", label: "Facebook", name: "dogrijaipur" }],
} as const;

/**
 * Storefront Studio collection whose products get a "Ready to ship" tag on their cards. Studio's
 * badge list has no such badge, so the collection is the switch: add or remove products there.
 * When the collection doesn't exist, no card shows the tag.
 */
export const READY_TO_SHIP_COLLECTION = "ready-to-ship";

/**
 * Order value (INR) above which shipping is free: MUST match Storefront Studio → Settings →
 * Shipping → "Free shipping above (₹)", which is what checkout actually applies (the Store API
 * doesn't publish it). null hides the bag's free-shipping progress bar.
 */
export const FREE_SHIPPING_ABOVE: number | null = null;

/** Checkout UI only: no payment gateway is connected yet. */
export const PAYMENT_METHODS = [
  { id: "upi" as const, name: "UPI", description: "GPay, PhonePe, Paytm & more" },
  { id: "card" as const, name: "Credit / Debit Card", description: "Visa, Mastercard, RuPay, Amex" },
  { id: "netbanking" as const, name: "Net Banking", description: "All major Indian banks" },
  { id: "cod" as const, name: "Cash on Delivery", description: "Pay when your order arrives" },
] as const;
