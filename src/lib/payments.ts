import "server-only";
import { USDC_MINT } from "@/lib/config";
import { broadcast, db, must, randomToken } from "@/lib/db/server";
import { Invalid } from "@/lib/http";
import { centsToBase } from "@/lib/money";
import { readTransfer } from "@/lib/solana/server";

export type Provider = "pollar" | "x402";

type InvoiceForPay = {
  id: string;
  number: string;
  status: string;
  total_cents: number;
  sent_at: string | null;
  tx_ref: string | null;
  profiles: { payout_wallet: string | null; realtime_key: string };
};

export async function invoiceByToken(token: string): Promise<InvoiceForPay> {
  const res = await db()
    .from("invoices")
    .select("id, number, status, total_cents, sent_at, tx_ref, profiles!inner(payout_wallet, realtime_key)")
    .eq("pay_token", token)
    .in("status", ["sent", "paid"])
    .maybeSingle();
  return must(res as never, "Invoice");
}

const SKEW_S = 120; // tolerate clock skew between our server and the chain

/**
 * The only code path that marks an invoice paid. It reads the transaction from
 * devnet, checks the USDC reached the payout wallet after the link was created,
 * records the payment once (the signature is unique), and flips sent → paid only
 * when the amount equals the total. A short payment is recorded as a mismatch
 * and the invoice stays sent.
 */
export async function confirmInvoicePayment(token: string, signature: string, provider: Provider) {
  const inv = await invoiceByToken(token);
  const wallet = inv.profiles.payout_wallet;
  if (!wallet) throw new Invalid("The freelancer has no payout wallet.");

  if (inv.status === "paid") {
    return { state: "paid" as const, duplicate: inv.tx_ref === signature, tx_ref: inv.tx_ref };
  }

  const chain = await readTransfer(signature, USDC_MINT, wallet);
  if (chain.state === "not_found") throw new Invalid("The transaction isn't on devnet yet. Try again in a few seconds.", "pending", 409);
  if (chain.state === "failed") throw new Invalid(chain.reason, "tx_failed");
  if (chain.amount <= 0n) throw new Invalid("That transaction sent no USDC to this invoice's payout wallet.", "wrong_destination");
  if (inv.sent_at && chain.blockTime && chain.blockTime < Date.parse(inv.sent_at) / 1000 - SKEW_S) {
    throw new Invalid("That transaction is older than this invoice's payment link.", "stale_tx");
  }

  const expected = centsToBase(inv.total_cents);
  const ok = chain.amount === expected;
  const ins = await db().from("payments").insert({
    invoice_id: inv.id,
    provider,
    provider_ref: signature,
    amount_base: chain.amount.toString(),
    payer: chain.payer,
    state: ok ? "confirmed" : "mismatch",
  });
  if (ins.error) {
    // 23505: this signature was already recorded. Ignore the second confirmation.
    if (ins.error.code === "23505") return { state: inv.status as "sent", duplicate: true, tx_ref: inv.tx_ref };
    throw new Error(ins.error.message);
  }

  if (!ok) {
    await broadcast(inv.profiles.realtime_key, "invoice", { id: inv.id, status: "sent", mismatch: true });
    return { state: "mismatch" as const, received: chain.amount.toString(), expected: expected.toString(), tx_ref: signature };
  }

  const paid = await db().rpc("mark_invoice_paid", { p_invoice: inv.id, p_ref: signature, p_amount: chain.amount.toString() });
  if (paid.error) throw new Error(paid.error.message);
  if (paid.data) {
    await broadcast(inv.profiles.realtime_key, "invoice", { id: inv.id, status: "paid", tx_ref: signature, provider });
  }
  return { state: paid.data ? ("paid" as const) : ("sent" as const), duplicate: false, tx_ref: signature };
}

type ProductForSale = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  format: string;
  price_cents: number;
  status: string;
  sections: { heading: string; body_md: string; sources: string[] }[];
  listed_at: string | null;
  profiles: { payout_wallet: string | null; realtime_key: string; display_name: string };
};

export async function productBySlug(slug: string): Promise<ProductForSale> {
  const res = await db()
    .from("products")
    .select("id, slug, title, summary, format, price_cents, status, sections, listed_at, profiles!inner(payout_wallet, realtime_key, display_name)")
    .eq("slug", slug)
    .eq("status", "listed")
    .maybeSingle();
  return must(res as never, "Product");
}

/** A product sale: same on-chain check, then the buyer gets the content and a receipt. */
export async function confirmProductPurchase(slug: string, signature: string, provider: Provider) {
  const p = await productBySlug(slug);
  const wallet = p.profiles.payout_wallet;
  if (!wallet) throw new Invalid("The seller has no payout wallet.");

  const existing = await db().from("payments").select("product_id, receipt, state").eq("provider_ref", signature).maybeSingle();
  if (existing.data) {
    if (existing.data.product_id === p.id && existing.data.state === "confirmed") return { product: p, receipt: existing.data.receipt as string, duplicate: true };
    throw new Invalid("That transaction was already used for another payment.", "duplicate");
  }

  const chain = await readTransfer(signature, USDC_MINT, wallet);
  if (chain.state === "not_found") throw new Invalid("The transaction isn't on devnet yet. Try again in a few seconds.", "pending", 409);
  if (chain.state === "failed") throw new Invalid(chain.reason, "tx_failed");
  if (p.listed_at && chain.blockTime && chain.blockTime < Date.parse(p.listed_at) / 1000 - SKEW_S) {
    throw new Invalid("That transaction is older than this listing.", "stale_tx");
  }
  const ok = chain.amount === centsToBase(p.price_cents);
  const receipt = randomToken();
  const ins = await db().from("payments").insert({
    product_id: p.id,
    provider,
    provider_ref: signature,
    amount_base: chain.amount.toString(),
    payer: chain.payer,
    state: ok ? "confirmed" : "mismatch",
    receipt: ok ? receipt : null,
  });
  if (ins.error) {
    if (ins.error.code === "23505") throw new Invalid("That transaction was already used.", "duplicate");
    throw new Error(ins.error.message);
  }
  if (!ok) throw new Invalid(`The payment was ${chain.amount} base units; the price is ${centsToBase(p.price_cents)}.`, "amount_mismatch", 402);
  await broadcast(p.profiles.realtime_key, "sale", { product_id: p.id, title: p.title, provider, amount_cents: p.price_cents });
  return { product: p, receipt, duplicate: false };
}

export async function productByReceipt(slug: string, receipt: string) {
  const p = await productBySlug(slug);
  const pay = await db().from("payments").select("id").eq("product_id", p.id).eq("receipt", receipt).eq("state", "confirmed").maybeSingle();
  if (!pay.data) throw new Invalid("That receipt isn't valid for this product.", "bad_receipt", 403);
  return p;
}
