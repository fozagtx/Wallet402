// A drop-in for @open-wallet-standard/core in the hosted agent tool (public/agent.mjs).
// OWS is native code and can't be shipped as one file, so the hosted tool keeps the agent's
// Solana key in ~/.wallet402/keys/<name>.json (owner-only, 0600) and signs with it locally.
// The key never leaves the agent's machine. Same calls, same shapes as OWS.
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Keypair } from "@solana/web3.js";
import { sign } from "node:crypto";
import { createPrivateKey } from "node:crypto";

const dir = (vaultPath?: string) => vaultPath || process.env.WALLET402_KEYS || join(homedir(), ".wallet402", "keys");
const file = (name: string, vaultPath?: string) => join(dir(vaultPath), `${name.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`);

function load(name: string, vaultPath?: string) {
  const f = file(name, vaultPath);
  if (!existsSync(f)) throw new Error(`No wallet "${name}"`);
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(f, "utf8"))));
}

const info = (name: string, kp: Keypair) => ({ name, accounts: [{ chainId: "solana:devnet", address: kp.publicKey.toBase58() }] });

function getWallet(name: string, vaultPath?: string) {
  return info(name, load(name, vaultPath));
}

function createWallet(name: string, _a?: unknown, _b?: unknown, vaultPath?: string) {
  const d = dir(vaultPath);
  mkdirSync(d, { recursive: true, mode: 0o700 });
  const kp = Keypair.generate();
  const f = file(name, vaultPath);
  writeFileSync(f, JSON.stringify([...kp.secretKey]), { mode: 0o600 });
  chmodSync(f, 0o600);
  return info(name, kp);
}

// ed25519 over the bytes given (the caller checks the signature against the message before using it).
const PKCS8_ED25519 = Buffer.from("302e020100300506032b657004220420", "hex");
function signTransaction(name: string, _chain: string, hex: string, _a?: unknown, _b?: unknown, vaultPath?: string) {
  const kp = load(name, vaultPath);
  const key = createPrivateKey({ key: Buffer.concat([PKCS8_ED25519, Buffer.from(kp.secretKey.slice(0, 32))]), format: "der", type: "pkcs8" });
  return { signature: sign(null, Buffer.from(hex, "hex"), key).toString("hex") };
}

export default { getWallet, createWallet, signTransaction };
