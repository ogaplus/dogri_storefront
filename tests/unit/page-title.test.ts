import { describe, expect, it } from "vitest";
import { pageTitle } from "@/lib/site";

describe("Page title", () => {
  it("drops the shop name the layout adds again", () => {
    expect(pageTitle("PINK SUIT SET | DOGRI")).toBe("PINK SUIT SET");
    expect(pageTitle("PINK SUIT SET | DOGRI | Dogri ")).toBe("PINK SUIT SET");
  });

  it("leaves every other title alone", () => {
    for (const title of ["Pink Suit Set", "DOGRI Festive Edit", "Suits by DOGRI", "| DOGRI"]) expect(pageTitle(title)).toBe(title);
  });
});
