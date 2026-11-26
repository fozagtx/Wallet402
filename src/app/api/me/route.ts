import { PublicKey } from "@solana/web3.js";
import { db, must } from "@/lib/db/server";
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

export async function PATCH(req: Request) {
  try {
    const { userId } = await owner(req);
    const body = await req.json();
    const patch: Record<string, string> = {};
    if (typeof body.display_name === "string") patch.display_name = body.display_name.trim().slice(0, 80);
    if (typeof body.payout_wallet === "string") {
      try {
        patch.payout_wallet = new PublicKey(body.payout_wallet.trim()).toBase58();
      } catch {
        throw new Invalid("The payout wallet isn't a valid Solana address.");
      }
    }
    const res = await db().from("profiles").update(patch).eq("id", userId).select("*").single();
    return Response.json({ profile: must(res) });
  } catch (e) {
    return fail(e);
  }
}
