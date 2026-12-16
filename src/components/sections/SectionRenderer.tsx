import { Fragment } from "react";
import { Editorial } from "@/components/home/Editorial";
import { HeroSlideshow } from "@/components/home/HeroSlideshow";
import { bannerSlide, heroSlides } from "@/components/home/hero-slides";
import { ImageText } from "@/components/home/ImageText";
import { Newsletter } from "@/components/home/Newsletter";
import { ProductRail } from "@/components/home/ProductRail";
import { ProductTabs, type ProductTab } from "@/components/home/ProductTabs";
import { PromoBanner } from "@/components/home/PromoBanner";
import { RichTextBlock } from "@/components/home/RichTextBlock";
import { VideoSection } from "@/components/home/VideoSection";
import { ROW_TONES, type WashTone } from "@/components/motion/tones";
import { ctaOf, type Cta } from "@/lib/dogri/links";
import type {
  FeaturedCollectionSection,
  FeaturedProductsSection,
  PublicBanner,
  PublicSection,
} from "@/lib/dogri/types";

type ProductRow = FeaturedCollectionSection | FeaturedProductsSection;

const isProductSection = (s: PublicSection): s is ProductRow =>
  s.type === "featured_collection" || s.type === "featured_products";

function rowViewAll(row: ProductRow): Cta | null {
  return row.type === "featured_collection"
    ? { label: row.ctaLabel || "View all", href: `/collections/${row.collection.handle}` }
    : ctaOf(row.cta);
}

function rowLabel(row: ProductRow): string {
  return row.heading || (row.type === "featured_collection" ? row.collection.title : "") || "Featured";
}

interface SectionRendererProps {
  sections: PublicSection[];
  /** Scheduled "home_hero" banners, shown as extra slides of the first hero. */
  heroBanners?: PublicBanner[];
  /** Scheduled "home_strip" banners, shown right after the first section. */
  stripBanners?: PublicBanner[];
  /** Whether the first hero may use the page's <h1> (false when the page renders its own). */
  heroIsPageHeading?: boolean;
}

/**
 * Render Storefront Studio sections in order. Unknown section types render nothing. Two or more
 * product sections in a row become one tabbed block, so the page never stacks identical rows.
 */
export function SectionRenderer({
  sections,
  heroBanners = [],
  stripBanners = [],
  heroIsPageHeading = true,
}: SectionRendererProps) {
  const firstHero = sections.findIndex((s) => s.type === "hero");

  // Walk the sections once, grouping runs of product rows (empty rows render nothing, so they
  // neither count nor break a run).
  type Item = { kind: "section"; index: number } | { kind: "tabs"; indexes: number[] };
  const items: Item[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length === 1) items.push({ kind: "section", index: run[0] });
    else if (run.length > 1) items.push({ kind: "tabs", indexes: run });
    run = [];
  };
  sections.forEach((section, index) => {
    if (isProductSection(section)) {
      if (section.products.length > 0) run.push(index);
      return;
    }
    flush();
    items.push({ kind: "section", index });
  });
  flush();

  // Product rows (and tabbed blocks) take turns at the page's background tone for the colour wash.
  let rowCount = 0;
  const rowTones = new Map<number, WashTone>();
  for (const item of items) {
    const first = item.kind === "tabs" ? item.indexes[0] : item.index;
    if (item.kind === "tabs" || isProductSection(sections[item.index])) {
      rowTones.set(first, ROW_TONES[rowCount++ % ROW_TONES.length]);
    }
  }

  const render = (index: number): React.ReactNode => {
    const section = sections[index];
    switch (section.type) {
      case "hero":
        return (
          <HeroSlideshow
            pageHeading={index === 0 && heroIsPageHeading}
            slides={[...heroSlides(section), ...(index === firstHero ? heroBanners.map(bannerSlide) : [])]}
          />
        );
      case "featured_collection":
      case "featured_products":
        return (
          <ProductRail
            title={rowLabel(section)}
            products={section.products}
            viewAll={rowViewAll(section)}
            tone={rowTones.get(index)}
          />
        );
      case "image_text":
        return (
          <ImageText
            eyebrow={section.eyebrow}
            heading={section.heading}
            bodyHtml={section.body.html}
            cta={ctaOf(section.cta)}
            image={section.image}
            imagePosition={section.imagePosition}
          />
        );
      case "editorial":
        return <Editorial section={section} />;
      case "rich_text":
        return <RichTextBlock heading={section.heading} bodyHtml={section.body.html} />;
      case "promo_banner":
        return <PromoBanner banner={section.banner} />;
      case "newsletter":
        return (
          <Newsletter
            heading={section.heading}
            body={section.body}
            buttonLabel={section.buttonLabel}
            placeholder={section.placeholder}
          />
        );
      case "video":
        return <VideoSection section={section} />;
      default:
        return null; // a section type added to the API later
    }
  };

  const strip =
    stripBanners.length > 0
      ? stripBanners.map((banner, i) => <PromoBanner key={`strip-${i}`} banner={banner} compact />)
      : null;

  return (
    <>
      {items.map((item, n) => {
        let node: React.ReactNode;
        if (item.kind === "tabs") {
          const tabs: ProductTab[] = item.indexes.map((index) => {
            const row = sections[index] as ProductRow;
            return { label: rowLabel(row), products: row.products, viewAll: rowViewAll(row) };
          });
          node = <ProductTabs tabs={tabs} tone={rowTones.get(item.indexes[0])} />;
        } else {
          node = render(item.index);
        }
        // Sections have no id: the array index is the documented key.
        const key = item.kind === "tabs" ? item.indexes[0] : item.index;
        return (
          <Fragment key={key}>
            {node}
            {n === 0 ? strip : null}
          </Fragment>
        );
      })}
    </>
  );
}
