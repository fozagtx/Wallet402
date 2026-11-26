import "server-only";
import { requireSession } from "@/lib/pollar/server";
import { ensureProfile } from "@/lib/db/server";

/** The verified Pollar user and their profile. Every owner route starts here. */
export async function owner(req: Request) {
  const v = await requireSession(req);
  const profile = await ensureProfile(v.userId, v.wallets);
  return { userId: v.userId, wallets: v.wallets, profile };
}

export const today = () => new Date().toISOString().slice(0, 10);
