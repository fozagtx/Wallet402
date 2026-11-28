import { PublicKey } from "@solana/web3.js";
import { audit } from "@/lib/audit";
import { db, must, type Profile } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";

export async function GET(req: Request) {
  try {
    const { profile, wallets } = await owner(req);
    return Response.json({ profile, wallets, supabase: { url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? null } });
  } catch (e) {
    return fail(e);
  }
}

/**
 * Operator settings: display_name, payout_wallet (the Solana address agents pay for
 * their cards: the Pollar wallet, or the card's Solana deposit address) and
 * card_issuer ("pollar", or "demo" for labelled test cards).
 */
export async function PATCH(req: Request) {
  try {
    const { userId, profile } = await owner(req);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const patch: Partial<Profile> = {};
    if (typeof body.display_name === "string") patch.display_name = body.display_name.trim().slice(0, 80);
    if (typeof body.payout_wallet === "string") {
      try {
        patch.payout_wallet = new PublicKey(body.payout_wallet.trim()).toBase58();
      } catch {
        throw new Invalid("That isn't a valid Solana address.", "bad_wallet");
      }
    }
    if (body.card_issuer !== undefined) {
      if (body.card_issuer !== "pollar" && body.card_issuer !== "demo") throw new Invalid('card_issuer is "pollar" or "demo".', "bad_issuer");
      patch.card_issuer = body.card_issuer;
    }
    if (!Object.keys(patch).length) throw new Invalid("Nothing to change.", "empty_patch");
    const res = await db().from("profiles").update(patch).eq("id", userId).select("*").single();
    const updated = must(res) as Profile;
    const changed = Object.fromEntries(Object.keys(patch).map((k) => [k, { from: profile[k as keyof Profile], to: patch[k as keyof Profile] }]));
    await audit(req, userId, { type: "operator", id: userId }, "settings.updated", { type: "profile", id: userId }, changed);
    return Response.json({ profile: updated });
  } catch (e) {
    return fail(e);
  }
}
