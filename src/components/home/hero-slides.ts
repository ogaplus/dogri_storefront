import { ctaOf, type Cta } from "@/lib/dogri/links";
import type { BannerFocus, HeroSection, PublicBanner, ResponsiveImage } from "@/lib/dogri/types";

/** One slide of the hero slideshow (a Studio hero section or a scheduled "home_hero" banner). */
export interface HeroSlide {
  eyebrow: string;
  heading: string;
  subheading: string;
  cta: Cta | null;
  image: ResponsiveImage;
  focus: BannerFocus | null;
  textTone: "light" | "dark";
  align: "left" | "center";
}

export function heroSlide(section: HeroSection): HeroSlide {
  return {
    eyebrow: section.eyebrow,
    heading: section.heading,
    subheading: section.subheading,
    cta: ctaOf(section.cta),
    image: section.image,
    focus: null,
    textTone: section.textTone,
    align: section.align,
  };
}

export function heroSlides(section: HeroSection): HeroSlide[] {
  const first = heroSlide(section);
  const photos = (section.slides ?? []).map(
    (photo): HeroSlide => ({
      ...first,
      eyebrow: "",
      heading: "",
      subheading: "",
      image: { desktop: photo, mobile: null },
    })
  );
  return [first, ...photos];
}

export function bannerSlide(banner: PublicBanner): HeroSlide {
  return {
    eyebrow: "",
    heading: banner.heading,
    subheading: banner.supportingText,
    cta: ctaOf(banner.cta),
    image: banner.image,
    focus: banner.focus ?? null,
    textTone: banner.textTone,
    align: "left",
  };
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const pos = (x: number, y: number) => `${clamp(x)}% ${clamp(y)}%`;

export function focusPositions(focus: BannerFocus | null): { desktop: string; mobile: string } {
  const d = focus?.desktop ?? null;
  const m = focus?.mobile ?? null;
  return {
    desktop: d ? pos(d.x, d.y) : "50% 30%",
    mobile: m ? pos(m.x, m.y) : d ? pos(d.x, 50) : "50% 35%",
  };
}
