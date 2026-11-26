// Money is integer cents on screen and in the database; USDC base units on chain.
// 1 USD invoice cent = 10^4 USDC base units (USDC has 6 decimals).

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

export type InvoiceStatus = "draft" | "sent" | "paid" | "cancelled";
export type DisplayStatus = InvoiceStatus | "overdue";

/** Overdue is never stored: it's a sent invoice whose due date has passed. */
export function displayStatus(status: InvoiceStatus, dueDate: string | null, today = new Date()): DisplayStatus {
  if (status !== "sent" || !dueDate) return status;
  const todayIso = today.toISOString().slice(0, 10);
  return dueDate < todayIso ? "overdue" : "sent";
}

export type LineItem = { description: string; quantity: number; unit_rate_cents: number; source_url?: string | null };

export const lineAmount = (l: LineItem) => Math.round(l.quantity * l.unit_rate_cents);
export const itemsTotal = (items: LineItem[]) => items.reduce((s, l) => s + lineAmount(l), 0);

/**
 * The voice and the source disagree on the total: confirmation is blocked until
 * the freelancer picks one. Any difference counts, even one cent.
 */
export function totalsMismatch(spoken: number | null, source: number | null) {
  return spoken !== null && source !== null && spoken !== source;
}
