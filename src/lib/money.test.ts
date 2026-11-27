import { describe, expect, it } from "vitest";
import { baseToCents, centsToBase, displayStatus, itemsTotal, totalsMismatch } from "./money";

describe("money", () => {
  it("converts cents and USDC base units exactly", () => {
    expect(centsToBase(80_000)).toBe(800_000_000n); // $800 = 800 USDC
    expect(baseToCents(800_000_000n)).toBe(80_000);
    expect(baseToCents(800_000_001n)).toBeNull();
  });

  it("derives overdue only for sent invoices past due", () => {
    const today = new Date("2026-11-28T12:00:00Z");
    expect(displayStatus("sent", "2026-11-27", today)).toBe("overdue");
    expect(displayStatus("sent", "2026-11-28", today)).toBe("sent");
    expect(displayStatus("paid", "2026-11-01", today)).toBe("paid");
    expect(displayStatus("cancelled", "2026-11-01", today)).toBe("cancelled");
    expect(displayStatus("sent", null, today)).toBe("sent");
  });

  it("flags any difference between spoken and source totals", () => {
    expect(totalsMismatch(80_000, 80_000)).toBe(false);
    expect(totalsMismatch(80_000, 79_999)).toBe(true);
    expect(totalsMismatch(null, 80_000)).toBe(false);
    expect(totalsMismatch(80_000, null)).toBe(false);
  });

  it("totals line items as quantity times rate", () => {
    expect(itemsTotal([{ description: "Design", quantity: 8, unit_rate_cents: 10_000 }, { description: "QA", quantity: 1.5, unit_rate_cents: 5_000 }])).toBe(87_500);
  });
});
