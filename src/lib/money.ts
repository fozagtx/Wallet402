// Money is integer cents on screen and in the database; USDC base units on chain.
// 1 USD cent = 10^4 USDC base units (USDC has 6 decimals).

export const CENT_TO_BASE = 10_000n;

export const centsToBase = (cents: number) => BigInt(Math.round(cents)) * CENT_TO_BASE;

/** Exact conversion back; null when the on-chain amount isn't a whole number of cents. */
export function baseToCents(base: bigint): number | null {
  return base % CENT_TO_BASE === 0n ? Number(base / CENT_TO_BASE) : null;
}

export const dollarsToCents = (d: number) => Math.round(d * 100);

export function fmtUsd(cents: number | null | undefined) {
  if (cents === null || cents === undefined) return "—";
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export const fmtUsdc = (cents: number) =>
  `${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC`;
