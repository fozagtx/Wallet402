"use client";

import { useState } from "react";
import { publicApi, ApiError } from "@/lib/client";
import { USDC_MINT } from "@/lib/config";
import { centsToBase } from "@/lib/money";
import { useAccount } from "@/lib/pollar/useAccount";

/**
 * Pays `cents` in devnet USDC to `wallet` from the payer's Pollar wallet, then asks
 * the server to confirm against the chain. Retries while the transaction propagates.
 */
export function usePay<T>(confirmUrl: string, extraBody: Record<string, unknown> = {}) {
  const account = useAccount();
  const [state, setState] = useState<"idle" | "paying" | "confirming" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [result, setResult] = useState<T | null>(null);

  async function confirm(sig: string) {
    setSignature(sig);
    setState("confirming");
    setError(null);
    for (let i = 0; i < 6; i++) {
      try {
        const r = await publicApi<T>(confirmUrl, { ...extraBody, signature: sig });
        setResult(r);
        setState("done");
        return r;
      } catch (e) {
        if (e instanceof ApiError && e.code === "pending") {
          await new Promise((r) => setTimeout(r, 2500));
          continue;
        }
        setError((e as Error).message);
        setState("error");
        return null;
      }
    }
    setError("The payment hasn't shown up on devnet yet. Wait a moment and confirm with the signature below.");
    setState("error");
    return null;
  }

  async function pay(wallet: string, cents: number) {
    setError(null);
    if (!account.isAuthenticated) return account.openLogin();
    setState("paying");
    try {
      const out = await account.sendPayment({ chain: "SOLANA", destination: wallet, amount: centsToBase(cents).toString(), mint: USDC_MINT });
      if (out.status === "success" || out.status === "pending") return confirm(out.hash);
      const msg = out.status === "error" ? out.message || out.details || out.code || "The payment failed." : "The payment needs another approval.";
      throw new Error(/TRUSTLINE|insufficient|balance/i.test(msg) ? `${msg} You need devnet USDC in your wallet (faucet.circle.com, Solana devnet).` : msg);
    } catch (e) {
      setError((e as Error).message);
      setState("error");
      return null;
    }
  }

  return { pay, confirm, state, error, signature, result, signedIn: account.isAuthenticated, address: account.address };
}
