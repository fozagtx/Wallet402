// Wallet402 agent SDK: a wallet, a budget and a Visa card for one AI agent.
//
//   const agent = await Wallet402.onboard({ claimCode: "W4-7KQ4-M2XD", wallet: "travel-booker" });
//   const card = await agent.buyCard({ amount: "5.00", purpose: "Domain renewal" });
//   // card = { number, cvc, exp_month, exp_year, last4, order_id }
//
// The agent's keys never leave its machine:
// - its Solana wallet is an Open Wallet Standard (OWS) wallet, encrypted in the OWS vault
//   (~/.ows, or OWS_VAULT_PATH), and every payment is signed by OWS;
// - its card key (X25519) lives in ~/.wallet402/<wallet>.json (or WALLET402_CONFIG, mode 0600),
//   so only this agent can open the cards issued to it.
//
// Runs on Node 22+: node --experimental-strip-types. On an ephemeral runtime, point
// OWS_VAULT_PATH and WALLET402_CONFIG at persistent storage, or the agent loses its wallet.
import { createPublicKey, verify as verifySignature, createHmac, timingSafeEqual } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import ows from "@open-wallet-standard/core";
import * as squads from "@sqds/multisig";
import { ComputeBudgetProgram, Connection, PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { createTransferCheckedInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { generateSealKeys, open, type CardSecret, type Sealed } from "../src/lib/seal.ts";

const DEFAULT_URL = "https://getwallet402.vercel.app";
const DEFAULT_RPC = "https://api.devnet.solana.com";
const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const USDC_DECIMALS = 6;
// Devnet USDC (Circle) by default; set USDC_MINT for another network.
const USDC_MINT = process.env.USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

export type Card = CardSecret & { last4: string; order_id: string };

export type Order = {
  id: string;
  phase: string;
  status: string;
  amount_usd: string;
  purpose: string;
  expires_at: string | null;
  payment: { protocol: "x402"; url: string; amount_usdc: string; pay_to: string; network: string } | null;
  tx_ref: string | null;
  explorer: string | null;
  card: { last4: string; exp_month: string; exp_year: string; sealed: Sealed | null } | null;
  decision_note: string | null;
  error: string | null;
};

export type Budget = {
  agent: { id: string; name: string; status: string; wallet_address: string };
  limits: { per_order_usd: string; daily_usd: string; period_days?: number; lifetime_usd: string; approval_over_usd: string | null };
  spent: { last_24h_usd: string; lifetime_usd: string };
  remaining: { next_card_max_usd: string; last_24h_usd: string; lifetime_usd: string };
  wallet: { usdc: string; sol: number } | null;
  /** The on-chain allowance from the operator's Squads wallet, if one is set. */
  squads: { multisig: string; vault: string; spending_limit: string; limit_usd: string; period: string } | null;
};

/** What the agent stores about itself. Keep it private: it holds the API key and the card key. */
export type AgentConfig = {
  baseUrl: string;
  apiKey: string;
  agentId: string;
  name: string;
  wallet: string;
  walletAddress: string;
  vaultPath?: string;
  seal: { publicKey: string; privateKey: string };
  webhookSecret: string;
};

export class Wallet402Error extends Error {
  readonly code?: string;
  readonly status?: number;
  readonly order?: Order;
  constructor(message: string, code?: string, status?: number, order?: Order) {
    super(message);
    this.code = code;
    this.status = status;
    this.order = order;
  }
}

const configPathFor = (wallet: string) => process.env.WALLET402_CONFIG || join(homedir(), ".wallet402", `${wallet}.json`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── OWS wallet ────────────────────────────────────────────────────────────

/** The agent's OWS wallet, created on first use, and its Solana address. */
export function owsSolanaWallet(name: string, vaultPath?: string): { name: string; address: string } {
  let info;
  try {
    info = ows.getWallet(name, vaultPath);
  } catch {
    info = ows.createWallet(name, undefined, undefined, vaultPath);
  }
  const acct = info.accounts.find((a) => a.chainId.startsWith("solana"));
  if (!acct) throw new Wallet402Error(`The OWS wallet "${name}" has no Solana account.`, "no_solana_account");
  return { name: info.name, address: new PublicKey(acct.address).toBase58() };
}

const ED25519_SPKI = Buffer.from("302a300506032b6570032100", "hex");

function verifiesFor(owner: PublicKey, message: Uint8Array, sig: Uint8Array) {
  try {
    const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI, owner.toBuffer()]), format: "der", type: "spki" });
    return verifySignature(null, message, key, sig);
  } catch {
    return false;
  }
}

function decodeSignature(s: string): Uint8Array | null {
  const hex = s.startsWith("0x") ? s.slice(2) : s;
  if (/^[0-9a-f]{128}$/i.test(hex)) return Buffer.from(hex, "hex");
  try {
    const b = Buffer.from(s, "base64");
    if (b.length === 64) return b;
  } catch {
    /* not base64 */
  }
  return null;
}

/**
 * Signs `tx` with the agent's OWS wallet, as one of its signers (the x402 facilitator
 * is the fee payer and signs last). OWS returns a detached ed25519 signature; it is
 * checked against the message before it's attached, so a wrong signature never leaves.
 */
export function signWithOws(tx: VersionedTransaction, wallet: string, owner: PublicKey, vaultPath?: string) {
  const message = tx.message.serialize();
  const tries = [Buffer.from(tx.serialize()).toString("hex"), Buffer.from(message).toString("hex")];
  let last: unknown = null;
  for (const hex of tries) {
    try {
      const r = ows.signTransaction(wallet, "solana", hex, undefined, undefined, vaultPath);
      const sig = decodeSignature(r.signature);
      if (sig && verifiesFor(owner, message, sig)) {
        tx.addSignature(owner, sig);
        return tx;
      }
    } catch (e) {
      last = e;
    }
  }
  throw new Wallet402Error(`The OWS wallet couldn't sign this Solana transaction${last ? `: ${(last as Error).message}` : "."}`, "ows_sign_failed");
}

// ─── x402 ──────────────────────────────────────────────────────────────────

type Requirement = { scheme: string; network: string; amount: string; asset: string; payTo: string; maxTimeoutSeconds: number; extra: { feePayer: string; memo?: string } };

/** The x402 "exact" payment for Solana: one USDC TransferChecked, signed by the agent, paid for by the facilitator. */
export function buildX402Transfer(req: Requirement, owner: PublicKey, recentBlockhash: string) {
  const mint = new PublicKey(req.asset);
  const payTo = new PublicKey(req.payTo);
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 40_000 }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1 }),
    createTransferCheckedInstruction(getAssociatedTokenAddressSync(mint, owner), mint, getAssociatedTokenAddressSync(mint, payTo, true), owner, BigInt(req.amount), USDC_DECIMALS),
    new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from(req.extra.memo ?? crypto.randomUUID().replace(/-/g, "")) }),
  ];
  const msg = new TransactionMessage({ payerKey: new PublicKey(req.extra.feePayer), recentBlockhash, instructions: ixs }).compileToV0Message();
  return new VersionedTransaction(msg);
}

// ─── The agent ─────────────────────────────────────────────────────────────

export class Wallet402 {
  readonly config: AgentConfig;
  private readonly rpc: Connection;
  private constructor(config: AgentConfig, rpc: Connection) {
    this.config = config;
    this.rpc = rpc;
  }

  /**
   * First run: creates (or reuses) the agent's OWS Solana wallet and a card key, trades
   * the claim code from the dashboard for an API key, and saves the config.
   */
  static async onboard(opts: { claimCode: string; wallet?: string; baseUrl?: string; vaultPath?: string; webhookUrl?: string; configPath?: string; rpcUrl?: string }) {
    const walletName = opts.wallet ?? "wallet402-agent";
    const baseUrl = (opts.baseUrl ?? process.env.WALLET402_URL ?? DEFAULT_URL).replace(/\/$/, "");
    const vaultPath = opts.vaultPath ?? process.env.OWS_VAULT_PATH;
    const w = owsSolanaWallet(walletName, vaultPath);
    const seal = await generateSealKeys();
    const res = await fetch(`${baseUrl}/api/v1/agents/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claim_code: opts.claimCode, wallet_address: w.address, seal_public_key: seal.publicKey, ...(opts.webhookUrl ? { webhook_url: opts.webhookUrl } : {}) }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Wallet402Error(body.error ?? `Claim failed (${res.status})`, body.code, res.status);
    const config: AgentConfig = {
      baseUrl,
      apiKey: body.api_key,
      agentId: body.agent.id,
      name: body.agent.name,
      wallet: w.name,
      walletAddress: w.address,
      ...(vaultPath ? { vaultPath } : {}),
      seal,
      webhookSecret: body.webhook_secret,
    };
    const path = opts.configPath ?? configPathFor(walletName);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(config, null, 2), { mode: 0o600 });
    chmodSync(path, 0o600);
    return new Wallet402(config, new Connection(opts.rpcUrl ?? process.env.SOLANA_RPC_URL ?? DEFAULT_RPC, "confirmed"));
  }

  /** Later runs: loads the saved config. */
  static load(opts: { wallet?: string; configPath?: string; rpcUrl?: string } = {}) {
    const path = opts.configPath ?? configPathFor(opts.wallet ?? "wallet402-agent");
    if (!existsSync(path)) throw new Wallet402Error(`No Wallet402 config at ${path}. Run onboard with a claim code first.`, "not_onboarded");
    const config = JSON.parse(readFileSync(path, "utf8")) as AgentConfig;
    return new Wallet402(config, new Connection(opts.rpcUrl ?? process.env.SOLANA_RPC_URL ?? DEFAULT_RPC, "confirmed"));
  }

  get address() {
    return this.config.walletAddress;
  }

  private async api<T>(path: string, init: RequestInit = {}): Promise<{ status: number; body: T; headers: Headers }> {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${this.config.apiKey}`);
    if (init.body) headers.set("Content-Type", "application/json");
    const res = await fetch(path.startsWith("http") ? path : `${this.config.baseUrl}${path}`, { ...init, headers });
    const body = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
    if (!res.ok && res.status !== 402) throw new Wallet402Error(body.error ?? `Request failed (${res.status})`, body.code, res.status);
    return { status: res.status, body, headers: res.headers };
  }

  /** Limits, what's been spent, what's left, and the wallet's balance. */
  async budget() {
    return (await this.api<Budget>("/api/v1/me")).body;
  }

  /**
   * Pulls `amount` USDC from the operator's Squads vault into this agent's wallet, within the
   * on-chain spending limit. Solana enforces the limit: going over is refused on-chain, whatever
   * this SDK or the Wallet402 server does. The agent signs (OWS) and pays the small SOL fee.
   */
  async topup(amount: string | number) {
    const b = await this.budget();
    if (!b.squads) throw new Wallet402Error("This agent has no on-chain allowance. Its operator sets one on the agent's page.", "no_allowance");
    const usd = Number(amount);
    if (!(usd > 0)) throw new Wallet402Error("Pass an amount, e.g. 5.", "bad_amount");
    const me = new PublicKey(this.address);
    const mint = new PublicKey(USDC_MINT);
    const ix = squads.instructions.spendingLimitUse({
      multisigPda: new PublicKey(b.squads.multisig),
      member: me,
      spendingLimit: new PublicKey(b.squads.spending_limit),
      mint,
      vaultIndex: 0,
      amount: Math.round(usd * 10 ** USDC_DECIMALS),
      decimals: USDC_DECIMALS,
      destination: me,
    });
    const { blockhash, lastValidBlockHeight } = await this.rpc.getLatestBlockhash("confirmed");
    const tx = new VersionedTransaction(new TransactionMessage({ payerKey: me, recentBlockhash: blockhash, instructions: [ix] }).compileToV0Message());
    signWithOws(tx, this.config.wallet, me, this.config.vaultPath);
    let sig: string;
    try {
      sig = await this.rpc.sendRawTransaction(tx.serialize());
    } catch (e) {
      const logs = String((e as { logs?: string[] }).logs?.join(" ") ?? (e as Error).message);
      const why = logs.match(/Error Code: (\w+)/)?.[1];
      if (why === "SpendingLimitExceeded") throw new Wallet402Error(`That's over this agent's on-chain limit ($${b.squads.limit_usd} a ${b.squads.period}). Solana refused it.`, "over_onchain_limit");
      if (/insufficient (funds|lamports)|0x1\b/i.test(logs)) throw new Wallet402Error("The agent's wallet needs a little SOL for the fee, or the vault is short of USDC.", "insufficient");
      throw new Wallet402Error(`Solana refused the top-up${why ? ` (${why})` : ""}.`, "topup_failed");
    }
    await this.rpc.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
    return { signature: sig, explorer: `https://explorer.solana.com/tx/${sig}?cluster=devnet` };
  }

  /** Recent orders, newest first. */
  async orders() {
    return (await this.api<{ orders: Order[] }>("/api/v1/cards")).body.orders;
  }

  async order(id: string) {
    return (await this.api<{ order: Order }>(`/api/v1/cards/${id}`)).body.order;
  }

  /** Asks for a card. Refused (403) over a limit or while suspended; 202 if a human must approve. */
  async orderCard(opts: { amount: string | number; purpose?: string; idempotencyKey?: string }) {
    const r = await this.api<{ order: Order }>("/api/v1/cards", {
      method: "POST",
      headers: opts.idempotencyKey ? { "Idempotency-Key": opts.idempotencyKey } : undefined,
      body: JSON.stringify({ amount_usd: String(opts.amount), purpose: opts.purpose ?? "" }),
    });
    return r.body.order;
  }

  /** Pays an order over x402 from the agent's own wallet. */
  async pay(order: Order): Promise<Order> {
    if (!order.payment) throw new Wallet402Error(`This order is ${order.status}; there's nothing to pay.`, "not_payable", 409, order);
    const first = await this.api<{ accepts: Requirement[]; resource: unknown; error?: string }>(order.payment.url);
    if (first.status !== 402) return (first.body as unknown as { order: Order }).order;
    const header = first.headers.get("payment-required");
    const required = header ? JSON.parse(Buffer.from(header, "base64").toString("utf8")) : first.body;
    const req = required.accepts?.[0] as Requirement | undefined;
    if (!req || req.scheme !== "exact") throw new Wallet402Error("The server asked for a payment this SDK can't make.", "unsupported_payment");
    if (req.payTo !== order.payment.pay_to) throw new Wallet402Error("The payment requirement doesn't match the order.", "pay_to_mismatch");

    const owner = new PublicKey(this.config.walletAddress);
    const { blockhash } = await this.rpc.getLatestBlockhash("confirmed");
    const tx = signWithOws(buildX402Transfer(req, owner, blockhash), this.config.wallet, owner, this.config.vaultPath);
    const payment = { x402Version: 2, resource: required.resource, accepted: req, payload: { transaction: Buffer.from(tx.serialize()).toString("base64") } };
    const second = await this.api<{ order: Order; error?: string }>(order.payment.url, {
      method: "POST",
      headers: { "PAYMENT-SIGNATURE": Buffer.from(JSON.stringify(payment)).toString("base64") },
    });
    if (second.status === 402) {
      const why = (second.body as { error?: string }).error ?? "The payment was refused.";
      throw new Wallet402Error(/insufficient|balance|0x1\b/i.test(why) ? `${why} Top up the agent's wallet with devnet USDC (faucet.circle.com).` : why, "payment_refused", 402, order);
    }
    return second.body.order;
  }

  /**
   * Waits for an order to move on: pays it once approved, and returns it when the card
   * is ready. Throws if it's rejected, cancelled, expired or fails.
   */
  async waitForCard(order: Order, opts: { timeoutMs?: number; intervalMs?: number; onUpdate?: (o: Order) => void } = {}): Promise<Order> {
    const deadline = Date.now() + (opts.timeoutMs ?? 10 * 60_000);
    let o = order;
    let last = "";
    for (;;) {
      if (o.phase !== last) {
        last = o.phase;
        opts.onUpdate?.(o);
      }
      if (o.phase === "ready" || o.phase === "delivered") return o;
      if (["rejected", "cancelled", "expired", "failed"].includes(o.phase)) {
        throw new Wallet402Error(`The order was ${o.phase}${o.decision_note ? `: ${o.decision_note}` : o.error ? `: ${o.error}` : "."}`, o.phase, undefined, o);
      }
      if (o.phase === "awaiting_payment") {
        o = await this.pay(o);
        continue;
      }
      if (Date.now() > deadline) throw new Wallet402Error(`Still ${o.status} after waiting. Check the order later: ${o.id}`, "timeout", undefined, o);
      await sleep(opts.intervalMs ?? 2000);
      o = await this.order(o.id);
    }
  }

  /** Opens a ready card with the agent's card key, then tells Wallet402 to wipe its sealed copy. */
  async openCard(order: Order): Promise<Card> {
    if (!order.card?.sealed) throw new Wallet402Error("This card was already opened, or isn't ready.", "not_ready", undefined, order);
    const secret = await open<CardSecret>(this.config.seal, order.card.sealed, order.id);
    await this.api(`/api/v1/cards/${order.id}/ack`, { method: "POST" });
    return { ...secret, last4: order.card.last4, order_id: order.id };
  }

  /** One line: order a card, pay for it over x402, wait for any approval, and open it. */
  async buyCard(opts: { amount: string | number; purpose?: string; idempotencyKey?: string; onUpdate?: (o: Order) => void; timeoutMs?: number }): Promise<Card> {
    const order = await this.orderCard({ ...opts, idempotencyKey: opts.idempotencyKey ?? crypto.randomUUID() });
    const ready = await this.waitForCard(order, opts);
    return this.openCard(ready);
  }

  /** Checks a webhook from Wallet402: `Wallet402-Signature: t=…,v1=…` over "<t>.<raw body>". */
  verifyWebhook(signatureHeader: string | null, rawBody: string, toleranceS = 300) {
    const parts = Object.fromEntries((signatureHeader ?? "").split(",").map((p) => p.split("=", 2)));
    const t = Number(parts.t);
    if (!parts.v1 || !Number.isInteger(t) || Math.abs(Date.now() / 1000 - t) > toleranceS) return false;
    const want = createHmac("sha256", this.config.webhookSecret).update(`${t}.${rawBody}`).digest();
    const got = Buffer.from(parts.v1, "hex");
    return want.length === got.length && timingSafeEqual(want, got);
  }
}
