import "server-only";
import { USDC_MINT } from "@/lib/config";
import { broadcast, db, must, randomToken } from "@/lib/db/server";
import { Invalid } from "@/lib/http";
import { centsToBase } from "@/lib/money";
import { readTransfer } from "@/lib/solana/server";

export type Provider = "pollar" | "x402";

const SKEW_S = 120; // tolerate clock skew between our server and the chain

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
