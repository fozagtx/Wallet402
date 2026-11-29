/**
 * Solana app integration: the overall combination.
 *
 * Job: how all six tools combine into one commerce flow, so an AI
 * agent can buy real things with a budget its owner controls.
 *
 * The flow:
 * 1. The owner signs in with Pollar (email, Google, or Phantom)
 *    and connects Phantom to sign the onchain actions.
 * 2. The dashboard creates an agent. Supabase stores the agent,
 *    its limits, its orders, and its history, and pushes live
 *    updates back to the dashboard.
 * 3. Squads v4 holds the money in a multisig vault. Each agent may
 *    pull up to a set amount a day, week, or month, only into its
 *    own wallet. Over the limit Solana refuses. Pulling to any
 *    other wallet is refused too.
 * 4. The agent claims its setup code, gets an API key, and creates
 *    its own Solana wallet.
 * 5. The agent buys. POST /api/v1/cards creates the order and
 *    checks the limits in one locked step: paused, per card, per
 *    period, in total. Over the ask me amount it waits for the
 *    owner. Otherwise it pays USDC over x402 on Solana, the exact
 *    amount from its own wallet.
 * 6. Pollar issues a Visa for exactly that amount
 *    (issueCard, revealCardSecrets). The card spends what the
 *    agent paid, nothing more.
 *
 * Keys: each tool's file lists its own. This file adds none.
 *
 * Entry points exported here: the six integrations, re-exported
 * as one surface. connection appears in two of them, so it is
 * exported twice under its own name: solanaConnection from the
 * Solana integration, squadsConnection from the Squads one.
 */
export { verifyPollarToken, requireSession, Unauthorized } from "@/lib/integrations/pollarIntegration";
export { useAccount } from "@/lib/integrations/pollarIntegration";
export {
  db,
  must,
  ensureProfile,
  broadcast,
  randomToken,
  NotConfigured,
  NotFound,
} from "@/lib/integrations/supabaseIntegration";
export {
  useApi,
  useMe,
  useLoad,
  useOwnerChannel,
  useOwnerEvents,
  useLive,
  useInterval,
  ApiError,
} from "@/lib/integrations/supabaseIntegration";
export {
  connection as squadsConnection,
  signAndSend,
  buildCreateWallet,
  buildFundVault,
  buildAddLimit,
  buildRemoveLimit,
  readLimit,
  vaultBalance,
} from "@/lib/integrations/squadsIntegration";
export {
  connection as solanaConnection,
  readTransfer,
  walletBalances,
} from "@/lib/integrations/solanaIntegration";
export { receivedBy, checkTransferTx } from "@/lib/integrations/solanaIntegration";
export {
  requirement,
  paymentRequired,
  paymentHeader,
  settle,
  paymentResponseHeader,
  X402Error,
} from "@/lib/integrations/solanaIntegration";
export { usePhantomAdapter, PhantomLogo } from "@/lib/integrations/phantomIntegration";
export { LinkWallet, PhantomConnect, OnchainWallet, OnchainLimit } from "@/lib/integrations/phantomIntegration";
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
