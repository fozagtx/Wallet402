import "server-only";
import { Connection, PublicKey } from "@solana/web3.js";
import { RPC_URL, USDC_MINT } from "@/lib/config";
import { receivedBy } from "./transfer";

let conn: Connection | null = null;
export const connection = () => (conn ??= new Connection(RPC_URL, "confirmed"));

export type OnChain =
  | { state: "ok"; amount: bigint; payer: string | null; blockTime: number | null }
  | { state: "not_found" }
  | { state: "failed"; reason: string };

/** Reads a confirmed transaction from devnet, retrying while it propagates. */
export async function readTransfer(signature: string, mint: string, owner: string, tries = 8): Promise<OnChain> {
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(signature)) return { state: "failed", reason: "That isn't a Solana transaction signature." };
  for (let i = 0; i < tries; i++) {
    const tx = await connection()
      .getParsedTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 })
      .catch(() => null);
    if (tx) {
      if (tx.meta?.err) return { state: "failed", reason: "The transaction failed on chain." };
      const r = receivedBy(tx as never, mint, owner);
      return { state: "ok", ...r, blockTime: tx.blockTime ?? null };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return { state: "not_found" };
}

/** An agent wallet's SOL and devnet USDC, for its detail page. Null when the RPC is unreachable. */
export async function walletBalances(address: string): Promise<{ sol: number; usdc_cents: number } | null> {
  try {
    const owner = new PublicKey(address);
    const [lamports, tokens] = await Promise.all([
      connection().getBalance(owner),
      connection().getParsedTokenAccountsByOwner(owner, { mint: new PublicKey(USDC_MINT) }),
    ]);
    const base = tokens.value.reduce((s, t) => s + BigInt(t.account.data.parsed.info.tokenAmount.amount as string), 0n);
    return { sol: lamports / 1e9, usdc_cents: Number(base / 10_000n) };
  } catch {
    return null;
  }
}
