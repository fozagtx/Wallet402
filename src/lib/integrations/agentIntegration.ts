/**
 * Agent integration.
 *
 * Job: the agent side of Wallet402. An agent on its own machine
 * runs one file, the agent tool, and talks to the Agent API. It
 * never needs this repo.
 *
 * The tool: scripts/agent.ts, bundled by `npm run agent:bundle`
 * into public/agent.mjs. The site serves it at /agent.mjs, and
 * /skill.md tells the agent how to use it. Commands: onboard,
 * budget, topup, buy, cards.
 *
 * Onboard: the dashboard shows a setup code. The agent trades it
 * for an API key with POST /api/v1/agents/claim. The agent creates
 * its own Solana wallet with Open Wallet Standard and its own card
 * key, and stores both on its own machine.
 *
 * The API: every call sends `Authorization: Bearer <api key>`.
 * POST /api/v1/agents/claim, GET /api/v1/me,
 * POST /api/v1/cards, GET|POST /api/v1/cards/:id/pay,
 * GET /api/v1/cards/:id, POST /api/v1/cards/:id/ack.
 *
 * Limits are checked in one locked step when an order is created:
 * paused, per card, per period, in total. Over a limit the order
 * is refused with how much is left. Over the ask me amount it
 * waits for the owner at the top of Cards. Otherwise it pays USDC
 * over x402 and Pollar issues a Visa for exactly that amount.
 *
 * Entry points exported here: agent auth and order shaping from
 * the server module, keys and webhook signing, operator helpers,
 * order creation and payment, and the spend policy.
 */
export {
  requireAgent,
  orderForAgent,
  orderForOperator,
  emitOrderEvents,
  webhookUrl,
  originOf,
  AGENT_COLUMNS,
  ORDER_COLUMNS,
} from "@/lib/agents/server";
export type { AgentRow, OrderRow, AgentContext, OrderEvent } from "@/lib/agents/server";
export {
  newApiKey,
  hashApiKey,
  looksLikeApiKey,
  newClaimCode,
  normalizeClaimCode,
  hashClaimCode,
  signWebhook,
  verifyWebhook,
} from "@/lib/agents/keys";
export {
  parseLimits,
  agentBrand,
  agentName,
  operatorAgent,
  groupId,
  issueClaimCode,
  fleetSpend,
} from "@/lib/agents/operator";
export type { Limits, Spend } from "@/lib/agents/operator";
export { orderAmount, createOrder, agentOrder, payOrder } from "@/lib/agents/orders";
export { everyDays, refusal, PHASES, humanPhase, OPEN_PHASES } from "@/lib/agents/policy";
export type { Breach, Phase } from "@/lib/agents/policy";
