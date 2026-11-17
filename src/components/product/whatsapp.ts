import { useSyncExternalStore } from "react";
import { BRAND } from "@/lib/constants";

const subscribe = () => () => {};

/** The site's origin in the browser; "" on the server and during hydration (so the HTML matches). */
function useOrigin(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => ""
  );
}

/** BRAND.phone as wa.me wants it: digits only, with the 91 country code. */
function whatsappNumber(): string {
  const digits = BRAND.phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

/**
 * wa.me link that opens a chat with DOGRI with a ready message naming the product and its page.
 * Server HTML carries the page path; once mounted the message carries the full address.
 */
export function useWhatsappHelpHref(title: string, handle: string): string {
  const origin = useOrigin();
  const message = `Hi ${BRAND.name}, I have a question about ${title} (${origin}/products/${handle})`;
  return `https://wa.me/${whatsappNumber()}?text=${encodeURIComponent(message)}`;
}
