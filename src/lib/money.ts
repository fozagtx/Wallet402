// Money is integer cents on screen and in the database; USDC base units on chain.
// 1 cent = 10^4 USDC base units (USDC has 6 decimals).

export const CENT_TO_BASE = 10_000n;

export const centsToBase = (cents: number) => BigInt(Math.round(cents)) * CENT_TO_BASE;

/** Exact conversion back; null when the on-chain amount isn't a whole number of cents. */
export function baseToCents(base: bigint): number | null {
  return base % CENT_TO_BASE === 0n ? Number(base / CENT_TO_BASE) : null;
}

/**
 * Reads a dollar amount the way people and agents write it: 5, "5", "5.00", "$1,250.5".
 * Returns whole cents, or null when it isn't a positive amount with at most two decimals.
 */
export function parseUsd(v: unknown): number | null {
  if (typeof v === "number") {
    if (!Number.isFinite(v) || v <= 0) return null;
    const cents = Math.round(v * 100);
    return Math.abs(cents - v * 100) < 1e-6 ? cents : null;
  }
  if (typeof v !== "string") return null;
  const s = v.trim().replace(/^\$/, "").replace(/,/g, "");
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export const centsToUsd = (cents: number) => (cents / 100).toFixed(2);

export function fmtUsd(cents: number | null | undefined) {
  if (cents === null || cents === undefined) return "—";
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export const fmtUsdc = (cents: number) =>
  `${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC`;
