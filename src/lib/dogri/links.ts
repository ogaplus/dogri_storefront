import type { MenuItem, PublicCta, PublicLink } from "./types";

/** Store API handle format; anything else can never match a product, collection or page. */
export function isHandle(value: string): boolean {
  return value.length <= 80 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
}

/** Map a DOGRI link to this website's routes. */
export function linkHref(link: PublicLink | null | undefined): string | null {
  if (!link) return null;
  switch (link.type) {
    case "home":
      return "/";
    case "product":
      return `/products/${encodeURIComponent(link.handle)}`;
    case "collection":
      return `/collections/${encodeURIComponent(link.handle)}`;
    case "page":
      return `/pages/${encodeURIComponent(link.handle)}`;
    case "url":
      return link.url;
    default:
      return null; // a link type added later: render as plain text
  }
}

export function isExternalHref(href: string): boolean {
  return /^(https?:|mailto:)/i.test(href);
}

export interface Cta {
  label: string;
  href: string;
}

export function ctaOf(cta: PublicCta | null | undefined): Cta | null {
  const href = linkHref(cta?.link);
  return cta && href ? { label: cta.label, href } : null;
}

/** A link inside a menu column. `swatch` is a small colour dot (colour links of the "Shop by" menu). */
export interface NavLink {
  label: string;
  href: string | null;
  swatch?: string | null;
}

/** Photo tile beside the links of a desktop menu: a collection (or category) with its picture. */
export interface NavTile {
  title: string;
  href: string;
  imageUrl: string;
  imageAlt: string;
}

/** Header menu shaped for the desktop mega menu and the mobile drawer. */
export interface NavEntry {
  label: string;
  href: string | null;
  columns: { title: string | null; links: NavLink[] }[];
  /** Up to four collection photo tiles, set by the layout from the collections the menu links to. */
  tiles?: NavTile[];
  /** True for menus the website adds on top of the ones Studio controls. */
  added?: boolean;
}

/** Collection handle of a website href like "/collections/kurta-sets", else null. */
export function collectionHandleOf(href: string | null): string | null {
  const match = href?.match(/^\/collections\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Level 1 = top bar. Level 2 children with their own children become titled columns;
 * level 2 leaves are grouped into one column.
 */
export function toNavEntries(items: MenuItem[]): NavEntry[] {
  return items.map((item) => {
    const leaves = item.children.filter((child) => child.children.length === 0);
    const groups = item.children.filter((child) => child.children.length > 0);
    const columns: NavEntry["columns"] = [];
    if (leaves.length) {
      columns.push({
        title: groups.length ? item.label : null,
        links: leaves.map((leaf) => ({ label: leaf.label, href: linkHref(leaf.link) })),
      });
    }
    for (const group of groups) {
      columns.push({
        title: group.label,
        links: [
          ...(linkHref(group.link)
            ? [{ label: `All ${group.label}`, href: linkHref(group.link) }]
            : []),
          ...group.children.map((child) => ({
            label: child.label,
            href: linkHref(child.link),
          })),
        ],
      });
    }
    return { label: item.label, href: linkHref(item.link), columns };
  });
}

/** Footer columns: level 1 items with children become titled columns; level 1 leaves are grouped. */
export function toFooterColumns(
  items: MenuItem[],
  leafTitle = "Information"
): { title: string; links: { label: string; href: string | null }[] }[] {
  const leaves = items.filter((item) => item.children.length === 0);
  const groups = items.filter((item) => item.children.length > 0);
  return [
    ...groups.map((group) => ({
      title: group.label,
      links: group.children.map((child) => ({ label: child.label, href: linkHref(child.link) })),
    })),
    ...(leaves.length
      ? [
          {
            title: leafTitle,
            links: leaves.map((leaf) => ({ label: leaf.label, href: linkHref(leaf.link) })),
          },
        ]
      : []),
  ];
}
