import { describe, expect, it } from "vitest";
import { baseToCents, centsToBase, centsToUsd, parseUsd } from "./money";

describe("money", () => {
  it("converts cents and USDC base units exactly", () => {
    expect(centsToBase(500)).toBe(5_000_000n); // $5 = 5 USDC
    expect(baseToCents(5_000_000n)).toBe(500);
    expect(baseToCents(5_000_001n)).toBeNull();
  });

  it("reads the dollar amounts agents send", () => {
    expect(parseUsd(5)).toBe(500);
    expect(parseUsd("5")).toBe(500);
    expect(parseUsd("5.5")).toBe(550);
    expect(parseUsd("$1,250.05")).toBe(125_005);
    expect(parseUsd(0.1 + 0.2)).toBe(30); // float noise, still whole cents
  });

  it("refuses amounts that aren't whole, positive cents", () => {
    for (const bad of [0, -5, "0", "5.001", 5.001, "abc", "", null, undefined, NaN, Infinity, "1e3", {}]) {
      expect(parseUsd(bad)).toBeNull();
    }
  });

  it("formats cents as a plain decimal", () => {
    expect(centsToUsd(500)).toBe("5.00");
    expect(centsToUsd(125_005)).toBe("1250.05");
  });
});
