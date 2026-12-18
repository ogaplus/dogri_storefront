import type { NextConfig } from "next";

type RemotePattern = NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number];

const DEFAULT_MEDIA_HOST = "pub-22252207a6104be18e1a206e2fe8e882.r2.dev";

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
];

/** Image hosts the DOGRI Store API returns: product photos and Store media. */
function dogriImageHosts(): RemotePattern[] {
  const mediaHosts = (process.env.DOGRI_MEDIA_HOST ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
  const patterns: RemotePattern[] = [...new Set([DEFAULT_MEDIA_HOST, ...mediaHosts])].map(
    (hostname) => ({ protocol: "https", hostname })
  );
  const api = process.env.DOGRI_API_BASE_URL;
  if (api) {
    // Product photos: https://<ref>.supabase.co/functions/v1/store-images/…
    patterns.push({
      protocol: "https",
      hostname: new URL(api).hostname,
      pathname: "/functions/v1/store-images/**",
    });
  }
  return patterns;
}

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async redirects() {
    return [
      { source: "/collections", destination: "/collections/all", permanent: true },
      { source: "/products", destination: "/collections/all", permanent: true },
      { source: "/shop", destination: "/collections/all", permanent: true },
      { source: "/collections/:collection/products/:product", destination: "/products/:product", permanent: true },
      { source: "/contact", destination: "/pages/contact-us", permanent: true },
      { source: "/privacy", destination: "/pages/privacy-policy", permanent: true },
      { source: "/terms", destination: "/pages/terms-conditions", permanent: true },
      { source: "/about", destination: "/", permanent: false },
      { source: "/pages", destination: "/", permanent: false },
    ];
  },
  images: {
    remotePatterns: dogriImageHosts(),
    qualities: [75, 85],
    minimumCacheTTL: 2678400,
    deviceSizes: [640, 828, 1080, 1440, 1920, 2560],
    imageSizes: [64, 128, 256, 384],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
