import { describe, expect, it } from "vitest";
import { MAX_CROP, photoFit } from "@/lib/photo-fit";

// Real product photo sizes from the live store (17 Dec 2026).
const ratio = (w: number, h: number) => w / h;
const BOX_3_4 = 3 / 4; // the product photo box on phones and on most desktops
const BOX_SHORT = 0.88; // desktop box on a short screen (height capped by the window)

describe("photoFit: product page main photo", () => {
  it("fills the box with a 3:4 photo, as before", () => {
    expect(photoFit(ratio(1800, 2400), BOX_3_4)).toBe("fill");
    expect(photoFit(ratio(1087, 1447), BOX_3_4)).toBe("fill");
  });

  it("fills with a slightly taller photo, trimming the bottom only", () => {
    expect(photoFit(ratio(1440, 1950), BOX_3_4)).toBe("fill-top");
  });

  it("shows tall photos whole, so the head is never cut", () => {
    expect(photoFit(ratio(936, 1600), BOX_3_4)).toBe("whole"); // 9:16
    expect(photoFit(ratio(1024, 1535), BOX_3_4)).toBe("whole"); // 2:3
  });

  it("fills a 4:5 photo, trimming only a sliver off the sides", () => {
    expect(photoFit(ratio(1920, 2400), BOX_3_4)).toBe("fill");
  });

  it("shows a 3:4 photo whole when a short screen makes the box much wider", () => {
    expect(photoFit(ratio(1800, 2400), BOX_SHORT)).toBe("whole");
  });

  it("trims at most MAX_CROP of the photo", () => {
    const box = 0.75;
    const justTaller = box * (1 - MAX_CROP);
    expect(photoFit(justTaller, box)).toBe("fill-top");
    expect(photoFit(justTaller - 0.01, box)).toBe("whole");
    const justWider = box / (1 - MAX_CROP);
    expect(photoFit(justWider, box)).toBe("fill");
    expect(photoFit(justWider + 0.01, box)).toBe("whole");
  });
});
