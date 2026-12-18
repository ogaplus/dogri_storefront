import { describe, expect, it } from "vitest";
import { pagePath } from "@/lib/page-path";

describe("page path", () => {
  it("treats /index as the homepage", () => {
    expect(pagePath("/index")).toBe("/");
    expect(pagePath("/")).toBe("/");
  });

  it("leaves every other page alone", () => {
    for (const path of ["/cart", "/collections/all", "/products/index", "/index/a", "/indexes"]) {
      expect(pagePath(path)).toBe(path);
    }
  });
});
