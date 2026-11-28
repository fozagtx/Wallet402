import { requireAgent } from "@/lib/agents/server";
import { db } from "@/lib/db/server";
import { fail } from "@/lib/http";
import { centsToUsd } from "@/lib/money";
import { walletBalances } from "@/lib/solana/server";

/** The agent's budget: its limits, what it spent, what's left, and its wallet balance. */
export async function GET(req: Request) {
  try {
    const { agent, operator } = await requireAgent(req);
    const since = new Date(Date.now() - (agent.limit_days ?? 1) * 86400_000).toISOString();
    const [day, life, balance] = await Promise.all([
      db().rpc("agent_spend", { p_agent: agent.id, p_since: since }),
      db().rpc("agent_spend", { p_agent: agent.id, p_since: "-infinity" }),
      agent.wallet_address ? walletBalances(agent.wallet_address) : Promise.resolve(null),
    ]);
    const dayCents = Number(day.data ?? 0);
    const lifeCents = Number(life.data ?? 0);
    const usd = (c: number) => centsToUsd(Math.max(c, 0));
    return Response.json({
      agent: { id: agent.id, name: agent.name, status: agent.status, wallet_address: agent.wallet_address },
      limits: {
        per_order_usd: usd(agent.per_order_cents),
        daily_usd: usd(agent.daily_cents), // the most per period
        period_days: agent.limit_days ?? 1,
        lifetime_usd: usd(agent.lifetime_cents),
        approval_over_usd: agent.approval_over_cents === null ? null : usd(agent.approval_over_cents),
      },
      spent: { last_24h_usd: usd(dayCents), lifetime_usd: usd(lifeCents) },
      remaining: {
        next_card_max_usd: usd(Math.min(agent.per_order_cents, agent.daily_cents - dayCents, agent.lifetime_cents - lifeCents)),
        last_24h_usd: usd(agent.daily_cents - dayCents),
        lifetime_usd: usd(agent.lifetime_cents - lifeCents),
      },
      wallet: balance ? { usdc: centsToUsd(balance.usdc_cents), sol: balance.sol } : null,
      // The on-chain allowance: the agent may pull up to this from its operator's Squads vault, per period.
      squads:
        operator.squads_multisig && agent.squads_limit
          ? { multisig: operator.squads_multisig, vault: operator.squads_vault, spending_limit: agent.squads_limit, limit_usd: usd(agent.squads_limit_cents ?? 0), period: agent.squads_period }
          : null,
    });
  } catch (e) {
    return fail(e);
  }
}
