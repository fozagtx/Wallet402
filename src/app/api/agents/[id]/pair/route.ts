import { audit } from "@/lib/audit";
import { issueClaimCode, operatorAgent } from "@/lib/agents/operator";
import { fail } from "@/lib/http";
import { owner } from "@/lib/session";

/**
 * A new one-time claim code. Claiming it gives the agent a new API key (the old one
 * stops working at that moment), and registers its wallet and card key again.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/agents/[id]/pair">) {
  try {
    const { userId } = await owner(req);
    const { id } = await ctx.params;
    await operatorAgent(userId, id);
    const claim = await issueClaimCode(id);
    await audit(req, userId, { type: "operator", id: userId }, "agent.claim_code_created", { type: "agent", id }, { expires_at: claim.expires_at });
    return Response.json({ claim });
  } catch (e) {
    return fail(e);
  }
}
