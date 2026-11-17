/**
 * Short summary of the bot conversation, so the team (and WhatsApp) start with context.
 * Pure: used in the browser to build the handoff text.
 */

import type { ChatMessage } from "./types";

/** Marker between a customer's own words and the attached summary in a support message. */
export const SUMMARY_MARKER = "— Website chat summary —";

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/**
 * What the customer asked the bot, in their own words (newest last), plus the products the bot
 * showed. Capped so it fits in a support message next to what the customer types.
 */
export function buildHandoffSummary(
  messages: ChatMessage[],
  path: string | null,
  maxLength = 900
): string {
  const asked = messages
    .filter((m) => m.role === "user")
    .slice(-4)
    .map((m) => `- ${clip(m.text, 140)}`);

  const seen = new Map<string, string>();
  for (const message of messages) {
    for (const product of message.products ?? []) seen.set(product.handle, product.title);
  }
  const products = [...seen.entries()]
    .slice(-3)
    .map(([handle, title]) => `- ${clip(title, 70)} (/products/${handle})`);

  const lines: string[] = [];
  if (asked.length) lines.push("Customer asked the website bot:", ...asked);
  if (products.length) lines.push("Products shown:", ...products);
  if (path && path !== "/") lines.push(`Page: ${clip(path, 120)}`);

  const text = lines.join("\n");
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

/** The first message of a live chat: what the customer typed, then the summary. */
export function withSummary(typed: string, summary: string, limit: number): string {
  const own = typed.trim();
  if (!summary) return own;
  const tail = `\n\n${SUMMARY_MARKER}\n${summary}`;
  const room = limit - own.length;
  if (room < 40) return own;
  return `${own}${tail.length <= room ? tail : `${tail.slice(0, room - 1).trimEnd()}…`}`;
}

/** Splits a support message into what the customer typed and the attached summary, if any. */
export function splitSummary(body: string): { text: string; hasSummary: boolean } {
  const at = body.indexOf(`\n\n${SUMMARY_MARKER}`);
  return at < 0 ? { text: body, hasSummary: false } : { text: body.slice(0, at).trim(), hasSummary: true };
}

/** Pre-filled WhatsApp text: a greeting plus the customer's latest questions. */
export function buildWhatsAppText(messages: ChatMessage[], path: string | null): string {
  const questions = messages
    .filter((m) => m.role === "user")
    .slice(-2)
    .map((m) => clip(m.text, 120));
  const parts = ["Hi DOGRI team, I need some help."];
  if (questions.length) parts.push(`I asked on the website chat: ${questions.map((q) => `"${q}"`).join("; ")}.`);
  if (path && path.startsWith("/products/")) parts.push(`I'm looking at: ${path}`);
  return clip(parts.join(" "), 450);
}
