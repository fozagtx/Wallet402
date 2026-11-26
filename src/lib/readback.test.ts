import { describe, expect, it } from "vitest";
import { productScript, spokenAmount } from "./readback";

describe("readback", () => {
  it("reads full amounts with the currency", () => {
    expect(spokenAmount(80_000)).toBe("800 US dollars");
    expect(spokenAmount(123_456)).toBe("1,234.56 US dollars");
  });
  it("reads title, format, sections and price", () => {
    expect(productScript({ title: "Landing page checklist", format: "checklist", price_cents: 2500, sections: 3, summary: null })).toBe(
      "Landing page checklist. A checklist with 3 sections. Price 25 US dollars, paid in USDC. Say confirm to list it, or tap edit to change anything.",
    );
  });
});
