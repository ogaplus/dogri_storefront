/**
 * Site URL and SEO text helpers. Server-side only values (SITE_URL is not NEXT_PUBLIC_), so use
 * these from server components, metadata, sitemap and robots.
 */

/** The public site origin without a trailing slash. SITE_URL wins; Vercel's production host next. */
export function siteUrl(): string {
  const explicit = process.env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** While SITE_PASSWORD is set the site is a private preview: nothing may be indexed. */
export function isPrivatePreview(): boolean {
  return Boolean(process.env.SITE_PASSWORD);
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " " };

/** Rich-text HTML to one line of plain text. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cuts text to a search-snippet length (about 155 characters) at a word boundary. */
export function clip(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

/**
 * Open Graph fields every page shares. A page's `openGraph` replaces the layout's whole object
 * (Next.js doesn't merge it), so each page spreads this in.
 */
export const OG_BASE = { siteName: "DOGRI", locale: "en_IN", type: "website" } as const;

export function pageTitle(title: string): string {
  return title.replace(/(\s*\|\s*DOGRI)+\s*$/i, "").trim() || title;
}
