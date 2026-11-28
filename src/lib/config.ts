// Every network, money and card constant in one place. Devnet only.

export const APP_NAME = "Wallet402";

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";
export const EXPLORER = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const EXPLORER_ADDRESS = (addr: string) => `https://explorer.solana.com/address/${addr}?cluster=devnet`;

// Circle's devnet USDC, enabled as a custom token in the Pollar dashboard.
export const USDC_MINT = process.env.NEXT_PUBLIC_USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
export const USDC_DECIMALS = 6;

// x402 network ids for Solana devnet (v2 is CAIP-2, v1 is the short name).
export const X402_NETWORK = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
export const X402_NETWORK_V1 = "solana-devnet";
// Public facilitator: it pays the fee, so the app holds no keypair.
export const X402_FACILITATOR = process.env.X402_FACILITATOR_URL || "https://www.x402.org/facilitator";

// ─── Card orders ───────────────────────────────────────────────────────────

/** Smallest and largest card an agent can order, in cents. */
export const MIN_ORDER_CENTS = 100;
export const MAX_ORDER_CENTS = 100_000;
/** How long an agent has to pay an order before it expires. */
export const PAY_WINDOW_S = 15 * 60;
/** A claim code is good for one day. */
export const CLAIM_TTL_S = 24 * 60 * 60;

// Pollar card limits. Each order becomes its own virtual card, limited to the order's
// value for its whole life. The SDK types `limit` as { amount: number; frequency: string }
// without units; dollars is the safe default (if the provider counts cents, a $5 card
// is capped at 5¢, never at $500). Override both once Pollar confirms them.
export const CARD_LIMIT_FREQUENCY = process.env.NEXT_PUBLIC_CARD_LIMIT_FREQUENCY || "allTime";
export const CARD_LIMIT_UNIT: "dollars" | "cents" = process.env.NEXT_PUBLIC_CARD_LIMIT_UNIT === "cents" ? "cents" : "dollars";
export const cardLimitAmount = (cents: number) => (CARD_LIMIT_UNIT === "cents" ? cents : cents / 100);
