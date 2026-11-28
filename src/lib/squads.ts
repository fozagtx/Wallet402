"use client";

// On-chain spending limits with Squads v4 (an audited Solana program; we deploy nothing).
// The operator owns a Squads wallet (one member, threshold 1, the operator as config authority).
// Its vault holds the agents' money. Each agent gets a SpendingLimit there: up to N USDC per
// day/week/month, only to the agent's own wallet. Solana enforces it, not our server.
//
// These helpers build the transactions; the operator's own Solana wallet signs them through Pollar.
import * as multisig from "@sqds/multisig";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { Connection, Keypair, PublicKey, SystemProgram, TransactionMessage, VersionedTransaction, type TransactionInstruction } from "@solana/web3.js";
import { RPC_URL, USDC_MINT } from "@/lib/config";

export type Period = "day" | "week" | "month";
const PERIOD = { day: multisig.types.Period.Day, week: multisig.types.Period.Week, month: multisig.types.Period.Month } as const;
const DECIMALS = 6;
const GAS_LAMPORTS = 10_000_000; // 0.01 SOL so the agent can pay the fee when it pulls its allowance

export const connection = () => new Connection(RPC_URL, "confirmed");
const mint = () => new PublicKey(USDC_MINT);
const cents = (c: number) => BigInt(Math.round(c)) * 10_000n; // USDC base units

async function compile(c: Connection, payer: PublicKey, ixs: TransactionInstruction[]) {
  const { blockhash } = await c.getLatestBlockhash("confirmed");
  return new VersionedTransaction(new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message());
}

const toB64 = (tx: VersionedTransaction) => Buffer.from(tx.serialize()).toString("base64");

/** Signs with the operator's wallet (through Pollar), sends, and waits for Solana to confirm. */
export async function signAndSend(tx: VersionedTransaction, sign: (b64: string) => Promise<string>) {
  const c = connection();
  const signed = await sign(toB64(tx));
  const sig = await c.sendRawTransaction(Buffer.from(signed, "base64"), { skipPreflight: false });
  const bh = await c.getLatestBlockhash("confirmed");
  await c.confirmTransaction({ signature: sig, ...bh }, "confirmed");
  return sig;
}

/** A new Squads wallet owned by `owner`. The create key signs here; the owner signs in their wallet. */
export async function buildCreateWallet(owner: PublicKey) {
  const c = connection();
  const createKey = Keypair.generate();
  const [multisigPda] = multisig.getMultisigPda({ createKey: createKey.publicKey });
  const [vault] = multisig.getVaultPda({ multisigPda, index: 0 });
  const [programConfigPda] = multisig.getProgramConfigPda({});
  const programConfig = await multisig.accounts.ProgramConfig.fromAccountAddress(c, programConfigPda);
  const ix = multisig.instructions.multisigCreateV2({
    treasury: programConfig.treasury,
    createKey: createKey.publicKey,
    creator: owner,
    multisigPda,
    configAuthority: owner,
    threshold: 1,
    members: [{ key: owner, permissions: multisig.types.Permissions.all() }],
    timeLock: 0,
    rentCollector: null,
  });
  // The vault's USDC account, opened up front so it can receive money straight away.
  const vaultAta = createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(mint(), vault, true), vault, mint());
  const tx = await compile(c, owner, [ix, vaultAta]);
  tx.sign([createKey]);
  return { tx, multisigPda: multisigPda.toBase58(), vault: vault.toBase58() };
}

/** Moves USDC from the owner's wallet into the Squads vault. */
export async function buildFundVault(owner: PublicKey, vault: PublicKey, amountCents: number) {
  const c = connection();
  const m = mint();
  const to = getAssociatedTokenAddressSync(m, vault, true);
  return compile(c, owner, [
    createAssociatedTokenAccountIdempotentInstruction(owner, to, vault, m),
    createTransferCheckedInstruction(getAssociatedTokenAddressSync(m, owner), m, to, owner, cents(amountCents), DECIMALS),
  ]);
}

/**
 * The agent's on-chain allowance: up to `amountCents` per `period`, only into the agent's own
 * wallet. The same transaction opens the agent's USDC account and gives it 0.01 SOL for fees.
 */
export async function buildAddLimit(owner: PublicKey, multisigPda: PublicKey, agentWallet: PublicKey, amountCents: number, period: Period) {
  const c = connection();
  const m = mint();
  const createKey = Keypair.generate().publicKey;
  const [spendingLimit] = multisig.getSpendingLimitPda({ multisigPda, createKey });
  const tx = await compile(c, owner, [
    multisig.instructions.multisigAddSpendingLimit({
      multisigPda,
      configAuthority: owner,
      spendingLimit,
      rentPayer: owner,
      createKey,
      vaultIndex: 0,
      mint: m,
      amount: cents(amountCents),
      period: PERIOD[period],
      members: [agentWallet],
      destinations: [agentWallet],
    }),
    createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(m, agentWallet), agentWallet, m),
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: agentWallet, lamports: GAS_LAMPORTS }),
  ]);
  return { tx, spendingLimit: spendingLimit.toBase58() };
}

export async function buildRemoveLimit(owner: PublicKey, multisigPda: PublicKey, spendingLimit: PublicKey) {
  const c = connection();
  return compile(c, owner, [multisig.instructions.multisigRemoveSpendingLimit({ multisigPda, configAuthority: owner, spendingLimit, rentCollector: owner })]);
}

/** What Solana says is left on an agent's limit this period. Null if the account isn't there. */
export async function readLimit(spendingLimit: string) {
  try {
    const a = await multisig.accounts.SpendingLimit.fromAccountAddress(connection(), new PublicKey(spendingLimit));
    const n = (v: unknown) => Number(v?.toString() ?? 0);
    return { amountCents: n(a.amount) / 10_000, remainingCents: n(a.remainingAmount) / 10_000, lastReset: n(a.lastReset) };
  } catch {
    return null;
  }
}

/** USDC in the vault, in cents. */
export async function vaultBalance(vault: string) {
  try {
    const r = await connection().getTokenAccountBalance(getAssociatedTokenAddressSync(mint(), new PublicKey(vault), true));
    return Math.round(Number(r.value.uiAmount ?? 0) * 100);
  } catch {
    return 0;
  }
}
