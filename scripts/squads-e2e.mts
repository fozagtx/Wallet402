// Devnet end-to-end check of the app's Squads code (src/lib/squads.ts) with real devnet USDC.
// A funded test key plays the operator (it signs where the operator's Phantom would); a real
// agent's OWS wallet pulls its allowance, exactly like `npm run agent -- topup`.
//
//   OWNER_KEY=path/to/owner.json AGENT_WALLET=amag npx tsx scripts/squads-e2e.mts
import { readFileSync } from "node:fs";
import * as squads from "@sqds/multisig";
import { createTransferCheckedInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Keypair, PublicKey, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { owsSolanaWallet, signWithOws } from "../sdk/wallet402.ts";
import { buildAddLimit, buildCreateWallet, connection, readLimit, signAndSend, vaultBalance } from "../src/lib/squads.ts";
import { USDC_MINT } from "../src/lib/config.ts";

const owner = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.OWNER_KEY!, "utf8"))));
const agentName = process.env.AGENT_WALLET ?? "amag";
const agent = new PublicKey(owsSolanaWallet(agentName).address);
const c = connection();
const mint = new PublicKey(USDC_MINT);
const log = console.log;

// What the operator's wallet does in the app: add its signature and hand the transaction back.
const ownerSigns = async (b64: string) => {
  const tx = VersionedTransaction.deserialize(Buffer.from(b64, "base64"));
  tx.sign([owner]);
  return Buffer.from(tx.serialize()).toString("base64");
};

// The agent's side, the same as Wallet402.topup(): one spendingLimitUse, signed by its OWS wallet.
async function agentPulls(multisigPda: PublicKey, spendingLimit: PublicKey, usd: number) {
  const ix = squads.instructions.spendingLimitUse({ multisigPda, member: agent, spendingLimit, mint, vaultIndex: 0, amount: Math.round(usd * 1e6), decimals: 6, destination: agent });
  const { blockhash, lastValidBlockHeight } = await c.getLatestBlockhash("confirmed");
  const tx = new VersionedTransaction(new TransactionMessage({ payerKey: agent, recentBlockhash: blockhash, instructions: [ix] }).compileToV0Message());
  signWithOws(tx, agentName, agent);
  const sig = await c.sendRawTransaction(tx.serialize());
  await c.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  return sig;
}

const usdc = async (w: PublicKey) => Number((await c.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, w, true)).catch(() => ({ value: { uiAmount: 0 } }))).value.uiAmount ?? 0);

log(`operator ${owner.publicKey.toBase58()}  agent ${agentName} ${agent.toBase58()} (${await usdc(agent)} USDC)`);

log("1. Operator creates its Squads wallet (buildCreateWallet)");
const w = await buildCreateWallet(owner.publicKey);
await signAndSend(w.tx, ownerSigns);
log(`   wallet ${w.multisigPda}  vault ${w.vault}`);

log("2. 5 USDC goes into the vault (from the agent's wallet, operator pays the fee)");
{
  const { blockhash, lastValidBlockHeight } = await c.getLatestBlockhash("confirmed");
  const ix = createTransferCheckedInstruction(getAssociatedTokenAddressSync(mint, agent), mint, getAssociatedTokenAddressSync(mint, new PublicKey(w.vault), true), agent, 5_000_000n, 6);
  const tx = new VersionedTransaction(new TransactionMessage({ payerKey: owner.publicKey, recentBlockhash: blockhash, instructions: [ix] }).compileToV0Message());
  signWithOws(tx, agentName, agent);
  tx.sign([owner]);
  const sig = await c.sendRawTransaction(tx.serialize());
  await c.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  log(`   vault holds $${(await vaultBalance(w.vault)) / 100}`);
}

log("3. Operator gives the agent $3 a week (buildAddLimit, also sends it 0.01 SOL for fees)");
const l = await buildAddLimit(owner.publicKey, new PublicKey(w.multisigPda), agent, 300, "week");
await signAndSend(l.tx, ownerSigns);
log(`   limit ${l.spendingLimit}  agent SOL ${(await c.getBalance(agent)) / 1e9}`);

log("4. Agent pulls $2 (within $3)");
const s1 = await agentPulls(new PublicKey(w.multisigPda), new PublicKey(l.spendingLimit), 2);
log(`   ✓ https://explorer.solana.com/tx/${s1}?cluster=devnet`);

log("5. Agent pulls $2 more ($4 this week, over $3)");
try {
  await agentPulls(new PublicKey(w.multisigPda), new PublicKey(l.spendingLimit), 2);
  log("   ✗ went through: it should NOT have");
} catch (e) {
  const why = String((e as { logs?: string[] }).logs?.join(" ") ?? (e as Error).message).match(/Error Code: (\w+)/)?.[1];
  log(`   ✓ refused by Solana (${why ?? (e as Error).message.slice(0, 80)})`);
}

const left = await readLimit(l.spendingLimit);
log(`\nreadLimit: $${(left?.remainingCents ?? 0) / 100} left of $${(left?.amountCents ?? 0) / 100} this week; vault $${(await vaultBalance(w.vault)) / 100}`);
