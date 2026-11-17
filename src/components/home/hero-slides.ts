import { ctaOf, type Cta } from "@/lib/dogri/links";
import type { HeroSection, PublicBanner, ResponsiveImage } from "@/lib/dogri/types";

/** One slide of the hero slideshow (a Studio hero section or a scheduled "home_hero" banner). */
export interface HeroSlide {
  eyebrow: string;
  heading: string;
  subheading: string;
  cta: Cta | null;
  image: ResponsiveImage;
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
    textTone: section.textTone,
    align: section.align,
  };
}

export function bannerSlide(banner: PublicBanner): HeroSlide {
  return {
    eyebrow: "",
    heading: banner.heading,
    subheading: banner.supportingText,
    cta: ctaOf(banner.cta),
    image: banner.image,
    textTone: banner.textTone,
    align: "left",
  };
}
