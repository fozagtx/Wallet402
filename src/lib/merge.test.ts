import { describe, expect, it } from "vitest";
import { dueDate, fillEmpty, sourceItems, spokenTotal, termsToDays } from "./merge";

const scope = (o: Partial<Parameters<typeof sourceItems>[0]> = {}) => ({
  line_items: [], rate: null, hours: null, fixed_price: null, currency: null, due_terms: null, scope: null, ...o,
});

describe("merge", () => {
  it("reads the spoken total", () => {
    expect(spokenTotal({ work: "Landing page", quantity: null, unit_rate: null, total: 800 })).toBe(80_000);
    expect(spokenTotal({ work: "x", quantity: 10, unit_rate: 95, total: null })).toBe(95_000);
    expect(spokenTotal({ work: "x", quantity: null, unit_rate: null, total: null })).toBeNull();
  });

  it("takes line items from the source page and never invents a rate", () => {
    expect(sourceItems(scope({ rate: 100, hours: 8 }), "https://a.co/job", "Work")).toEqual([
      { description: "Work", quantity: 8, unit_rate_cents: 10_000, source_url: "https://a.co/job" },
    ]);
    expect(sourceItems(scope({ line_items: [{ description: "Design", quantity: 2, unit_rate: null }] }), null, "W")).toEqual([]);
    expect(sourceItems(scope({ hours: 8 }), null, "W")).toEqual([]);
  });

  it("works out the due date", () => {
    expect(dueDate({ due_date: null, due_in_days: 7 }, "2026-11-28")).toBe("2026-12-05");
    expect(dueDate({ due_date: "2026-12-31", due_in_days: 7 }, "2026-11-28")).toBe("2026-12-31");
    expect(dueDate({ due_date: null, due_in_days: null }, "2026-11-28", "Net 14")).toBe("2026-12-12");
    expect(dueDate({ due_date: null, due_in_days: null }, "2026-11-28", null)).toBeNull();
    expect(termsToDays("Payment due within 30 days")).toBe(30);
  });

  it("fills only empty fields", () => {
    const r = fillEmpty({ legal_name: "Acme", email: null as string | null }, { legal_name: "Acme Inc", email: "billing@acme.com" });
    expect(r.patch).toEqual({ email: "billing@acme.com" });
    expect(r.filled).toEqual(["email"]);
  });
});
