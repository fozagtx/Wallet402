// Agent credentials. The server stores only SHA-256 hashes of API keys and claim codes.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** A new agent API key, e.g. ppk_test_3nG…; returned to the agent once. */
export function newApiKey() {
  const key = `ppk_test_${randomBytes(24).toString("base64url")}`;
  return { key, hash: sha256(key), prefix: key.slice(0, 13) };
}

export const hashApiKey = (key: string) => sha256(key);

export const looksLikeApiKey = (s: string | null | undefined): s is string => !!s && /^ppk_test_[A-Za-z0-9_-]{32}$/.test(s);

// No 0/O, 1/I/L, so codes survive being read aloud or typed from a screen.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** A one-time setup code the operator gives the agent: W4-XXXX-XXXX. */
export function newClaimCode() {
  const bytes = randomBytes(8);
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
  const code = `W4-${chars.slice(0, 4)}-${chars.slice(4)}`;
  return { code, hash: hashClaimCode(code) };
}

/** Case, spaces and dashes don't matter when the agent types the code back. */
export const normalizeClaimCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(PP|W4)(?=[A-Z0-9]{8}$)/, ""); // PP- codes from before the rename still work

export const hashClaimCode = (s: string) => sha256(`claim:${normalizeClaimCode(s)}`);

// ─── Webhooks ──────────────────────────────────────────────────────────────
// Wallet402-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">

export function signWebhook(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
  const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  return `t=${t},v1=${v1}`;
}

/** Verifies a webhook signature, refusing ones older than `toleranceS`. */
export function verifyWebhook(secret: string, header: string | null, body: string, toleranceS = 300, now = Math.floor(Date.now() / 1000)) {
  const parts = Object.fromEntries((header ?? "").split(",").map((p) => p.split("=", 2) as [string, string]));
  const t = Number(parts.t);
  if (!parts.v1 || !Number.isInteger(t) || Math.abs(now - t) > toleranceS) return false;
  const want = Buffer.from(signWebhook(secret, body, t).split("v1=")[1], "hex");
  const got = Buffer.from(parts.v1, "hex");
  return want.length === got.length && timingSafeEqual(want, got);
}
