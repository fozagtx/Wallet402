import "server-only";
import { PublicKey } from "@solana/web3.js";

// Pollar Server API: verify the SDK access token the browser sends, and learn
// which wallets belong to that user. https://docs.pollar.xyz/docs/sdk-reference/server-api
const SERVER_API = "https://server.api.pollar.xyz/v3";

export class Unauthorized extends Error {}

type Verified = { userId: string; wallets: string[]; expiresAt: number };
const cache = new Map<string, Verified>();

// The response's `wallet` shape isn't documented; collect every Solana-looking address in it.
function addressesIn(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    try {
      if (value.length >= 32 && value.length <= 44) out.add(new PublicKey(value).toBase58());
    } catch {
      /* not an address */
    }
  } else if (Array.isArray(value)) value.forEach((v) => addressesIn(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => addressesIn(v, out));
  return out;
}

export async function verifyPollarToken(token: string): Promise<Verified> {
  const hit = cache.get(token);
  if (hit && hit.expiresAt > Date.now()) return hit;

  const key = process.env.POLLAR_SECRET_KEY;
  if (!key) throw new Error("POLLAR_SECRET_KEY is not set");
  const res = await fetch(`${SERVER_API}/tokens/verify`, {
    method: "POST",
    headers: { "x-pollar-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
    content?: { userId: string; expiresAt: string | number; wallet?: unknown };
  };
  // A wrong kind of key (e.g. a personal access token) is a setup problem, not the user's session.
  if (body.code === "API_KEY_TYPE_NOT_ALLOWED" || body.code === "API_KEY_INVALID" || res.status === 403) {
    throw new Error("Pollar rejected POLLAR_SECRET_KEY. It must be a Test-mode secret key (sec_testnet_…) from Developers > API keys.");
  }
  if (!res.ok || body.code !== "SERVER_TOKEN_VERIFIED" || !body.content) {
    cache.delete(token);
    throw new Unauthorized(body.code === "SDK_AUTH_TOKEN_EXPIRED" ? "Your session expired. Sign in again." : "Sign in first.");
  }
  const c = body.content;
  const exp = typeof c.expiresAt === "number" ? c.expiresAt : Date.parse(c.expiresAt);
  const verified = {
    userId: c.userId,
    wallets: [...addressesIn(c.wallet)],
    // Re-check with Pollar at least every 5 minutes, even if the token lives longer.
    expiresAt: Math.min(Number.isFinite(exp) ? (exp < 1e12 ? exp * 1000 : exp) : 0, Date.now() + 5 * 60_000),
  };
  cache.set(token, verified);
  if (cache.size > 5000) cache.delete(cache.keys().next().value!);
  return verified;
}

const tokenOf = (req: Request) => req.headers.get("x-pollar-token");

/** Any signed-in Pollar user. */
export async function requireSession(req: Request) {
  const t = tokenOf(req);
  if (!t) throw new Unauthorized("Sign in first.");
  return verifyPollarToken(t);
}

