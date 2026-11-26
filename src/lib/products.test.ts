import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/agent/tasks", () => ({}));
vi.mock("@/lib/db/server", () => ({}));
vi.mock("@/lib/firecrawl", () => ({}));
vi.mock("@/lib/http", () => ({ Invalid: Error }));
const { keepCitedSections } = await import("./products");

describe("keepCitedSections", () => {
  it("drops sections that cite nothing that was scraped", () => {
    const r = keepCitedSections(
      [
        { heading: "A", body_md: "x", sources: ["https://me.dev/work/"] },
        { heading: "B", body_md: "y", sources: ["https://made-up.example"] },
        { heading: "C", body_md: "z", sources: [] },
      ],
      ["https://me.dev/work"],
    );
    expect(r.kept.map((s) => s.heading)).toEqual(["A"]);
    expect(r.dropped).toEqual(["B", "C"]);
  });
});
