import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CODES, headScripts, readSiteCodes, type SiteCode } from "@/lib/site-codes";

const code = (kind: SiteCode["kind"], value: string, name = ""): SiteCode => ({ kind, name, value });

const ALL: SiteCode[] = [
  ...DEFAULT_CODES,
  code("ga4", "G-ABCDEF1234"),
  code("google_ads", "AW-123456789"),
  code("meta_pixel", "123456789012345"),
  code("clarity", "abcdefghij"),
  code("tiktok", "C4ABCDEFGHIJKLMNOPQR"),
  code("pinterest", "2612345678901"),
  code("snapchat", "0a1b2c3d-1111-2222-3333-444455556666"),
  code("linkedin", "1234567"),
  code("hotjar", "3456789"),
];

describe("site codes", () => {
  it("today's codes give exactly the scripts the site had before", () => {
    expect(headScripts(DEFAULT_CODES)).toEqual([
      { key: "GTM-PRS6NKC7", src: "https://www.googletagmanager.com/gtm.js?id=GTM-PRS6NKC7" },
      {
        key: "google",
        code: "window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());",
      },
    ]);
  });

  it("falls back to today's codes when the Studio sends nothing", () => {
    for (const raw of [undefined, null, "x", {}]) expect(readSiteCodes(raw)).toEqual(DEFAULT_CODES);
  });

  it("respects an empty list: everything was turned off", () => {
    expect(readSiteCodes([])).toEqual([]);
    expect(headScripts([])).toEqual([]);
  });

  it("drops anything that is not a clean ID", () => {
    expect(
      readSiteCodes([
        code("gtm", `GTM-ABC');alert(1)//`),
        code("ga4", "G-ABCDEF1234\n';alert(1)"),
        code("hotjar", "1;alert(1)"),
        code("verification", "noindex", "robots"),
        code("verification", `"><script>`, "google-site-verification"),
        { kind: "custom", name: "", value: "<script>" },
        { kind: "constructor", name: "", value: "abc" },
        null,
        5,
      ])
    ).toEqual([]);
    expect(readSiteCodes(ALL)).toEqual(ALL);
  });

  it("every script is valid JavaScript and carries its ID", () => {
    const scripts = headScripts(ALL);
    for (const script of scripts) if (script.code) expect(() => new Function(script.code!), script.key).not.toThrow();
    const text = JSON.stringify(scripts);
    for (const { kind, value } of ALL) if (kind !== "verification") expect(text).toContain(value);
  });
});

describe("shopping events for codes added on their own", () => {
  const line = { handle: "pink-suit", title: "Pink Suit", size: "M", price: 3895, quantity: 1 };
  const gtag = vi.fn();
  const fbq = vi.fn();
  let layer: { event?: string }[];
  const open = (dogriTags?: { ga4: string[]; meta: string[] }) => {
    layer = [];
    vi.stubGlobal("window", { dataLayer: layer, gtag, fbq, dogriTags });
  };

  beforeEach(() => {
    vi.resetModules();
    gtag.mockClear();
    fbq.mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends nothing extra when only Tag Manager is used", async () => {
    open();
    const { trackAddToCart } = await import("@/lib/tracking");
    trackAddToCart(line);
    await vi.waitFor(() => expect(layer.some((entry) => entry.event === "add_to_cart")).toBe(true));
    expect(gtag).not.toHaveBeenCalled();
    expect(fbq).not.toHaveBeenCalled();
  });

  it("sends the event to the added IDs only", async () => {
    open({ ga4: ["G-ABCDEF1234"], meta: ["123456789012345"] });
    const { trackAddToCart } = await import("@/lib/tracking");
    trackAddToCart(line);
    await vi.waitFor(() => expect(fbq).toHaveBeenCalledTimes(1));
    expect(gtag).toHaveBeenCalledWith(
      "event",
      "add_to_cart",
      expect.objectContaining({ send_to: ["G-ABCDEF1234"], value: 3895, currency: "INR" })
    );
    expect(fbq.mock.calls[0].slice(0, 3)).toEqual(["trackSingle", "123456789012345", "AddToCart"]);
  });
});
