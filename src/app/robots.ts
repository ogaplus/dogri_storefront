import type { MetadataRoute } from "next";
import { absoluteUrl, isPrivatePreview } from "@/lib/site";

/** While the site is a private preview (SITE_PASSWORD set), ask every crawler to stay out. */
export default function robots(): MetadataRoute.Robots {
  if (isPrivatePreview()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/account", "/checkout", "/cart", "/wishlist", "/search"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
