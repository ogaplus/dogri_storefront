import { BRAND } from "@/lib/constants";

/** BRAND.whatsapp as wa.me wants it: digits only, with the 91 country code. */
export function whatsappNumber(): string {
  const digits = BRAND.whatsapp.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

/** wa.me link that opens a chat with DOGRI with an optional ready message (footer, contact blocks). */
export function whatsappChatHref(text = `Hi ${BRAND.name}, I have a question`): string {
  return `https://wa.me/${whatsappNumber()}?text=${encodeURIComponent(text)}`;
}
