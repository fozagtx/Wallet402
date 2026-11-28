import { PublicKey } from "@solana/web3.js";
import { audit } from "@/lib/audit";
import { hashClaimCode, newApiKey } from "@/lib/agents/keys";
import { AGENT_COLUMNS, originOf, webhookUrl, type AgentRow } from "@/lib/agents/server";
import { broadcast, db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { centsToUsd } from "@/lib/money";
import { isSealPublicKey } from "@/lib/seal";

/**
 * An agent trades the one-time code from the dashboard for its API key, and registers
 * its own OWS Solana wallet and the X25519 key its cards are sealed to. Claiming again
 * with a new code (re-pairing) replaces the key, wallet and seal key.
 *
 *   POST /api/v1/agents/claim { claim_code, wallet_address, seal_public_key, webhook_url? }
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    if (typeof body.claim_code !== "string" || !body.claim_code.trim()) throw new Invalid("Send the claim_code from the dashboard.", "bad_claim_code");
    let wallet: string;
    try {
      wallet = new PublicKey(String(body.wallet_address ?? "")).toBase58();
    } catch {
      throw new Invalid("wallet_address must be the agent's Solana address.", "bad_wallet");
    }
    if (!isSealPublicKey(body.seal_public_key)) throw new Invalid("seal_public_key must be a base64 X25519 public key.", "bad_seal_key");
    const hook = body.webhook_url === undefined ? undefined : webhookUrl(body.webhook_url);

    const key = newApiKey();
    const now = new Date().toISOString();
    // One statement: the code is spent by whoever gets here first.
    const res = await db()
      .from("agents")
      .update({
        api_key_hash: key.hash,
        api_key_prefix: key.prefix,
        wallet_address: wallet,
        seal_public_key: body.seal_public_key,
        claim_code_hash: null,
        claim_expires_at: null,
        last_seen_at: now,
        ...(hook !== undefined ? { webhook_url: hook } : {}),
      })
      .eq("claim_code_hash", hashClaimCode(body.claim_code))
      .gt("claim_expires_at", now)
      .select(`${AGENT_COLUMNS}, webhook_secret, profiles!inner(realtime_key)`)
      .maybeSingle();
    if (res.error) {
      if (res.error.code === "23505") throw new Invalid("That wallet already belongs to another agent. Use a new wallet for each agent.", "wallet_taken", 409);
      throw new Error(res.error.message);
    }
    if (!res.data) throw new Invalid("That setup code isn't valid or has expired. Make a new one from the agent's page.", "bad_claim_code", 404);
    const { profiles, webhook_secret, ...agent } = res.data as unknown as AgentRow & { webhook_secret: string; profiles: { realtime_key: string } };

    // A new agent becomes active; a suspended one stays suspended until its operator resumes it.
    let status = agent.status;
    if (status === "pending") {
      await db().from("agents").update({ status: "active" }).eq("id", agent.id).eq("status", "pending");
      status = "active";
    }
    await audit(req, agent.owner_id, { type: "agent", id: agent.id }, "agent.claimed", { type: "agent", id: agent.id }, { wallet_address: wallet, api_key_prefix: key.prefix });
    await broadcast(profiles.realtime_key, "agent", { id: agent.id, status });

    return Response.json(
      {
        api_key: key.key,
        webhook_secret,
        api_base: `${originOf(req)}/api/v1`,
        agent: { id: agent.id, name: agent.name, status, wallet_address: wallet },
        limits: {
          per_order_usd: centsToUsd(agent.per_order_cents),
          daily_usd: centsToUsd(agent.daily_cents),
          period_days: agent.limit_days ?? 1,
          lifetime_usd: centsToUsd(agent.lifetime_cents),
          approval_over_usd: agent.approval_over_cents === null ? null : centsToUsd(agent.approval_over_cents),
        },
      },
      { status: 201 },
    );
  } catch (e) {
    return fail(e);
  }
}
