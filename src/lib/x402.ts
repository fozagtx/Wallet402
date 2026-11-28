import "server-only";
import { USDC_MINT, X402_FACILITATOR, X402_NETWORK } from "@/lib/config";
import { checkTransferTx } from "@/lib/solana/transfer";

// x402 v2, "exact" scheme on Solana devnet (github.com/coinbase/x402/specs).
// The facilitator co-signs as fee payer and submits, so this app holds no keypair.
// After settlement the order is checked on chain once more (src/lib/agents/orders.ts).

export type Requirement = {
  scheme: "exact";
  network: string;
  amount: string;
  asset: string;
  payTo: string;
  maxTimeoutSeconds: number;
  extra: { feePayer: string; memo?: string };
};

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64");
const unb64 = (s: string) => JSON.parse(Buffer.from(s, "base64").toString("utf8"));

let feePayer: { key: string; at: number } | null = null;
async function facilitatorFeePayer(): Promise<string> {
  if (feePayer && Date.now() - feePayer.at < 10 * 60_000) return feePayer.key;
  const res = await fetch(`${X402_FACILITATOR}/supported`, { signal: AbortSignal.timeout(10_000) });
  const body = (await res.json()) as { kinds?: { x402Version: number; scheme: string; network: string; extra?: { feePayer?: string } }[] };
  const kind = body.kinds?.find((k) => k.x402Version === 2 && k.scheme === "exact" && k.network === X402_NETWORK);
  if (!kind?.extra?.feePayer) throw new Error("The x402 facilitator doesn't support Solana devnet right now.");
  feePayer = { key: kind.extra.feePayer, at: Date.now() };
  return feePayer.key;
}

export async function requirement(payTo: string, amountBase: bigint, memo: string): Promise<Requirement> {
  return {
    scheme: "exact",
    network: X402_NETWORK,
    amount: amountBase.toString(),
    asset: USDC_MINT,
    payTo,
    maxTimeoutSeconds: 60,
    extra: { feePayer: await facilitatorFeePayer(), memo },
  };
}

export function paymentRequired(resource: { url: string; description: string; mimeType: string }, accepts: Requirement[], error?: string) {
  const body = { x402Version: 2, ...(error ? { error } : {}), resource, accepts };
  return Response.json(body, { status: 402, headers: { "PAYMENT-REQUIRED": b64(body) } });
}

/** The payment header an agent sent, if any (v2 name first, v1 name accepted). */
export const paymentHeader = (req: Request) => req.headers.get("payment-signature") ?? req.headers.get("x-payment");

// Reject the same signed transaction twice while it's still in flight.
const inFlight = new Map<string, number>();

export type Settled = { signature: string; payer: string | null };

/**
 * Checks the payload against our requirement, then verifies and settles through the
 * facilitator. With `payer`, the transfer must be signed by that wallet (an agent pays
 * from its own wallet, never another one).
 */
export async function settle(header: string, req: Requirement, opts: { payer?: string } = {}): Promise<Settled> {
  let payload: { x402Version?: number; accepted?: Partial<Requirement>; payload?: { transaction?: string } };
  try {
    payload = unb64(header);
  } catch {
    throw new X402Error("invalid_payload", "The payment header isn't base64 JSON.");
  }
  const tx = payload.payload?.transaction;
  if (!tx) throw new X402Error("invalid_payload", "The payment has no transaction.");
  const a = payload.accepted ?? {};
  if (a.amount !== req.amount || a.payTo !== req.payTo || a.asset !== req.asset || a.network !== req.network) {
    throw new X402Error("invalid_payment_requirements", "The payment doesn't match this order's price.");
  }
  // Our own pre-send check: exactly one USDC TransferChecked, to the payout ATA, for the exact amount.
  let signer: string | null;
  try {
    signer = checkTransferTx(tx, { mint: req.asset, payTo: req.payTo, amount: BigInt(req.amount) }).payer;
  } catch (e) {
    throw new X402Error("invalid_transaction_state", (e as Error).message);
  }
  if (opts.payer && signer !== opts.payer) {
    throw new X402Error("invalid_payer", `The payment must come from the agent's own wallet, ${opts.payer}.`);
  }

  const now = Date.now();
  for (const [k, t] of inFlight) if (now - t > 120_000) inFlight.delete(k);
  if (inFlight.has(tx)) throw new X402Error("duplicate_settlement", "This payment was already submitted.");
  inFlight.set(tx, now);

  const call = async (path: "verify" | "settle") => {
    const res = await fetch(`${X402_FACILITATOR}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ x402Version: 2, paymentPayload: payload, paymentRequirements: req }),
      signal: AbortSignal.timeout(45_000),
    });
    return (await res.json().catch(() => ({}))) as {
      isValid?: boolean;
      invalidReason?: string;
      success?: boolean;
      errorReason?: string;
      transaction?: string;
      payer?: string;
    };
  };
  const v = await call("verify");
  if (!v.isValid) {
    inFlight.delete(tx);
    throw new X402Error(v.invalidReason ?? "invalid_payload", `The facilitator rejected the payment: ${v.invalidReason ?? "unknown reason"}.`);
  }
  const s = await call("settle");
  if (!s.success || !s.transaction) {
    inFlight.delete(tx);
    throw new X402Error(s.errorReason ?? "unexpected_settle_error", `Settlement failed: ${s.errorReason ?? "unknown reason"}.`);
  }
  return { signature: s.transaction, payer: s.payer ?? v.payer ?? null };
}

export class X402Error extends Error {
  constructor(readonly reason: string, message: string) {
    super(message);
  }
}

export const paymentResponseHeader = (s: Settled) =>
  b64({ success: true, transaction: s.signature, network: X402_NETWORK, payer: s.payer });
