import { audit } from "@/lib/audit";
import { agentBrand, agentName, fleetSpend, groupId, issueClaimCode, parseLimits } from "@/lib/agents/operator";
import { AGENT_COLUMNS, webhookUrl, type AgentRow } from "@/lib/agents/server";
import { broadcast, db } from "@/lib/db/server";
import { fail } from "@/lib/http";
import { owner } from "@/lib/session";

/** The fleet: every agent with its spend, plus the groups. */
export async function GET(req: Request) {
  try {
    const { userId } = await owner(req);
    const [agents, groups, spend] = await Promise.all([
      db().from("agents").select(AGENT_COLUMNS).eq("owner_id", userId).order("created_at", { ascending: true }),
      db().from("agent_groups").select("id, name, created_at").eq("owner_id", userId).order("name"),
      fleetSpend(userId),
    ]);
    if (agents.error) throw new Error(agents.error.message);
    const rows = (agents.data as unknown as AgentRow[]).map((a) => ({
      ...a,
      spend: spend.get(a.id) ?? { day_cents: 0, lifetime_cents: 0, pending_approvals: 0 },
    }));
    return Response.json({ agents: rows, groups: groups.data ?? [] });
  } catch (e) {
    return fail(e);
  }
}

/** A new agent and its one-time claim code. The agent becomes active once it claims it. */
export async function POST(req: Request) {
  try {
    const { userId, profile } = await owner(req);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const limits = parseLimits(body, { per_order_cents: 2500, daily_cents: 10000, limit_days: 1, lifetime_cents: 50000, approval_over_cents: null });
    const ins = await db()
      .from("agents")
      .insert({
        owner_id: userId,
        name: agentName(body.name),
        brand: agentBrand(body.brand),
        group_id: await groupId(userId, body.group_id),
        webhook_url: webhookUrl(body.webhook_url),
        ...limits,
      })
      .select(AGENT_COLUMNS)
      .single();
    if (ins.error) throw new Error(ins.error.message);
    const agent = ins.data as unknown as AgentRow;
    const claim = await issueClaimCode(agent.id);
    await audit(req, userId, { type: "operator", id: userId }, "agent.created", { type: "agent", id: agent.id }, { name: agent.name, ...limits });
    await broadcast(profile.realtime_key, "agent", { id: agent.id, status: agent.status });
    return Response.json({ agent, claim }, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
