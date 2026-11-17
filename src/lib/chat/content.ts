import "server-only";

import { getPage } from "@/lib/dogri/catalog";
import { isHandle } from "@/lib/dogri/links";
import type { PageDetail } from "@/lib/dogri/types";

/** Studio pages the bot may quote. Handles as published on the store. */
export const POLICY_PAGES = [
  { handle: "shipping-policy", label: "Shipping policy" },
  { handle: "returns-exchanges", label: "Returns & exchanges" },
  { handle: "faqs", label: "FAQs" },
  { handle: "privacy-policy", label: "Privacy policy" },
  { handle: "terms-and-conditions", label: "Terms & conditions" },
  { handle: "contact-us", label: "Contact us" },
  { handle: "about-us", label: "Our story" },
] as const;

export type PolicyHandle = (typeof POLICY_PAGES)[number]["handle"];

export function isPolicyHandle(value: string): value is PolicyHandle {
  return POLICY_PAGES.some((page) => page.handle === value);
}

export interface PolicySection {
  heading: string;
  text: string;
}

export interface PolicyDoc {
  handle: string;
  title: string;
  sections: PolicySection[];
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  rsquo: "'",
  lsquo: "'",
  ldquo: '"',
  rdquo: '"',
  hellip: "…",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const code = body[1]?.toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[body.toLowerCase()] ?? match;
  });
}

/** Studio's rich-text HTML as plain text: paragraphs on their own lines, list items as bullets. */
export function htmlToText(html: string): string {
  const text = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n• ")
    .replace(/<\/\s*(p|li|h[1-6]|ul|ol|blockquote)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(text)
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Splits a published page into headed sections of plain text. */
export function toPolicyDoc(page: PageDetail): PolicyDoc {
  const sections: PolicySection[] = [];
  for (const section of page.sections) {
    if (section.type !== "rich_text") continue;
    const parts = section.body.html.split(/(<h[2-4][^>]*>[\s\S]*?<\/h[2-4]>)/i);
    let heading = section.heading.trim() || page.title;
    let buffer = "";
    const flush = () => {
      const text = buffer
        .split("\n")
        .filter((line) => !/^last updated/i.test(line.trim()))
        .join("\n")
        .trim();
      if (text) sections.push({ heading, text });
      buffer = "";
    };
    for (const part of parts) {
      if (/^<h[2-4]/i.test(part)) {
        flush();
        heading = htmlToText(part) || heading;
      } else {
        buffer += `${htmlToText(part)}\n`;
      }
    }
    flush();
  }
  return { handle: page.handle, title: page.title, sections };
}

/** One published page as plain sections, or null when it is missing or the store is unreachable. */
export async function loadPolicy(handle: string): Promise<PolicyDoc | null> {
  if (!isHandle(handle)) return null;
  try {
    const page = await getPage(handle);
    return page ? toPolicyDoc(page) : null;
  } catch (error) {
    console.error(`[chat] page ${handle}:`, error instanceof Error ? error.message : error);
    return null;
  }
}

/** Cuts text at a sentence (or line) end so an excerpt never stops mid-word. */
export function clipText(text: string, max: number): string {
  if (text.length <= max) return text;
  const window = text.slice(0, max);
  const stops = [window.lastIndexOf(". "), window.lastIndexOf(".\n"), window.lastIndexOf("\n")];
  const cut = Math.max(...stops);
  if (cut > max * 0.45) return window.slice(0, cut + 1).trim();
  return `${window.slice(0, window.lastIndexOf(" ")).trim()}…`;
}

const WORD = /[\p{L}\p{N}]{3,}/gu;

function words(text: string): string[] {
  return text.toLowerCase().match(WORD) ?? [];
}

/**
 * The sections that answer a question. `hints` are lower-case heading fragments (checked in
 * order); without a hit, sections are ranked by how many of the question's words they share.
 */
export function pickSections(doc: PolicyDoc, hints: string[], query: string, max: number): PolicySection[] {
  // A page's intro repeats its title and says little; prefer the headed sections.
  const body = doc.sections.filter((s) => s.heading.trim().toLowerCase() !== doc.title.trim().toLowerCase());
  const pool = body.length > 0 ? body : doc.sections;
  const chosen: PolicySection[] = [];
  const add = (section: PolicySection | undefined) => {
    if (section && !chosen.includes(section) && chosen.length < max) chosen.push(section);
  };

  for (const hint of hints) {
    add(pool.find((s) => s.heading.toLowerCase().replace(/[\u2019\u2018]/g, "'").includes(hint)));
  }
  if (chosen.length > 0) return chosen;

  const q = new Set(words(query));
  const ranked = pool
    .map((section) => {
      let score = 0;
      for (const w of words(section.heading)) if (q.has(w)) score += 3;
      for (const w of words(section.text)) if (q.has(w)) score += 1;
      return { section, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  for (const entry of ranked) add(entry.section);
  if (chosen.length === 0) add(pool[0]);
  return chosen;
}

/** "Heading — text" paragraphs for a chat bubble. A page's intro (headed with its title) has no prefix. */
export function formatSections(sections: PolicySection[], pageTitle: string, maxEach = 360): string {
  return sections
    .map((s) => {
      const body = clipText(s.text, maxEach).replace(/\n(?!•)/g, " ");
      if (s.heading.trim().toLowerCase() === pageTitle.trim().toLowerCase()) return body;
      return body.startsWith("•") ? `${s.heading}\n${body}` : `${s.heading} — ${body}`;
    })
    .join("\n\n");
}

/** Whole page as text for the AI tool, capped. */
export function policyAsText(doc: PolicyDoc, max = 4000): string {
  const text = doc.sections.map((s) => `## ${s.heading}\n${s.text}`).join("\n\n");
  return clipText(`${doc.title}\n\n${text}`, max);
}
