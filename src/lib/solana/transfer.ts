// Pure checks on Solana transactions, shared by the human (Pollar) and agent (x402) paths.
import { PublicKey, VersionedTransaction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";

type TokenBalance = { accountIndex: number; mint: string; owner?: string; uiTokenAmount: { amount: string } };
export type ParsedLike = {
  blockTime?: number | null;
  meta: { err: unknown; preTokenBalances?: TokenBalance[] | null; postTokenBalances?: TokenBalance[] | null } | null;
};

/**
 * How much of `mint` the `owner` received in this transaction, from the token
 * balance changes. This covers Transfer, TransferChecked and a created ATA alike.
 * `payer` is the owner whose balance of that mint went down.
 */
export function receivedBy(tx: ParsedLike, mint: string, owner: string): { amount: bigint; payer: string | null } {
  const meta = tx.meta;
  if (!meta || meta.err) return { amount: 0n, payer: null };
  const pre = new Map<number, TokenBalance>((meta.preTokenBalances ?? []).map((b) => [b.accountIndex, b]));
  const post = meta.postTokenBalances ?? [];
  const indexes = new Set<number>([...pre.keys(), ...post.map((b) => b.accountIndex)]);
  let amount = 0n;
  let payer: string | null = null;
  let biggestDrop = 0n;
  for (const i of indexes) {
    const a = pre.get(i);
    const b = post.find((p) => p.accountIndex === i);
    const m = b?.mint ?? a?.mint;
    if (m !== mint) continue;
    const who = b?.owner ?? a?.owner;
    const delta = BigInt(b?.uiTokenAmount.amount ?? "0") - BigInt(a?.uiTokenAmount.amount ?? "0");
    if (who === owner) amount += delta;
    else if (delta < 0n && -delta > biggestDrop) {
      biggestDrop = -delta;
      payer = who ?? null;
    }
  }
  return { amount, payer };
}

const TRANSFER_CHECKED = 12;

/**
 * Pre-send check for an x402 payload: the base64 transaction must hold exactly one
 * TransferChecked of `mint`, to the ATA of `payTo`, for exactly `amount` base units.
 * Throws with a plain reason otherwise.
 */
export function checkTransferTx(txBase64: string, want: { mint: string; payTo: string; amount: bigint }) {
  let tx: VersionedTransaction;
  try {
    tx = VersionedTransaction.deserialize(Buffer.from(txBase64, "base64"));
  } catch {
    throw new Error("The payment transaction can't be decoded.");
  }
  const keys = tx.message.staticAccountKeys;
  const mint = new PublicKey(want.mint);
  const owner = new PublicKey(want.payTo);
  const destinations = [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID].map((p) => getAssociatedTokenAddressSync(mint, owner, true, p).toBase58());
  const transfers = tx.message.compiledInstructions.filter((ix) => {
    const program = keys[ix.programIdIndex];
    return (program?.equals(TOKEN_PROGRAM_ID) || program?.equals(TOKEN_2022_PROGRAM_ID)) && ix.data[0] === TRANSFER_CHECKED;
  });
  if (transfers.length !== 1) throw new Error(`Expected exactly one token transfer, found ${transfers.length}.`);
  const ix = transfers[0];
  const acct = (n: number) => keys[ix.accountKeyIndexes[n]]?.toBase58();
  // TransferChecked accounts: [source, mint, destination, authority]
  if (acct(1) !== want.mint) throw new Error("The transfer isn't USDC.");
  if (!destinations.includes(acct(2) ?? "")) throw new Error("The transfer doesn't go to the invoice's payout wallet.");
  const data = Buffer.from(ix.data);
  const amount = data.readBigUInt64LE(1);
  if (amount !== want.amount) throw new Error(`The transfer is for ${amount} base units, the price is ${want.amount}.`);
  return { payer: acct(3) ?? null };
}
