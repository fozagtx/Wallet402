/**
 * Agentic app integration.
 *
 * Job: the agent side of Wallet402. An agent runs on its own
 * machine, with one file and one API key, and buys inside the
 * limits its owner set. It never needs this repo, and the owner
 * never watches it work.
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
 * The buy: POST /api/v1/cards creates the order and checks the
 * limits in one locked step: paused, per card, per period, in
 * total. Over a limit the order is refused with how much is left.
 * Over the ask me amount it waits for the owner at the top of
 * Cards. Otherwise it pays USDC over x402 and Pollar issues a
 * Visa for exactly that amount.
 *
 * Keys: each tool's file lists its own. This file adds none.
 *
 * Entry points exported here: agent auth and order shaping from
 * the server module, keys and webhook signing, operator helpers,
 * order creation and payment, the spend policy, and the x402
 * payment pieces the agent pays with.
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
} from "@/lib/integrations/agentIntegration";
export type { AgentRow, OrderRow, AgentContext, OrderEvent } from "@/lib/integrations/agentIntegration";
export {
  newApiKey,
  hashApiKey,
  looksLikeApiKey,
  newClaimCode,
  normalizeClaimCode,
  hashClaimCode,
  signWebhook,
  verifyWebhook,
} from "@/lib/integrations/agentIntegration";
export {
  parseLimits,
  agentBrand,
  agentName,
  operatorAgent,
  groupId,
  issueClaimCode,
  fleetSpend,
} from "@/lib/integrations/agentIntegration";
export type { Limits, Spend } from "@/lib/integrations/agentIntegration";
export { orderAmount, createOrder, agentOrder, payOrder } from "@/lib/integrations/agentIntegration";
export { everyDays, refusal, PHASES, humanPhase, OPEN_PHASES } from "@/lib/integrations/agentIntegration";
export type { Breach, Phase } from "@/lib/integrations/agentIntegration";
export {
  requirement,
  paymentRequired,
  paymentHeader,
  settle,
  paymentResponseHeader,
  X402Error,
} from "@/lib/integrations/solanaIntegration";
