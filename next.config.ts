import type { NextConfig } from "next";

type RemotePattern = NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number];

/** Image hosts the DOGRI Store API returns: product photos and Store media. */
function dogriImageHosts(): RemotePattern[] {
  const patterns: RemotePattern[] = [
    // Store media CDN (Cloudflare R2 public bucket).
    { protocol: "https", hostname: "**.r2.dev" },
  ];
  const api = process.env.DOGRI_API_BASE_URL;
  if (api) {
    // Product photos: https://<ref>.supabase.co/functions/v1/store-images/…
    patterns.push({
      protocol: "https",
      hostname: new URL(api).hostname,
      pathname: "/functions/v1/store-images/**",
    });
  }
  const media = process.env.DOGRI_MEDIA_HOST?.trim();
  if (media) patterns.push({ protocol: "https", hostname: media });
  return patterns;
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: dogriImageHosts(),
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
