import { describe, expect, it } from "vitest";
import { generateSealKeys, isSealed, isSealPublicKey, open, seal, type CardSecret } from "./seal";

const card: CardSecret = { number: "4242424242424242", cvc: "123", exp_month: "11", exp_year: "2029" };

describe("card sealing", () => {
  it("round-trips a card to the agent's key", async () => {
    const keys = await generateSealKeys();
    expect(isSealPublicKey(keys.publicKey)).toBe(true);
    const box = await seal(keys.publicKey, card, "order-1");
    expect(isSealed(box)).toBe(true);
    expect(JSON.stringify(box)).not.toContain("4242");
    expect(await open<CardSecret>(keys, box, "order-1")).toEqual(card);
  });

  it("can't be opened by another agent", async () => {
    const mine = await generateSealKeys();
    const theirs = await generateSealKeys();
    const box = await seal(mine.publicKey, card, "order-1");
    await expect(open({ publicKey: mine.publicKey, privateKey: theirs.privateKey }, box, "order-1")).rejects.toThrow();
  });

  it("is bound to its order", async () => {
    const keys = await generateSealKeys();
    const box = await seal(keys.publicKey, card, "order-1");
    await expect(open(keys, box, "order-2")).rejects.toThrow();
  });

  it("detects tampering", async () => {
    const keys = await generateSealKeys();
    const box = await seal(keys.publicKey, card, "order-1");
    const ct = Buffer.from(box.ct, "base64");
    ct[0] ^= 1;
    await expect(open(keys, { ...box, ct: ct.toString("base64") }, "order-1")).rejects.toThrow();
  });

  it("refuses keys that aren't X25519 public keys", async () => {
    expect(isSealPublicKey("not base64!")).toBe(false);
    expect(isSealPublicKey(Buffer.alloc(31).toString("base64"))).toBe(false);
    await expect(seal("abc", card, "o")).rejects.toThrow(/card key/);
  });
});
