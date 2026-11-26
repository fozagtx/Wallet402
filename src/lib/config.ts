// Every network and money constant in one place. Devnet only.

export const APP_NAME = "TalkTuapay";

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";
export const EXPLORER = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;

// Circle's devnet USDC, enabled as a custom token in the Pollar dashboard.
export const USDC_MINT = process.env.NEXT_PUBLIC_USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
export const USDC_DECIMALS = 6;

// x402 network ids for Solana devnet (v2 is CAIP-2, v1 is the short name).
export const X402_NETWORK = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
export const X402_NETWORK_V1 = "solana-devnet";
// Public facilitator: it pays the fee, so the app holds no keypair.
export const X402_FACILITATOR = process.env.X402_FACILITATOR_URL || "https://www.x402.org/facilitator";

export const AGENT_MODEL = process.env.AGENT_MODEL || process.env.RATIO_AGENT_MODEL || "claude-sonnet-5.5";
