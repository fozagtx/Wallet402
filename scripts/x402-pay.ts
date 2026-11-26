// Demo AI-agent payer. Pays a TalkTuapay invoice or product over x402 (v2, exact, Solana devnet).
//
//   AGENT_KEYPAIR=~/.config/solana/agent.json node --experimental-strip-types scripts/x402-pay.ts <url>
//
// <url> is an invoice's x402 URL (https://…/api/pay/<token>/x402) or a product's (https://…/api/p/<slug>/buy).
// The keypair is the agent's own devnet wallet, holding devnet USDC (faucet.circle.com). The app holds no key:
// the facilitator named in the 402 pays the fee and submits.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { ComputeBudgetProgram, Connection, Keypair, PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { createTransferCheckedInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";

const url = process.argv[2];
if (!url) throw new Error("Usage: scripts/x402-pay.ts <x402 url>");
const keyPath = (process.env.AGENT_KEYPAIR ?? "").replace(/^~/, homedir());
if (!keyPath) throw new Error("Set AGENT_KEYPAIR to a Solana keypair JSON file (the agent's own devnet wallet).");
const agent = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keyPath, "utf8"))));
const rpc = new Connection(process.env.NEXT_PUBLIC_RPC_URL ?? "https://api.devnet.solana.com", "confirmed");
const MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

const first = await fetch(url);
console.log(`1. GET ${url} → ${first.status}`);
if (first.status !== 402) {
  console.log(await first.text());
  process.exit(first.ok ? 0 : 1);
}
const header = first.headers.get("payment-required");
const required = header ? JSON.parse(Buffer.from(header, "base64").toString()) : await first.json();
const req = required.accepts[0];
console.log(`   Payment required: ${Number(req.amount) / 1e6} USDC to ${req.payTo} (${required.resource.description}), fee payer ${req.extra.feePayer}`);

const mint = new PublicKey(req.asset);
const owner = new PublicKey(req.payTo);
const decimals = 6;
const ixs = [
  ComputeBudgetProgram.setComputeUnitLimit({ units: 40_000 }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1 }),
  createTransferCheckedInstruction(getAssociatedTokenAddressSync(mint, agent.publicKey), mint, getAssociatedTokenAddressSync(mint, owner, true), agent.publicKey, BigInt(req.amount), decimals),
  new TransactionInstruction({ programId: MEMO, keys: [], data: Buffer.from(req.extra.memo ?? crypto.randomUUID().replace(/-/g, "")) }),
];
const { blockhash } = await rpc.getLatestBlockhash("confirmed");
const tx = new VersionedTransaction(new TransactionMessage({ payerKey: new PublicKey(req.extra.feePayer), recentBlockhash: blockhash, instructions: ixs }).compileToV0Message());
tx.sign([agent]); // partial: the facilitator adds the fee payer's signature

const payment = { x402Version: 2, resource: required.resource, accepted: req, payload: { transaction: Buffer.from(tx.serialize()).toString("base64") } };
const second = await fetch(url, { headers: { "PAYMENT-SIGNATURE": Buffer.from(JSON.stringify(payment)).toString("base64") } });
const resp = second.headers.get("payment-response");
console.log(`2. GET with PAYMENT-SIGNATURE → ${second.status}`);
if (resp) console.log("   PAYMENT-RESPONSE:", JSON.parse(Buffer.from(resp, "base64").toString()));
const body = await second.json();
console.log(JSON.stringify(body, null, 2).slice(0, 2000));
if (body.tx_ref) console.log(`   https://explorer.solana.com/tx/${body.tx_ref}?cluster=devnet`);
process.exit(second.ok ? 0 : 1);
