import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { isValidGstin } from "@/lib/gstin-state";
import { forwardedIpHeaders } from "@/lib/dogri/client-ip";
import nextConfig from "../../next.config";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("GSTIN check at checkout", () => {
  it("accepts a real GSTIN and rejects a wrong check digit or a loose pattern", () => {
    expect(isValidGstin("27AAPFU0939F1ZV")).toBe(true);
    expect(isValidGstin(" 27aapfu0939f1zv ")).toBe(true);
    expect(isValidGstin("27AAPFU0939F1ZW")).toBe(false);
    expect(isValidGstin("08ABCD1234567Z1")).toBe(false);
    expect(isValidGstin("40AAPFU0939F1ZV")).toBe(false);
  });
});

describe("Shopper IP forwarding", () => {
  it("sends the shopper IP; adds the trusted pair only when the proxy secret is set", () => {
    expect(forwardedIpHeaders("unknown")).toEqual({});
    expect(forwardedIpHeaders("203.0.113.9")).toEqual({ "x-forwarded-for": "203.0.113.9" });
    vi.stubEnv("DOGRI_PROXY_SECRET", "s3cret");
    expect(forwardedIpHeaders("203.0.113.9")).toEqual({
      "x-forwarded-for": "203.0.113.9",
      "x-dogri-client-ip": "203.0.113.9",
      "x-dogri-proxy-secret": "s3cret",
    });
  });
});

describe("Security headers and image hosts", () => {
  it("every page sends anti-framing and hardening headers", async () => {
    const rules = await nextConfig.headers!();
    const headers = Object.fromEntries(rules[0].headers.map((h) => [h.key, h.value]));
    expect(rules[0].source).toBe("/:path*");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["Strict-Transport-Security"]).toContain("max-age=");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("image optimizer no longer accepts any *.r2.dev bucket", () => {
    const hosts = (nextConfig.images?.remotePatterns ?? []).map((p) => (p as { hostname: string }).hostname);
    expect(hosts).not.toContain("**.r2.dev");
    expect(hosts).toContain("pub-22252207a6104be18e1a206e2fe8e882.r2.dev");
  });
});

describe("Private preview password", () => {
  it("locks an IP out after 10 wrong tries", async () => {
    vi.stubEnv("SITE_PASSWORD", "right-one");
    const { proxy } = await import("@/proxy");
    const attempt = (password: string) => {
      const body = new URLSearchParams({ password, next: "/" });
      return proxy(
        new NextRequest("https://shop.test/__unlock", {
          method: "POST",
          body,
          headers: { "content-type": "application/x-www-form-urlencoded", "x-real-ip": "198.51.100.7" },
        })
      );
    };
    for (let i = 0; i < 10; i++) expect((await attempt("wrong")).status).toBe(401);
    expect((await attempt("wrong")).status).toBe(429);
    expect((await attempt("right-one")).status).toBe(429);
  });
});
