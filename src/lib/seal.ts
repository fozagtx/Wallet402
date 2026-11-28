// Card details sealed to one agent, so Wallet402's server only ever holds ciphertext.
//
// The agent keeps an X25519 key pair next to its wallet and registers the public key
// when it's claimed. The operator's browser reveals the card through Pollar, seals it
// to that key, and posts the result; only the agent can open it.
//
//   ephemeral X25519 ⨯ agent public key → HKDF-SHA256 → AES-256-GCM (order id as AAD)
//
// Pure WebCrypto with no imports: the same file runs in the browser (seal) and in the
// agent's Node process (open), and the agent SDK imports it directly.

export type Sealed = { v: 1; alg: "X25519-HKDF-SHA256-A256GCM"; epk: string; iv: string; ct: string };

/** What an agent gets: a full card, never stored or logged in the clear. */
export type CardSecret = { number: string; cvc: string; exp_month: string; exp_year: string };

const ALG = "X25519-HKDF-SHA256-A256GCM" as const;
const INFO = new TextEncoder().encode("wallet402/card/v1");

const subtle = () => globalThis.crypto.subtle;
const utf8 = (s: string) => new TextEncoder().encode(s);

export const toB64 = (b: ArrayBuffer | Uint8Array) => {
  const bytes = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s);
};

export const fromB64 = (s: string) => {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

const concat = (a: Uint8Array, b: Uint8Array) => {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
};

/** True when `s` is a base64 X25519 public key (32 bytes). */
export function isSealPublicKey(s: unknown): s is string {
  if (typeof s !== "string" || s.length > 64) return false;
  try {
    return fromB64(s).length === 32;
  } catch {
    return false;
  }
}

/** A new key pair for an agent: raw public key and PKCS#8 private key, both base64. */
export async function generateSealKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const kp = (await subtle().generateKey({ name: "X25519" }, true, ["deriveBits"])) as CryptoKeyPair;
  return {
    publicKey: toB64(await subtle().exportKey("raw", kp.publicKey)),
    privateKey: toB64(await subtle().exportKey("pkcs8", kp.privateKey)),
  };
}

async function aesKey(shared: ArrayBuffer, epk: Uint8Array, rpk: Uint8Array, usage: "encrypt" | "decrypt") {
  const ikm = await subtle().importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "HKDF", hash: "SHA-256", salt: concat(epk, rpk), info: INFO }, ikm, { name: "AES-GCM", length: 256 }, false, [usage]);
}

/** Seals `data` to the agent's public key. `aad` (the order id) binds it to one order. */
export async function seal(recipientPublicKey: string, data: unknown, aad: string): Promise<Sealed> {
  if (!isSealPublicKey(recipientPublicKey)) throw new Error("The agent has no valid card key. Pair the agent again.");
  const rpk = fromB64(recipientPublicKey);
  const recipient = await subtle().importKey("raw", rpk, { name: "X25519" }, false, []);
  const eph = (await subtle().generateKey({ name: "X25519" }, true, ["deriveBits"])) as CryptoKeyPair;
  const shared = await subtle().deriveBits({ name: "X25519", public: recipient }, eph.privateKey, 256);
  const epk = new Uint8Array(await subtle().exportKey("raw", eph.publicKey));
  const key = await aesKey(shared, epk, rpk, "encrypt");
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await subtle().encrypt({ name: "AES-GCM", iv, additionalData: utf8(aad) }, key, utf8(JSON.stringify(data)));
  return { v: 1, alg: ALG, epk: toB64(epk), iv: toB64(iv), ct: toB64(ct) };
}

/** Opens a sealed box with the agent's key pair. Throws if it was altered or isn't for this order. */
export async function open<T = unknown>(keys: { publicKey: string; privateKey: string }, sealed: Sealed, aad: string): Promise<T> {
  if (sealed?.v !== 1 || sealed.alg !== ALG) throw new Error("Unknown sealed card format.");
  const rpk = fromB64(keys.publicKey);
  const priv = await subtle().importKey("pkcs8", fromB64(keys.privateKey), { name: "X25519" }, false, ["deriveBits"]);
  const epkBytes = fromB64(sealed.epk);
  const epk = await subtle().importKey("raw", epkBytes, { name: "X25519" }, false, []);
  const shared = await subtle().deriveBits({ name: "X25519", public: epk }, priv, 256);
  const key = await aesKey(shared, epkBytes, rpk, "decrypt");
  const pt = await subtle().decrypt({ name: "AES-GCM", iv: fromB64(sealed.iv), additionalData: utf8(aad) }, key, fromB64(sealed.ct));
  return JSON.parse(new TextDecoder().decode(pt)) as T;
}

export function isSealed(v: unknown): v is Sealed {
  const s = v as Sealed;
  return !!s && s.v === 1 && s.alg === ALG && typeof s.epk === "string" && typeof s.iv === "string" && typeof s.ct === "string" && s.ct.length < 4096;
}
