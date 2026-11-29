/**
 * DeFi app integration.
 *
 * Job: the money side of Wallet402. Where the money sits, how it
 * moves, and what enforces the budget. The owner funds one vault,
 * the agent spends from it inside set limits, and every payment
 * settles on Solana.
 *
 * The money: Squads v4 holds it in a multisig vault. Each agent
 * may pull up to a set amount a day, week, or month, only into its
 * own wallet. Over the limit Solana refuses
 * (SpendingLimitExceeded). Pulling to any other wallet is refused
 * too (InvalidDestination). Program:
 * SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf (devnet and mainnet).
 *
 * The payment: the agent pays USDC over x402 on Solana, the exact
 * amount from its own wallet. The x402 facilitator settles it and
 * pays the fee. Test mode runs on Solana devnet with test USDC.
 * Live runs on mainnet with mainnet USDC and its own database, so
 * test data never mixes with real money.
 *
 * The card: Pollar issues a Visa for exactly the paid amount
 * (issueCard, revealCardSecrets). The card spends what the agent
 * paid, nothing more.
 *
 * The limits: checked in one locked step when an order is created:
 * paused, per card, per period, in total. Over a limit the order
 * is refused with how much is left. Over the ask me amount it
 * waits for the owner. Supabase stores the agents, the limits,
 * the orders, and the history, and pushes live updates back to
 * the dashboard.
 *
 * Keys: each tool's file lists its own. This file adds none.
 *
 * Entry points exported here: the vault and limit transactions,
 * the USDC and x402 payment pieces, the order and limit checks,
 * and the database the records live in. connection appears in two
 * of them, so it is exported twice under its own name:
 * squadsConnection from the Squads integration, solanaConnection
 * from the Solana one.
 */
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
export { parseLimits } from "@/lib/integrations/agentIntegration";
export type { Limits, Spend } from "@/lib/integrations/agentIntegration";
export { orderAmount, createOrder, agentOrder, payOrder } from "@/lib/integrations/agentIntegration";
export { everyDays, refusal, PHASES, humanPhase, OPEN_PHASES } from "@/lib/integrations/agentIntegration";
export type { Breach, Phase, OrderRow } from "@/lib/integrations/agentIntegration";
export { db, broadcast } from "@/lib/integrations/supabaseIntegration";
