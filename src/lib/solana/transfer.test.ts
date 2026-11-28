import { describe, expect, it } from "vitest";
import { Keypair, PublicKey, TransactionMessage, VersionedTransaction, ComputeBudgetProgram } from "@solana/web3.js";
import { createTransferCheckedInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { checkTransferTx, receivedBy } from "./transfer";

const MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const mint = new PublicKey(MINT);
const payer = Keypair.generate();
const payTo = Keypair.generate().publicKey;
const feePayer = Keypair.generate().publicKey;

function tx(opts: { to?: PublicKey; amount?: bigint; mint?: PublicKey; transfers?: number }) {
  const src = getAssociatedTokenAddressSync(opts.mint ?? mint, payer.publicKey);
  const dst = getAssociatedTokenAddressSync(opts.mint ?? mint, opts.to ?? payTo);
  const ix = createTransferCheckedInstruction(src, opts.mint ?? mint, dst, payer.publicKey, opts.amount ?? 800_000_000n, 6);
  const msg = new TransactionMessage({
    payerKey: feePayer,
    recentBlockhash: "11111111111111111111111111111111",
    instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: 20_000 }), ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1 }), ...Array(opts.transfers ?? 1).fill(ix)],
  }).compileToV0Message();
  const t = new VersionedTransaction(msg);
  t.sign([payer]);
  return Buffer.from(t.serialize()).toString("base64");
}

const want = { mint: MINT, payTo: payTo.toBase58(), amount: 800_000_000n };

describe("checkTransferTx (x402 pre-send check)", () => {
  it("accepts one exact USDC transfer to the pay-to wallet", () => {
    expect(checkTransferTx(tx({}), want).payer).toBe(payer.publicKey.toBase58());
  });
  it("rejects a different amount", () => {
    expect(() => checkTransferTx(tx({ amount: 799_999_999n }), want)).toThrow(/the order is for/);
  });
  it("rejects a different destination", () => {
    expect(() => checkTransferTx(tx({ to: Keypair.generate().publicKey }), want)).toThrow(/pay-to wallet/);
  });
  it("rejects another token", () => {
    expect(() => checkTransferTx(tx({ mint: Keypair.generate().publicKey }), want)).toThrow(/isn't USDC/);
  });
  it("rejects two transfers", () => {
    expect(() => checkTransferTx(tx({ transfers: 2 }), want)).toThrow(/exactly one/);
  });
  it("rejects garbage", () => {
    expect(() => checkTransferTx("bm90IGEgdHg=", want)).toThrow(/decoded/);
  });
});

describe("receivedBy (confirmation)", () => {
  const bal = (accountIndex: number, owner: string, amount: string, m = MINT) => ({ accountIndex, mint: m, owner, uiTokenAmount: { amount } });
  it("sums what the owner received and names the payer", () => {
    const r = receivedBy(
      { meta: { err: null, preTokenBalances: [bal(1, "PAYER", "1000000000"), bal(2, "OWNER", "5")], postTokenBalances: [bal(1, "PAYER", "200000000"), bal(2, "OWNER", "800000005")] } },
      MINT,
      "OWNER",
    );
    expect(r).toEqual({ amount: 800_000_000n, payer: "PAYER" });
  });
  it("counts a newly created token account", () => {
    const r = receivedBy({ meta: { err: null, preTokenBalances: [bal(1, "PAYER", "900")], postTokenBalances: [bal(1, "PAYER", "0"), bal(2, "OWNER", "900")] } }, MINT, "OWNER");
    expect(r.amount).toBe(900n);
  });
  it("ignores other mints and failed transactions", () => {
    expect(receivedBy({ meta: { err: null, preTokenBalances: [], postTokenBalances: [bal(2, "OWNER", "900", "OTHER")] } }, MINT, "OWNER").amount).toBe(0n);
    expect(receivedBy({ meta: { err: { InstructionError: [0, "x"] }, preTokenBalances: [], postTokenBalances: [bal(2, "OWNER", "900")] } }, MINT, "OWNER").amount).toBe(0n);
  });
});
