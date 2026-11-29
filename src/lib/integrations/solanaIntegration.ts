/**
 * Solana integration.
 *
 * Job: the chain the agents pay on. USDC moves over x402, settled
 * on Solana. The agent pays the exact amount from its own wallet.
 * The x402 facilitator settles it and pays the fee.
 *
 * Env: RPC_URL, USDC_MINT, NEXT_PUBLIC_USDC_MINT. Test mode runs on
 * Solana devnet with test USDC. Live runs on mainnet with mainnet
 * USDC and its own database, so test data never mixes with real money.
 *
 * Entry points exported here: read a transfer from the chain,
 * check a transfer receipt, read wallet balances, and build and
 * settle x402 payment requirements. The wallet agents pay into
 * needs a devnet USDC account before the first payment; any faucet
 * transfer to it creates one.
 */
export { connection, readTransfer, walletBalances } from "@/lib/solana/server";
export { receivedBy, checkTransferTx } from "@/lib/solana/transfer";
export {
  requirement,
  paymentRequired,
  paymentHeader,
  settle,
  paymentResponseHeader,
  X402Error,
} from "@/lib/x402";
