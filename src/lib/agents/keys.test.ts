import { describe, expect, it } from "vitest";
import { hashApiKey, hashClaimCode, looksLikeApiKey, newApiKey, newClaimCode, normalizeClaimCode, signWebhook, verifyWebhook } from "./keys";
import { refusal } from "./policy";

describe("agent credentials", () => {
  it("makes API keys the server can recognise but not store", () => {
    const k = newApiKey();
    expect(looksLikeApiKey(k.key)).toBe(true);
    expect(k.hash).toBe(hashApiKey(k.key));
    expect(k.hash).not.toContain(k.key.slice(9));
    expect(k.prefix).toBe(k.key.slice(0, 13));
    expect(looksLikeApiKey("ppk_test_short")).toBe(false);
  });

  it("accepts a claim code however it's typed back", () => {
    const c = newClaimCode();
    expect(c.code).toMatch(/^PP-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(hashClaimCode(c.code.toLowerCase().replace(/-/g, " "))).toBe(c.hash);
    expect(normalizeClaimCode(" pp-abcd-efgh ")).toBe("ABCDEFGH");
  });
});

describe("webhook signatures", () => {
  const body = JSON.stringify({ event: "card.ready" });
  it("verifies its own signature", () => {
    expect(verifyWebhook("s3cret", signWebhook("s3cret", body), body)).toBe(true);
  });
  it("rejects a wrong secret, a changed body and an old timestamp", () => {
    const sig = signWebhook("s3cret", body, 1_000);
    expect(verifyWebhook("other", signWebhook("s3cret", body), body)).toBe(false);
    expect(verifyWebhook("s3cret", signWebhook("s3cret", body), body + " ")).toBe(false);
    expect(verifyWebhook("s3cret", sig, body, 300, 2_000)).toBe(false);
    expect(verifyWebhook("s3cret", null, body)).toBe(false);
  });
});

describe("policy refusals", () => {
  it("tells the agent which limit it hit and what's left", () => {
    const r = refusal({ error: "over_daily_limit", limit_cents: 5000, remaining_cents: 700 });
    expect(r.status).toBe(403);
    expect(r.message).toContain("$50.00");
    expect(r.message).toContain("$7.00 is left");
    expect(refusal({ error: "agent_suspended" }).status).toBe(403);
  });
});
