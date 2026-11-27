import { describe, expect, it } from "vitest";
import { invoiceScript, spokenAmount } from "./readback";

describe("readback", () => {
  it("reads full amounts with the currency", () => {
    expect(spokenAmount(80_000)).toBe("800 US dollars");
    expect(spokenAmount(123_456)).toBe("1,234.56 US dollars");
  });
  it("reads client, total, due date, work in that order", () => {
    const s = invoiceScript({ client: "Acme Inc", work: "Landing page", total_cents: 80_000, due_date: "2026-12-05", proof: "Acme launch site" });
    expect(s).toBe(
      "Invoice for Acme Inc. Landing page, 800 US dollars. Due Saturday, December 5, 2026. Delivered work: Acme launch site. Say confirm, or tap edit to change anything.",
    );
  });
});
