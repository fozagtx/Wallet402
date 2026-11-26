import { describe, expect, it } from "vitest";
import { baseToCents, centsToBase } from "./money";

describe("money", () => {
  it("converts cents and USDC base units exactly", () => {
    expect(centsToBase(80_000)).toBe(800_000_000n); // $800 = 800 USDC
    expect(baseToCents(800_000_000n)).toBe(80_000);
    expect(baseToCents(800_000_001n)).toBeNull();
  });
});
