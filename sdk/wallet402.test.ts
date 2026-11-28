import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import { checkTransferTx } from "../src/lib/solana/transfer";
import { buildX402Transfer, owsSolanaWallet, signWithOws } from "./wallet402.ts";

// A real OWS wallet in a throwaway vault: the agent's signature must be one the
// server's x402 pre-check accepts, from the agent's own address.

const vault = mkdtempSync(join(tmpdir(), "wallet402-ows-"));
afterAll(() => rmSync(vault, { recursive: true, force: true }));

const MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const payTo = Keypair.generate().publicKey.toBase58();
const feePayer = Keypair.generate().publicKey.toBase58();
const req = { scheme: "exact", network: "solana:devnet", amount: "5000000", asset: MINT, payTo, maxTimeoutSeconds: 60, extra: { feePayer, memo: "wallet402:test" } };
const BLOCKHASH = "4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM";

describe("agent wallet (Open Wallet Standard)", () => {
  it("creates a Solana wallet once and reuses it", () => {
    const a = owsSolanaWallet("test-agent", vault);
    const b = owsSolanaWallet("test-agent", vault);
    expect(() => new PublicKey(a.address)).not.toThrow();
    expect(b.address).toBe(a.address);
  });

  it("signs an x402 transfer the server accepts, as the agent", () => {
    const w = owsSolanaWallet("test-agent", vault);
    const owner = new PublicKey(w.address);
    const tx = signWithOws(buildX402Transfer(req, owner, BLOCKHASH), w.name, owner, vault);
    // The facilitator signs as fee payer later; the agent's slot is filled and valid.
    const slot = tx.message.staticAccountKeys.findIndex((k) => k.equals(owner));
    expect(slot).toBeGreaterThan(0);
    expect(tx.signatures[slot].some((b) => b !== 0)).toBe(true);
    const b64 = Buffer.from(tx.serialize()).toString("base64");
    expect(checkTransferTx(b64, { mint: MINT, payTo, amount: 5_000_000n }).payer).toBe(w.address);
  });

  it("keeps separate agents' wallets apart", () => {
    expect(owsSolanaWallet("other-agent", vault).address).not.toBe(owsSolanaWallet("test-agent", vault).address);
  });
});
