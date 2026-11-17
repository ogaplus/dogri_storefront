import type { MetadataRoute } from "next";

/** While the site is a private preview (SITE_PASSWORD set), ask every crawler to stay out. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.SITE_PASSWORD) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/account", "/checkout", "/cart"] } };
}
